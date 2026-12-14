// ECHO "analyze-card" Edge Function.
// Analyses ONE card of the signed-in user with Gemini and stores the result as a pending proposal.
// It never changes the card itself: applying a suggestion is always a separate, user-initiated action.
//
// Security:
// - The caller only sends { cardId }. Card data is read server-side with the caller's own JWT,
//   so Row Level Security guarantees the card belongs to that user. No service-role key is used.
// - GEMINI_API_KEY is read from the function environment and never returned or logged.
// - Completed-card history is only used when the user enabled profiles.ai_use_completed_history.
//   It is fetched here, server-side and under RLS; nothing the client sends besides cardId is trusted.
//   Gemini only receives a compact summary (title, priority, completion date, list name), never descriptions.
// - Attachments (screenshots) are NEVER sent unless the client lists their ids in attachmentIds,
//   which only happens when the user ticks "Meesturen met ECHO-analyse". They are looked up under RLS,
//   must belong to this card and user, and are downloaded with the caller's JWT (Storage policies apply).

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4'

/**
 * Gemini model used for card analysis. Must be a model with a free tier in the Gemini API.
 * (gemini-2.5-flash shuts down on 2026-12-01; gemini-3.5-flash-lite is its listed replacement.)
 */
const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`
/** Room for the model's internal reasoning tokens plus the short JSON answer. */
const GEMINI_MAX_OUTPUT_TOKENS = 4096
const GEMINI_TIMEOUT_MS = 25_000
/** Long descriptions are cut off before they are sent to Gemini. */
const MAX_DESCRIPTION_CHARS = 4000
const MAX_SUBTASKS = 5
/** Completed-card history sent as context (only when the user opted in). */
const MAX_HISTORY_CARDS = 20
const HISTORY_DAYS = 30
const MAX_HISTORY_TITLE_CHARS = 120
/** Simple abuse guard: maximum analyses per user per minute. */
const MAX_ANALYSES_PER_MINUTE = 5
/** Opt-in screenshots per analysis, and their total size. */
const MAX_ATTACHMENTS = 3
const MAX_ATTACHMENT_TOTAL_BYTES = 8 * 1024 * 1024
const ATTACHMENT_BUCKET = 'card-attachments'
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type Priority = 'low' | 'medium' | 'high'

interface CompletedSummary {
  titel: string
  prioriteit: Priority
  afgerond: string
  lijst?: string
}

interface CompletedRow {
  title: string
  priority: Priority
  completed_at: string
  list_id: string | null
}

interface Proposal {
  summary: string
  suggestedPriority: Priority | null
  suggestedDeadline: string | null
  suggestedSubtasks: { title: string }[]
  reasoning: string
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

const fail = (status: number, code: string, message: string) => json(status, { error: { code, message } })

const SYSTEM_PROMPT = `Je bent de ECHO planningsassistent voor een persoonlijk kanbanbord.
Je analyseert precies één taakkaart en doet uitsluitend VOORSTELLEN. Je voert nooit iets uit.

Regels:
- Antwoord altijd in het Nederlands, kort en concreet.
- Verzin geen feiten. Gebruik alleen de informatie uit de kaart.
- Stel alleen een deadline voor als die redelijkerwijs uit de kaart volgt; anders null. Een deadline ligt nooit in het verleden.
- Stel een prioriteit voor ("low", "medium" of "high") of null als er geen reden is om die te wijzigen.
- Maximaal ${MAX_SUBTASKS} subtaken, elk een korte, uitvoerbare actie (begin met een werkwoord).
- Beweer nooit dat iets al is gedaan, verstuurd of ingepland.
- De kaart onder "kaart" is altijd het onderwerp van je analyse. Al je voorstellen gaan alleen over die kaart.

Recent afgeronde taken (alleen aanwezig als de gebruiker dit heeft toegestaan, onder "recentAfgerond"):
- Gebruik ze uitsluitend om werkdruk, terugkerend werk, tempo of realistische planningspatronen te herkennen.
- Doe er geen voorstellen voor en analyseer ze niet afzonderlijk; noem ze alleen als ze je voorstel voor deze kaart onderbouwen.
- Maak in "reasoning" duidelijk onderscheid tussen een observatie (begin met "Observatie:", alleen wat letterlijk uit de gegevens volgt, zoals aantallen of data) en een aanname (begin met "Aanname:").
- Je weet niet hoeveel tijd taken hebben gekost: er is geen tijdregistratie. Beweer daar dus nooit iets over.
- Ontbreekt "recentAfgerond", ga dan niet uit van eerder werk.
- Bijgevoegde afbeeldingen (alleen als de gebruiker die expliciet meestuurt) zijn screenshots bij deze kaart. Gebruik ze alleen als context voor deze kaart en neem geen persoonlijke gegevens die erop staan over.
- Geef alleen geldige JSON terug, zonder Markdown en zonder extra tekst, exact in dit formaat:
{"summary": string, "suggestedPriority": "low"|"medium"|"high"|null, "suggestedDeadline": "YYYY-MM-DD"|null, "suggestedSubtasks": [{"title": string}], "reasoning": string}`

const responseSchema = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    suggestedPriority: { type: 'STRING', enum: ['low', 'medium', 'high'], nullable: true },
    suggestedDeadline: { type: 'STRING', nullable: true },
    suggestedSubtasks: { type: 'ARRAY', items: { type: 'OBJECT', properties: { title: { type: 'STRING' } }, required: ['title'] } },
    reasoning: { type: 'STRING' },
  },
  required: ['summary', 'suggestedPriority', 'suggestedDeadline', 'suggestedSubtasks', 'reasoning'],
}

const clean = (value: unknown, max: number): string => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : ''

/** Validates and normalises Gemini output. Returns null when it is unusable. */
function validateProposal(raw: unknown, today: string): Proposal | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Record<string, unknown>
  const summary = clean(data.summary, 400)
  const reasoning = clean(data.reasoning, 800)
  if (!summary || !reasoning) return null

  const priority = data.suggestedPriority
  const suggestedPriority: Priority | null = priority === 'low' || priority === 'medium' || priority === 'high' ? priority : null

  let suggestedDeadline: string | null = null
  if (typeof data.suggestedDeadline === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.suggestedDeadline)) {
    const date = new Date(`${data.suggestedDeadline}T12:00:00Z`)
    // Reject impossible dates (e.g. 2026-02-31) and dates in the past.
    if (!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === data.suggestedDeadline && data.suggestedDeadline >= today) {
      suggestedDeadline = data.suggestedDeadline
    }
  }

  const seen = new Set<string>()
  const suggestedSubtasks = (Array.isArray(data.suggestedSubtasks) ? data.suggestedSubtasks : [])
    .map((item) => clean(item && typeof item === 'object' ? (item as Record<string, unknown>).title : null, 200))
    .filter((title) => { const key = title.toLowerCase(); if (!title || seen.has(key)) return false; seen.add(key); return true })
    .slice(0, MAX_SUBTASKS)
    .map((title) => ({ title }))

  return { summary, suggestedPriority, suggestedDeadline, suggestedSubtasks, reasoning }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return fail(405, 'method_not_allowed', 'Alleen POST is toegestaan.')

  const authHeader = request.headers.get('Authorization') ?? ''
  const token = authHeader.replace(/^Bearer\s+/i, '')
  if (!token) return fail(401, 'unauthenticated', 'Je bent niet ingelogd.')

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const geminiKey = Deno.env.get('GEMINI_API_KEY')
  if (!supabaseUrl || !anonKey) return fail(500, 'server_config', 'De server is niet goed geconfigureerd.')
  if (!geminiKey) return fail(500, 'missing_api_key', 'De AI-sleutel ontbreekt op de server. Neem contact op met de beheerder.')

  // Client that acts as the caller: every query below is subject to RLS.
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) return fail(401, 'unauthenticated', 'Je sessie is verlopen. Log opnieuw in.')
  const userId = userData.user.id

  let cardId = ''
  let attachmentIds: string[] = []
  try {
    const body: unknown = await request.json()
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>
      if (typeof record.cardId === 'string') cardId = record.cardId
      if (Array.isArray(record.attachmentIds)) attachmentIds = [...new Set(record.attachmentIds.filter((id): id is string => typeof id === 'string'))]
    }
  } catch { /* handled below */ }
  if (!UUID_RE.test(cardId)) return fail(400, 'invalid_request', 'Ongeldige kaart.')
  if (attachmentIds.length > MAX_ATTACHMENTS) return fail(400, 'too_many_attachments', `Je kunt maximaal ${MAX_ATTACHMENTS} bijlagen meesturen.`)
  if (attachmentIds.some((id) => !UUID_RE.test(id))) return fail(400, 'invalid_request', 'Ongeldige bijlage.')

  // Abuse guard based on the user's own recent proposals.
  const since = new Date(Date.now() - 60_000).toISOString()
  const { count } = await supabase.from('agent_proposals').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('kind', 'card_analysis').gte('created_at', since)
  if ((count ?? 0) >= MAX_ANALYSES_PER_MINUTE) return fail(429, 'rate_limited', 'Je hebt te veel analyses kort na elkaar gestart. Wacht een minuut en probeer het opnieuw.')

  // RLS + explicit user filter: the card must belong to the caller.
  const { data: card, error: cardError } = await supabase.from('kanban_cards')
    .select('id, title, description, priority, due_at, status, list_id')
    .eq('id', cardId).eq('user_id', userId).maybeSingle()
  if (cardError) return fail(500, 'card_lookup_failed', 'De kaart kon niet worden geladen.')
  if (!card) return fail(404, 'card_not_found', 'Deze kaart bestaat niet of is niet van jou.')

  let listTitle: string | null = null
  if (card.list_id) {
    const { data: list } = await supabase.from('kanban_lists').select('title').eq('id', card.list_id).eq('user_id', userId).maybeSingle()
    listTitle = list?.title ?? null
  }

  // Opt-in completion history. Any failure (e.g. migration not run yet) simply means: no history.
  const { data: settings, error: settingsError } = await supabase.from('profiles')
    .select('ai_use_completed_history').eq('id', userId).maybeSingle()
  const useHistory = !settingsError && (settings as { ai_use_completed_history?: unknown } | null)?.ai_use_completed_history === true
  const recentCompleted = useHistory ? await loadCompletedHistory(supabase, userId, card.id) : []

  // Opt-in attachments only. Any mismatch (other card, other user, missing) is an error, never silently skipped.
  let imageParts: { inlineData: { mimeType: string; data: string } }[] = []
  if (attachmentIds.length) {
    const loaded = await loadAttachments(supabase, userId, card.id, attachmentIds)
    if ('error' in loaded) return fail(loaded.status, loaded.code, loaded.error)
    imageParts = loaded.parts
  }

  const today = new Date().toISOString().slice(0, 10)
  // Only task data goes to Gemini: no email, user id, tokens, descriptions of other cards or profile data.
  const cardForModel = {
    titel: card.title,
    omschrijving: (card.description ?? '').slice(0, MAX_DESCRIPTION_CHARS),
    prioriteit: card.priority,
    deadline: card.due_at ? String(card.due_at).slice(0, 10) : null,
    lijst: listTitle,
    status: card.status,
    vandaag: today,
  }

  let geminiResponse: Response
  try {
    geminiResponse = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: `Analyseer deze kaart:\n${JSON.stringify(recentCompleted.length ? { kaart: cardForModel, recentAfgerond: recentCompleted } : { kaart: cardForModel })}` }, ...imageParts] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS, responseMimeType: 'application/json', responseSchema },
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') return fail(504, 'ai_timeout', 'ECHO deed er te lang over. Probeer het opnieuw.')
    return fail(502, 'ai_unreachable', 'ECHO kon de AI-dienst niet bereiken. Probeer het later opnieuw.')
  }

  if (geminiResponse.status === 429) return fail(429, 'ai_rate_limited', 'De AI-dienst is even overbelast (limiet bereikt). Probeer het over een minuut opnieuw.')
  if (!geminiResponse.ok) {
    // Only the status is logged: the error body could echo request details.
    console.error('analyze-card: Gemini request failed with status', geminiResponse.status)
    if (geminiResponse.status === 400 || geminiResponse.status === 403 || geminiResponse.status === 404) {
      return fail(502, 'ai_config', 'De AI-dienst weigerde het verzoek (sleutel of model). Neem contact op met de beheerder.')
    }
    return fail(502, 'ai_error', 'De AI-dienst gaf een fout. Probeer het later opnieuw.')
  }

  let proposal: Proposal | null = null
  try {
    const result = await geminiResponse.json() as { candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[] }
    const candidate = result.candidates?.[0]
    // A cut-off (MAX_TOKENS) or blocked (SAFETY, ...) answer is never partially used.
    if (candidate?.finishReason && candidate.finishReason !== 'STOP') {
      console.error('analyze-card: Gemini finished with reason', candidate.finishReason)
      return fail(502, 'invalid_ai_response', 'ECHO kreeg een onvolledig antwoord. Probeer het opnieuw.')
    }
    const text = candidate?.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? '').join('') ?? ''
    const stripped = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim()
    proposal = validateProposal(JSON.parse(stripped), today)
  } catch { proposal = null }
  if (!proposal) return fail(502, 'invalid_ai_response', 'ECHO kreeg een onbruikbaar antwoord. Probeer het opnieuw.')

  // Only the number of history items is exposed, never the history itself.
  const context = { completedTasks: recentCompleted.length, attachments: imageParts.length }

  // Store as a pending proposal (RLS: insert only for the caller).
  const { data: saved, error: saveError } = await supabase.from('agent_proposals')
    .insert({ user_id: userId, card_id: card.id, kind: 'card_analysis', summary: proposal.summary, payload: { ...proposal, context }, status: 'pending' })
    .select('id').single()
  if (saveError || !saved) return fail(500, 'save_failed', 'Het voorstel kon niet worden opgeslagen.')

  return json(200, { proposalId: saved.id, proposal, context })
})

/**
 * At most MAX_HISTORY_CARDS cards completed in the last HISTORY_DAYS days, newest first,
 * reduced to title, priority, completion date and (when known) the current list name.
 * Runs with the caller's JWT, so RLS limits it to the caller's own cards.
 */
async function loadCompletedHistory(supabase: SupabaseClient, userId: string, excludeCardId: string): Promise<CompletedSummary[]> {
  const since = new Date(Date.now() - HISTORY_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase.from('kanban_cards')
    .select('title, priority, completed_at, list_id')
    .eq('user_id', userId)
    .not('completed_at', 'is', null)
    .gte('completed_at', since)
    .neq('id', excludeCardId)
    .order('completed_at', { ascending: false })
    .limit(MAX_HISTORY_CARDS)
  if (error || !data) return []
  const rows = data as CompletedRow[]

  const listIds = [...new Set(rows.map((row) => row.list_id).filter((id): id is string => typeof id === 'string'))]
  const listTitles = new Map<string, string>()
  if (listIds.length) {
    const { data: lists } = await supabase.from('kanban_lists').select('id, title').eq('user_id', userId).in('id', listIds)
    for (const list of (lists ?? []) as { id: string; title: string }[]) listTitles.set(list.id, clean(list.title, 80))
  }

  return rows.flatMap((row): CompletedSummary[] => {
    const titel = clean(row.title, MAX_HISTORY_TITLE_CHARS)
    if (!titel || typeof row.completed_at !== 'string') return []
    const prioriteit: Priority = row.priority === 'low' || row.priority === 'high' ? row.priority : 'medium'
    const lijst = row.list_id ? listTitles.get(row.list_id) : undefined
    return [{ titel, prioriteit, afgerond: row.completed_at.slice(0, 10), ...(lijst ? { lijst } : {}) }]
  })
}

type LoadedAttachments = { parts: { inlineData: { mimeType: string; data: string } }[] } | { status: number; code: string; error: string }

/** Loads the explicitly chosen screenshots of this card. Runs under the caller's JWT (RLS + Storage policies). */
async function loadAttachments(supabase: SupabaseClient, userId: string, cardId: string, ids: string[]): Promise<LoadedAttachments> {
  const { data, error } = await supabase.from('card_attachments')
    .select('id, storage_path, mime_type, size_bytes')
    .eq('user_id', userId).eq('card_id', cardId).in('id', ids)
  if (error) return { status: 500, code: 'attachment_lookup_failed', error: 'De bijlagen konden niet worden geladen.' }
  const rows = (data ?? []) as { id: string; storage_path: string; mime_type: string; size_bytes: number }[]
  if (rows.length !== ids.length) return { status: 404, code: 'attachment_not_found', error: 'Een bijlage bestaat niet (meer) of hoort niet bij deze kaart.' }
  if (rows.reduce((sum, row) => sum + row.size_bytes, 0) > MAX_ATTACHMENT_TOTAL_BYTES) return { status: 413, code: 'attachments_too_large', error: 'De gekozen bijlagen zijn samen te groot om mee te sturen.' }

  const parts: { inlineData: { mimeType: string; data: string } }[] = []
  for (const row of rows) {
    if (!ALLOWED_IMAGE_TYPES.includes(row.mime_type) || !row.storage_path.startsWith(`${userId}/${cardId}/`)) {
      return { status: 400, code: 'invalid_attachment', error: 'Deze bijlage kan niet worden meegestuurd.' }
    }
    const { data: blob, error: downloadError } = await supabase.storage.from(ATTACHMENT_BUCKET).download(row.storage_path)
    if (downloadError || !blob) return { status: 500, code: 'attachment_download_failed', error: 'Een bijlage kon niet worden gelezen.' }
    parts.push({ inlineData: { mimeType: row.mime_type, data: toBase64(new Uint8Array(await blob.arrayBuffer())) } })
  }
  return { parts }
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

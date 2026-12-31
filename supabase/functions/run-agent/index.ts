// ECHO "run-agent" Edge Function.
// Lets the signed-in user have Gemini WORK on one of their own Kanban cards (draft an email, write a
// section, make a plan, summarise, analyse chosen screenshots, ...). The result is returned as text and
// stored as a pending run in agent_proposals (kind = 'agent_run'). The card itself is NEVER changed here:
// saving a result to the card is a separate, explicit action in the browser.
//
// Capabilities are deliberately limited: the model only sees what this function sends it (the card, its
// subtasks, the user's instruction, an optional previous version, and screenshots the user ticked).
// It cannot browse, open links, send email or act outside ECHO, and the prompt tells it to say so.
//
// Security (same model as analyze-card):
// - The browser sends ids + instruction text only. Card data is read server-side with the caller's JWT,
//   so Row Level Security guarantees ownership. No service-role key is used.
// - GEMINI_API_KEY lives in the function environment and is never returned or logged.
// - No board-wide or completed-task history is sent. A previous run is only included when the user asks
//   to refine it, and it must belong to the same card and user.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.49.4'

/** Same free-tier model as analyze-card. */
const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`
const GEMINI_MAX_OUTPUT_TOKENS = 8192
const GEMINI_TIMEOUT_MS = 55_000
const MAX_DESCRIPTION_CHARS = 8000
const MAX_INSTRUCTION_CHARS = 4000
const MAX_PREVIOUS_OUTPUT_CHARS = 16000
const MAX_OUTPUT_CHARS = 30000
const MAX_SUBTASKS_IN_CONTEXT = 30
/** Abuse guard: maximum agent runs per user per minute. */
const MAX_RUNS_PER_MINUTE = 5
const MAX_ATTACHMENTS = 3
const MAX_ATTACHMENT_TOTAL_BYTES = 8 * 1024 * 1024
const ATTACHMENT_BUCKET = 'card-attachments'
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const RUN_KIND = 'agent_run'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}
const fail = (status: number, code: string, message: string) => json(status, { error: { code, message } })
const oneLine = (value: string, max: number) => value.replace(/\s+/g, ' ').trim().slice(0, max)

const SYSTEM_PROMPT = `Je bent de ECHO-agent in een persoonlijke werkruimte. De gebruiker kiest één taak van zijn kanbanbord en vraagt jou om daar WERK aan te doen.

Wat je doet:
- Lever direct het gevraagde resultaat zelf op (bijvoorbeeld een conceptmail, een tekst of rapportsectie, een analyse, ideeën, een gestructureerd plan of een samenvatting). Geef dus geen uitleg over hoe de gebruiker het zelf kan doen, tenzij daar expliciet om wordt gevraagd.
- Gebruik de taak (titel, omschrijving, prioriteit, deadline, lijst, subtaken) en de instructie van de gebruiker als context. Meegestuurde afbeeldingen zijn screenshots die de gebruiker bewust heeft gekozen.
- Volg de taal van de instructie. Is er geen instructie, schrijf dan in het Nederlands.
- Gebruik eenvoudige Markdown (koppen met #, lijsten met -, **vet**) als dat de leesbaarheid helpt.

Wat je NIET kunt en nooit mag beweren:
- Je hebt geen internet, kunt geen websites of links openen, geen externe documenten lezen en geen e-mails versturen, afspraken plannen of iets buiten deze tekst uitvoeren.
- Beweer nooit dat iets is verstuurd, opgeslagen, ingepland of afgerond. Jij levert alleen tekst die de gebruiker zelf beoordeelt.
- Verzin geen feiten, cijfers, namen of bronnen. Ontbreekt informatie, gebruik dan duidelijke placeholders zoals [naam ontvanger] en noem kort wat er ontbreekt.
- Neem geen persoonlijke gegevens van screenshots over die niet nodig zijn voor de opdracht.

Als er een "vorigeVersie" is meegestuurd, pas die versie aan volgens de "verfijning" in plaats van opnieuw te beginnen.
Geef alleen het resultaat terug, zonder inleidende zin als "Natuurlijk!" en zonder afsluitende vragen.`

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return fail(405, 'method_not_allowed', 'Alleen POST is toegestaan.')

  const token = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return fail(401, 'unauthenticated', 'Je bent niet ingelogd.')

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const geminiKey = Deno.env.get('GEMINI_API_KEY')
  if (!supabaseUrl || !anonKey) return fail(500, 'server_config', 'De server is niet goed geconfigureerd.')
  if (!geminiKey) return fail(500, 'missing_api_key', 'De AI-sleutel ontbreekt op de server. Neem contact op met de beheerder.')

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) return fail(401, 'unauthenticated', 'Je sessie is verlopen. Log opnieuw in.')
  const userId = userData.user.id

  let cardId = ''
  let instruction = ''
  let refinement = ''
  let previousRunId = ''
  let attachmentIds: string[] = []
  try {
    const body: unknown = await request.json()
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>
      if (typeof record.cardId === 'string') cardId = record.cardId
      if (typeof record.instruction === 'string') instruction = record.instruction.trim()
      if (typeof record.refinement === 'string') refinement = record.refinement.trim()
      if (typeof record.previousRunId === 'string') previousRunId = record.previousRunId
      if (Array.isArray(record.attachmentIds)) attachmentIds = [...new Set(record.attachmentIds.filter((id): id is string => typeof id === 'string'))]
    }
  } catch { /* handled below */ }
  if (!UUID_RE.test(cardId)) return fail(400, 'invalid_request', 'Ongeldige taak.')
  if (instruction.length > MAX_INSTRUCTION_CHARS || refinement.length > MAX_INSTRUCTION_CHARS) return fail(400, 'instruction_too_long', `Een instructie mag maximaal ${MAX_INSTRUCTION_CHARS} tekens zijn.`)
  if (previousRunId && !UUID_RE.test(previousRunId)) return fail(400, 'invalid_request', 'Ongeldige vorige versie.')
  if (refinement && !previousRunId) return fail(400, 'invalid_request', 'Een verfijning heeft een vorige versie nodig.')
  if (attachmentIds.length > MAX_ATTACHMENTS) return fail(400, 'too_many_attachments', `Je kunt maximaal ${MAX_ATTACHMENTS} bijlagen meesturen.`)
  if (attachmentIds.some((id) => !UUID_RE.test(id))) return fail(400, 'invalid_request', 'Ongeldige bijlage.')

  const since = new Date(Date.now() - 60_000).toISOString()
  const { count } = await supabase.from('agent_proposals').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('kind', RUN_KIND).gte('created_at', since)
  if ((count ?? 0) >= MAX_RUNS_PER_MINUTE) return fail(429, 'rate_limited', 'Je hebt te veel agent-taken kort na elkaar gestart. Wacht een minuut en probeer het opnieuw.')

  const { data: card, error: cardError } = await supabase.from('kanban_cards')
    .select('id, title, description, priority, due_at, list_id')
    .eq('id', cardId).eq('user_id', userId).maybeSingle()
  if (cardError) return fail(500, 'card_lookup_failed', 'De taak kon niet worden geladen.')
  if (!card) return fail(404, 'card_not_found', 'Deze taak bestaat niet of is niet van jou.')

  let listTitle: string | null = null
  if (card.list_id) {
    const { data: list } = await supabase.from('kanban_lists').select('title').eq('id', card.list_id).eq('user_id', userId).maybeSingle()
    listTitle = list?.title ?? null
  }

  // Subtasks are part of the task itself. A missing table (old migration state) simply means: none.
  const { data: subtaskRows } = await supabase.from('kanban_subtasks').select('title, completed')
    .eq('card_id', card.id).order('position').limit(MAX_SUBTASKS_IN_CONTEXT)
  const subtasks = ((subtaskRows ?? []) as { title: string; completed: boolean }[])
    .map((row) => ({ titel: oneLine(row.title, 200), klaar: row.completed }))

  // Previous version (refine / regenerate): must be an agent run on this same card of this same user.
  let previousOutput: string | null = null
  if (previousRunId) {
    const { data: previous } = await supabase.from('agent_proposals').select('id, card_id, kind, payload')
      .eq('id', previousRunId).eq('user_id', userId).maybeSingle()
    const output = (previous?.payload as { output?: unknown } | null)?.output
    if (!previous || previous.card_id !== card.id || previous.kind !== RUN_KIND || typeof output !== 'string') {
      return fail(404, 'run_not_found', 'De vorige versie bestaat niet (meer) of hoort niet bij deze taak.')
    }
    previousOutput = output.slice(0, MAX_PREVIOUS_OUTPUT_CHARS)
  }

  let imageParts: { inlineData: { mimeType: string; data: string } }[] = []
  if (attachmentIds.length) {
    const loaded = await loadAttachments(supabase, userId, card.id, attachmentIds)
    if ('error' in loaded) return fail(loaded.status, loaded.code, loaded.error)
    imageParts = loaded.parts
  }

  const today = new Date().toISOString().slice(0, 10)
  const taskForModel = {
    titel: card.title,
    omschrijving: (card.description ?? '').slice(0, MAX_DESCRIPTION_CHARS),
    prioriteit: card.priority,
    deadline: card.due_at ? String(card.due_at).slice(0, 10) : null,
    lijst: listTitle,
    subtaken: subtasks,
    vandaag: today,
  }
  const input: Record<string, unknown> = {
    taak: taskForModel,
    instructie: instruction || 'Geen extra instructie. Lever het meest logische resultaat op voor deze taak.',
  }
  if (previousOutput !== null && refinement) { input.vorigeVersie = previousOutput; input.verfijning = refinement }

  let geminiResponse: Response
  try {
    geminiResponse = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }, ...imageParts] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS },
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') return fail(504, 'ai_timeout', 'ECHO deed er te lang over. Probeer het opnieuw of maak de opdracht kleiner.')
    return fail(502, 'ai_unreachable', 'ECHO kon de AI-dienst niet bereiken. Probeer het later opnieuw.')
  }

  if (geminiResponse.status === 429) return fail(429, 'ai_rate_limited', 'De AI-dienst is even overbelast (limiet bereikt). Probeer het over een minuut opnieuw.')
  if (!geminiResponse.ok) {
    console.error('run-agent: Gemini request failed with status', geminiResponse.status)
    if ([400, 403, 404].includes(geminiResponse.status)) return fail(502, 'ai_config', 'De AI-dienst weigerde het verzoek (sleutel of model). Neem contact op met de beheerder.')
    return fail(502, 'ai_error', 'De AI-dienst gaf een fout. Probeer het later opnieuw.')
  }

  type GeminiResult = {
    candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[]
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number }
    modelVersion?: string
  }
  let result: GeminiResult
  try { result = await geminiResponse.json() as GeminiResult } catch { return fail(502, 'invalid_ai_response', 'ECHO kreeg een onbruikbaar antwoord. Probeer het opnieuw.') }
  const candidate = result.candidates?.[0]
  if (candidate?.finishReason && candidate.finishReason !== 'STOP') {
    console.error('run-agent: Gemini finished with reason', candidate.finishReason)
    if (candidate.finishReason === 'MAX_TOKENS') return fail(502, 'ai_truncated', 'Het resultaat werd te lang en is afgebroken. Maak de opdracht kleiner of specifieker.')
    return fail(502, 'ai_blocked', 'De AI-dienst wilde deze opdracht niet uitvoeren. Pas de instructie aan en probeer het opnieuw.')
  }
  const output = (candidate?.content?.parts ?? []).filter((part) => !part.thought).map((part) => part.text ?? '').join('').trim().slice(0, MAX_OUTPUT_CHARS)
  if (!output) return fail(502, 'invalid_ai_response', 'ECHO gaf geen resultaat terug. Probeer het opnieuw.')

  const usage = {
    promptTokens: result.usageMetadata?.promptTokenCount ?? null,
    outputTokens: result.usageMetadata?.candidatesTokenCount ?? null,
    totalTokens: result.usageMetadata?.totalTokenCount ?? null,
  }
  const model = typeof result.modelVersion === 'string' && result.modelVersion ? result.modelVersion : GEMINI_MODEL
  const context = { subtasks: subtasks.length, attachments: imageParts.length, previousVersion: previousOutput !== null && Boolean(refinement) }
  const summary = oneLine(refinement || instruction || `Agent-taak: ${card.title}`, 300) || 'Agent-taak'

  const { data: saved, error: saveError } = await supabase.from('agent_proposals')
    .insert({
      user_id: userId, card_id: card.id, kind: RUN_KIND, summary, status: 'pending',
      payload: { instruction, refinement: refinement || null, parentRunId: previousRunId || null, output, model, usage, context },
    })
    .select('id, created_at').single()
  if (saveError || !saved) return fail(500, 'save_failed', 'Het resultaat kon niet worden opgeslagen.')

  return json(200, { runId: saved.id, createdAt: saved.created_at, output, model, usage, context })
})

type LoadedAttachments = { parts: { inlineData: { mimeType: string; data: string } }[] } | { status: number; code: string; error: string }

/** Loads the explicitly chosen screenshots of this card under the caller's JWT (RLS + Storage policies). */
async function loadAttachments(supabase: SupabaseClient, userId: string, cardId: string, ids: string[]): Promise<LoadedAttachments> {
  const { data, error } = await supabase.from('card_attachments')
    .select('id, storage_path, mime_type, size_bytes')
    .eq('user_id', userId).eq('card_id', cardId).in('id', ids)
  if (error) return { status: 500, code: 'attachment_lookup_failed', error: 'De bijlagen konden niet worden geladen.' }
  const rows = (data ?? []) as { id: string; storage_path: string; mime_type: string; size_bytes: number }[]
  if (rows.length !== ids.length) return { status: 404, code: 'attachment_not_found', error: 'Een bijlage bestaat niet (meer) of hoort niet bij deze taak.' }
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

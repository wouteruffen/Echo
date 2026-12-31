import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { AgentProposal, KanbanCard, ProposalStatus } from '../types/kanban'

/**
 * Agent runs reuse the existing `agent_proposals` table (kind = 'agent_run'), so no migration is needed:
 * - status pending  = awaiting review, accepted = approved (optionally saved to the card), rejected = rejected/replaced
 * - payload holds instruction, refinement, output, model, token usage and the id of the version it refines.
 * Created by the `run-agent` Edge Function; the browser only resolves the status.
 */
export const AGENT_RUN_KIND = 'agent_run'

export interface AgentUsage {
  promptTokens: number | null
  outputTokens: number | null
  totalTokens: number | null
}

export interface AgentRun {
  id: string
  cardId: string
  instruction: string
  refinement: string | null
  parentRunId: string | null
  output: string
  model: string | null
  usage: AgentUsage | null
  attachments: number
  status: ProposalStatus
  savedToCard: boolean
  createdAt: string
  resolvedAt: string | null
}

export interface RunAgentInput {
  cardId: string
  instruction: string
  attachmentIds?: string[]
  /** Refine this earlier run (requires `refinement`). */
  previousRunId?: string
  refinement?: string
}

function client() {
  if (!supabase) throw new Error('Supabase is nog niet geconfigureerd.')
  return supabase
}

const str = (value: unknown) => typeof value === 'string' ? value : null
const num = (value: unknown) => typeof value === 'number' ? value : null

function toRun(row: AgentProposal): AgentRun {
  const payload = row.payload ?? {}
  const usage = payload.usage && typeof payload.usage === 'object' ? payload.usage as Record<string, unknown> : null
  const context = payload.context && typeof payload.context === 'object' ? payload.context as Record<string, unknown> : {}
  return {
    id: row.id,
    cardId: row.card_id ?? '',
    instruction: str(payload.instruction) ?? '',
    refinement: str(payload.refinement),
    parentRunId: str(payload.parentRunId),
    // Show the version the user approved (possibly edited); refinements always start from the model's own output server-side.
    output: str(payload.approvedOutput) ?? str(payload.output) ?? '',
    model: str(payload.model),
    usage: usage ? { promptTokens: num(usage.promptTokens), outputTokens: num(usage.outputTokens), totalTokens: num(usage.totalTokens) } : null,
    attachments: num(context.attachments) ?? 0,
    status: row.status,
    savedToCard: typeof payload.savedToCardAt === 'string',
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
  }
}

const proposalFields = 'id, card_id, kind, summary, payload, status, created_at, resolved_at'

export async function runAgent(input: RunAgentInput): Promise<AgentRun> {
  const body: Record<string, unknown> = { cardId: input.cardId, instruction: input.instruction }
  if (input.attachmentIds?.length) body.attachmentIds = input.attachmentIds
  if (input.previousRunId) body.previousRunId = input.previousRunId
  if (input.refinement) body.refinement = input.refinement
  const { data, error } = await client().functions.invoke<{ runId: string; createdAt: string; output: string; model: string; usage: AgentUsage; context: { attachments?: number } }>('run-agent', { body })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload: unknown = await error.context.json().catch(() => null)
      const message = payload && typeof payload === 'object' && 'error' in payload ? (payload as { error?: { message?: unknown } }).error?.message : null
      throw new Error(typeof message === 'string' ? message : 'De agent-taak is mislukt.')
    }
    throw new Error('ECHO is niet bereikbaar. Controleer je verbinding en of de functie run-agent is gedeployed.')
  }
  if (!data?.runId || !data.output) throw new Error('ECHO gaf geen bruikbaar resultaat terug.')
  return {
    id: data.runId, cardId: input.cardId, instruction: input.instruction, refinement: input.refinement ?? null,
    parentRunId: input.previousRunId ?? null, output: data.output, model: data.model ?? null, usage: data.usage ?? null,
    attachments: data.context?.attachments ?? 0, status: 'pending', savedToCard: false, createdAt: data.createdAt, resolvedAt: null,
  }
}

/** Agent runs and card analyses for one card, newest first. */
export async function listCardAgentHistory(cardId: string): Promise<{ runs: AgentRun[]; analyses: AgentProposal[] }> {
  const { data, error } = await client().from('agent_proposals').select(proposalFields)
    .eq('card_id', cardId).order('created_at', { ascending: false }).limit(50)
  if (error) throw error
  const rows = (data ?? []) as AgentProposal[]
  return {
    runs: rows.filter((row) => row.kind === AGENT_RUN_KIND).map(toRun),
    analyses: rows.filter((row) => row.kind === 'card_analysis'),
  }
}

/** Marks a run as approved or rejected. `savedToCard` is recorded in the payload for history. */
export async function resolveRun(run: AgentRun, status: 'accepted' | 'rejected', extra: { savedToCard?: boolean; editedOutput?: string } = {}): Promise<void> {
  const api = client()
  const { data, error: readError } = await api.from('agent_proposals').select('payload').eq('id', run.id).single()
  if (readError) throw readError
  const payload = { ...((data?.payload as Record<string, unknown> | null) ?? {}) }
  if (extra.savedToCard) payload.savedToCardAt = new Date().toISOString()
  if (extra.editedOutput !== undefined && extra.editedOutput !== run.output) payload.approvedOutput = extra.editedOutput
  const { error } = await api.from('agent_proposals').update({ status, resolved_at: new Date().toISOString(), payload }).eq('id', run.id)
  if (error) throw error
}

const resultHeading = (date: Date) => `── ECHO-agent resultaat · ${new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date)} ──`

/**
 * Appends an approved result to the card's description. Only the description changes:
 * list, status and completion stay exactly as they are, so the card is never marked as done.
 */
export async function appendResultToCard(cardId: string, result: string): Promise<KanbanCard> {
  const api = client()
  const { data: current, error: readError } = await api.from('kanban_cards').select('description').eq('id', cardId).single()
  if (readError) throw readError
  const existing = (current?.description as string | null)?.trimEnd() ?? ''
  const block = `${resultHeading(new Date())}\n${result.trim()}`
  const description = existing ? `${existing}\n\n${block}` : block
  const { data, error } = await api.from('kanban_cards').update({ description }).eq('id', cardId).select('*').single()
  if (error) throw error
  return data as KanbanCard
}

export async function getCard(cardId: string): Promise<KanbanCard | null> {
  const { data, error } = await client().from('kanban_cards').select('*').eq('id', cardId).maybeSingle()
  if (error) throw error
  return data as KanbanCard | null
}

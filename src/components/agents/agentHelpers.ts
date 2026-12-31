import type { KanbanCard, KanbanList, KanbanPriority } from '../../types/kanban'
import type { AgentRun } from '../../services/agentRunService'

export const priorityLabels: Record<KanbanPriority, string> = { high: 'Hoog', medium: 'Normaal', low: 'Laag' }

/** Same rule as the board: a card sits in its list, or (legacy) in the list matching its status. */
export function belongsTo(card: KanbanCard, list: KanbanList) {
  return card.list_id ? card.list_id === list.id : card.status === list.system_status
}

export type AgentState = 'ready' | 'processing' | 'review' | 'completed' | 'failed'

export const stateLabels: Record<AgentState, string> = {
  ready: 'Gereed',
  processing: 'Bezig',
  review: 'Wacht op beoordeling',
  completed: 'Voltooid',
  failed: 'Mislukt',
}

export function runStatusLabel(run: AgentRun) {
  if (run.status === 'pending') return 'Te beoordelen'
  if (run.status === 'accepted') return run.savedToCard ? 'Opgeslagen in kaart' : 'Goedgekeurd'
  return 'Afgewezen'
}

export const stamp = (value: string) => new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))

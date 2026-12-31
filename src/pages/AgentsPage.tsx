import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AuthGate from '../components/AuthGate'
import AgentModePicker from '../components/AgentModePicker'
import ConfirmDialog from '../components/ConfirmDialog'
import TaskPicker from '../components/agents/TaskPicker'
import TaskContext from '../components/agents/TaskContext'
import AgentOutput from '../components/agents/AgentOutput'
import { belongsTo, type AgentState } from '../components/agents/agentHelpers'
import { useAgentMode, type AgentMode } from '../hooks/useAgentMode'
import { isSupabaseConfigured } from '../lib/supabase'
import { listCards, listLists } from '../services/kanbanService'
import { listSubtasks, type KanbanSubtask } from '../services/echoAgentService'
import { listAttachments, signedUrls, type CardAttachment } from '../services/attachmentService'
import { appendResultToCard, getCard, listCardAgentHistory, resolveRun, runAgent, type AgentRun, type RunAgentInput } from '../services/agentRunService'
import type { AgentProposal, KanbanCard, KanbanList } from '../types/kanban'
import './AgentsPage.css'

const message = (error: unknown, fallback: string) => error instanceof Error ? error.message : fallback

/** What the current permission mode means on this page. Every mode still needs an explicit click to save. */
const modeNotes: Record<AgentMode['id'], string> = {
  suggest: 'Alleen voorstellen: je beoordeelt het resultaat en kiest zelf of het in de kaart wordt opgeslagen. Het resultaat is niet bewerkbaar.',
  suggest_edit: 'Voorstellen met aanpassen: je kunt het resultaat bewerken voordat je het goedkeurt of opslaat.',
  read_update: 'Lezen & bijwerken: je kunt het resultaat bewerken en in de bestaande kaart opslaan.',
  auto: 'Automatisch: je kunt het resultaat bewerken. Opslaan in de kaart gebeurt op deze pagina nog steeds alleen na jouw klik.',
}

export default function AgentsPage() {
  const { mode, setModeId } = useAgentMode()
  return (
    <section className="agents-page">
      <header className="kanban-header agents-header">
        <div>
          <h1 className="kanban-title">Agents</h1>
          <p className="agents-subtitle">Laat ECHO werken aan een taak van je bord. Jij beoordeelt het resultaat.</p>
        </div>
        <AgentModePicker mode={mode} setModeId={setModeId} />
      </header>
      <AuthGate><AgentsWorkspace mode={mode} /></AuthGate>
    </section>
  )
}

function AgentsWorkspace({ mode }: { mode: AgentMode }) {
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('task')
  const [lists, setLists] = useState<KanbanList[]>([])
  const [cards, setCards] = useState<KanbanCard[]>([])
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    Promise.all([listLists(), listCards()])
      .then(([nextLists, nextCards]) => { setLists(nextLists); setCards(nextCards) })
      .catch((reason: unknown) => setError(message(reason, 'Je taken konden niet worden geladen.')))
      .finally(() => setLoading(false))
  }, [])

  const onCardUpdated = useCallback((updated: KanbanCard) => setCards((all) => all.map((item) => item.id === updated.id ? updated : item)), [])

  if (error) return <p className="kanban-state kanban-state--error" role="alert">{error}</p>

  return <>
    <p className="agents-mode-note"><span aria-hidden="true">ⓘ</span> {modeNotes[mode.id]}</p>
    <div className="agents-grid">
      <TaskPicker lists={lists} cards={cards} loading={loading} selectedId={selectedId} onSelect={(card) => { if (card.id !== selectedId) setParams({ task: card.id }) }} />
      {/* Keyed by task: switching tasks starts a clean session, so no state leaks between tasks. */}
      <TaskSession key={selectedId ?? 'none'} taskId={selectedId} lists={lists} canEdit={mode.id !== 'suggest'} onCardUpdated={onCardUpdated} />
    </div>
  </>
}

interface SessionProps {
  taskId: string | null
  lists: KanbanList[]
  /** Whether the permission mode lets the user edit a result before approving it. */
  canEdit: boolean
  onCardUpdated: (card: KanbanCard) => void
}

function TaskSession({ taskId, lists, canEdit, onCardUpdated }: SessionProps) {
  const [card, setCard] = useState<KanbanCard | null>(null)
  const [cardLoading, setCardLoading] = useState(Boolean(taskId && isSupabaseConfigured))
  const [cardError, setCardError] = useState<string | null>(null)
  const [subtasks, setSubtasks] = useState<KanbanSubtask[]>([])
  const [attachments, setAttachments] = useState<CardAttachment[]>([])
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({})
  const [included, setIncluded] = useState<string[]>([])
  const [runs, setRuns] = useState<AgentRun[]>([])
  const [analyses, setAnalyses] = useState<AgentProposal[]>([])

  const [instruction, setInstruction] = useState('')
  const [run, setRun] = useState<AgentRun | null>(null)
  const [draft, setDraft] = useState('')
  const [refinement, setRefinement] = useState('')
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirmSave, setConfirmSave] = useState(false)
  const lastRequest = useRef<{ input: RunAgentInput; replaces: AgentRun | null } | null>(null)
  // Results that arrive after this session was left (task switched / page closed) are ignored.
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const cancelSave = useCallback(() => setConfirmSave(false), [])

  const loadHistory = useCallback(async (cardId: string) => {
    const history = await listCardAgentHistory(cardId)
    if (!alive.current) return
    setRuns(history.runs); setAnalyses(history.analyses)
  }, [])

  // Load the selected task fresh from Supabase: the card stays the single source of truth.
  useEffect(() => {
    if (!taskId || !isSupabaseConfigured) return
    let active = true
    getCard(taskId)
      .then(async (row) => {
        if (!active) return
        if (!row) { setCardError('Deze taak bestaat niet meer of is niet van jou.'); return }
        setCard(row)
        const [subs, files] = await Promise.all([listSubtasks(row.id).catch(() => []), listAttachments(row.id).catch(() => [])])
        if (!active) return
        setSubtasks(subs); setAttachments(files)
        if (files.length) signedUrls(files.map((file) => file.storage_path)).then((urls) => { if (active) setAttachmentUrls(urls) }).catch(() => undefined)
        await loadHistory(row.id).catch(() => undefined)
      })
      .catch((reason: unknown) => { if (active) setCardError(message(reason, 'De taak kon niet worden geladen.')) })
      .finally(() => { if (active) setCardLoading(false) })
    return () => { active = false }
  }, [taskId, loadHistory])

  function showRun(next: AgentRun) {
    setRun(next); setDraft(next.output); setRefinement(''); setFailed(false); setError(null); setNotice(null); setCopied(false)
  }

  /** Runs the agent. A pending version that gets replaced (regenerate/refine) is marked rejected. */
  async function execute(input: RunAgentInput, replaces: AgentRun | null) {
    lastRequest.current = { input, replaces }
    setGenerating(true); setFailed(false); setError(null); setNotice(null); setCopied(false)
    try {
      const result = await runAgent(input)
      if (replaces?.status === 'pending') await resolveRun(replaces, 'rejected').catch(() => undefined)
      if (!alive.current) return
      showRun(result)
      await loadHistory(input.cardId).catch(() => undefined)
    } catch (reason) {
      if (!alive.current) return
      setFailed(true); setError(message(reason, 'De agent-taak is mislukt.'))
    } finally {
      if (alive.current) setGenerating(false)
    }
  }

  const start = () => { if (card) void execute({ cardId: card.id, instruction: instruction.trim(), attachmentIds: included }, run) }
  const regenerate = () => { if (card && run) void execute({ cardId: card.id, instruction: run.instruction, attachmentIds: included }, run) }
  const refine = () => {
    if (card && run && refinement.trim()) void execute({ cardId: card.id, instruction: run.instruction, attachmentIds: included, previousRunId: run.id, refinement: refinement.trim() }, run)
  }
  const retry = () => { if (lastRequest.current) void execute(lastRequest.current.input, lastRequest.current.replaces) }

  const finalText = () => (run ? (canEdit && run.status === 'pending' ? draft : run.output) : '')

  async function resolve(status: 'accepted' | 'rejected', savedToCard = false) {
    if (!run) return
    const output = finalText()
    await resolveRun(run, status, { savedToCard, editedOutput: output })
    const updated: AgentRun = { ...run, status, savedToCard: savedToCard || run.savedToCard, output, resolvedAt: new Date().toISOString() }
    setRun(updated); setDraft(output)
    setRuns((all) => all.map((item) => item.id === run.id ? updated : item))
  }

  async function withSaving(action: () => Promise<void>, failLabel: string) {
    setSaving(true); setError(null)
    try { await action() } catch (reason) { setError(`${failLabel}: ${message(reason, 'onbekende fout')}`) } finally { setSaving(false) }
  }

  const approve = () => withSaving(async () => {
    await resolve('accepted')
    setNotice('Resultaat goedgekeurd en bewaard in de agent-geschiedenis van deze taak. De kaart zelf is niet gewijzigd.')
  }, 'Goedkeuren mislukt')

  const reject = () => withSaving(async () => {
    await resolve('rejected')
    setNotice('Resultaat afgewezen. Pas je instructie aan en start de agent opnieuw, of genereer een nieuwe versie.')
  }, 'Afwijzen mislukt')

  const save = () => {
    setConfirmSave(false)
    const text = finalText().trim()
    if (!card || !run || !text) return
    void withSaving(async () => {
      const updated = await appendResultToCard(card.id, text)
      setCard(updated); onCardUpdated(updated)
      await resolve('accepted', true)
      setNotice('Opgeslagen in de omschrijving van de originele kaart. De kaart staat nog in dezelfde lijst en is niet als afgerond gemarkeerd.')
    }, 'Opslaan mislukt')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(finalText())
      setCopied(true); window.setTimeout(() => { if (alive.current) setCopied(false) }, 2000)
    } catch { setError('Kopiëren is niet gelukt. Selecteer de tekst en kopieer handmatig.') }
  }

  const busy = generating || saving
  const state: AgentState = generating ? 'processing'
    : failed ? 'failed'
    : run?.status === 'pending' ? 'review'
    : run?.status === 'accepted' ? 'completed'
    : 'ready'
  const listTitle = card ? lists.find((list) => belongsTo(card, list))?.title ?? null : null

  return <>
    <TaskContext card={card} listTitle={listTitle} loading={cardLoading} loadError={cardError}
      subtasks={subtasks} attachments={attachments} attachmentUrls={attachmentUrls} includedAttachments={included}
      onToggleAttachment={(id) => setIncluded((all) => all.includes(id) ? all.filter((value) => value !== id) : [...all, id])}
      runs={runs} analyses={analyses} activeRunId={run?.id ?? null} onOpenRun={showRun}
      instruction={instruction} onInstructionChange={setInstruction} onStart={start} busy={busy} />
    <AgentOutput card={card} state={state} run={run} error={error} notice={notice} canEdit={canEdit}
      draft={draft} onDraftChange={setDraft} refinement={refinement} onRefinementChange={setRefinement}
      copied={copied} busy={busy} onCopy={() => { void copy() }} onRegenerate={regenerate} onRefine={refine}
      onApprove={() => { void approve() }} onSave={() => setConfirmSave(true)} onReject={() => { void reject() }} onRetry={retry} />
    {confirmSave && <ConfirmDialog title="Resultaat opslaan in de kaart?" tone="warning" confirmLabel="Opslaan in kaart" onCancel={cancelSave} onConfirm={save}
      message="Het resultaat wordt onderaan de omschrijving van de originele kaart toegevoegd. Lijst, prioriteit en deadline blijven ongewijzigd en de kaart wordt niet als afgerond gemarkeerd." />}
  </>
}

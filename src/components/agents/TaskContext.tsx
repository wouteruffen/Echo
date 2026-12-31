import type { FormEvent, KeyboardEvent } from 'react'
import type { AgentProposal, KanbanCard } from '../../types/kanban'
import type { KanbanSubtask } from '../../services/echoAgentService'
import type { CardAttachment } from '../../services/attachmentService'
import type { AgentRun } from '../../services/agentRunService'
import { priorityLabels, runStatusLabel, stamp } from './agentHelpers'

const longDate = (value: string) => new Intl.DateTimeFormat('nl-NL', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value))
const proposalStatus: Record<AgentProposal['status'], string> = { pending: 'Open', accepted: 'Toegepast', rejected: 'Genegeerd' }
const MAX_AGENT_ATTACHMENTS = 3
const MAX_INSTRUCTION_CHARS = 4000

interface Props {
  card: KanbanCard | null
  listTitle: string | null
  loading: boolean
  loadError: string | null
  subtasks: KanbanSubtask[]
  attachments: CardAttachment[]
  attachmentUrls: Record<string, string>
  includedAttachments: string[]
  onToggleAttachment: (id: string) => void
  runs: AgentRun[]
  analyses: AgentProposal[]
  activeRunId: string | null
  onOpenRun: (run: AgentRun) => void
  instruction: string
  onInstructionChange: (value: string) => void
  onStart: () => void
  busy: boolean
}

export default function TaskContext(props: Props) {
  const { card, listTitle, loading, loadError, subtasks, attachments, attachmentUrls, includedAttachments, runs, analyses, instruction, busy } = props

  if (!card) return <section className="agents-panel agents-workspace" aria-labelledby="agents-workspace-title">
    <header className="agents-panel-head"><h2 id="agents-workspace-title"><span className="agents-panel-icon" aria-hidden="true">◈</span> Werkruimte</h2></header>
    <div className="agents-placeholder">
      {loading ? <p>Taak laden…</p> : <>
        <span className="agents-placeholder-icon" aria-hidden="true">✦</span>
        <p><strong>Kies links een taak van je bord.</strong></p>
        <p>ECHO laadt dan de titel, omschrijving, subtaken en bijlagen van die taak. Daarna vertel je wat de agent ermee moet doen.</p>
      </>}
      {loadError && <p className="agents-error" role="alert">{loadError}</p>}
    </div>
  </section>

  const done = subtasks.filter((item) => item.completed).length
  function submit(event: FormEvent) { event.preventDefault(); if (!busy) props.onStart() }
  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); if (!busy) props.onStart() }
  }

  return <section className="agents-panel agents-workspace" aria-labelledby="agents-workspace-title">
    <header className="agents-panel-head"><h2 id="agents-workspace-title"><span className="agents-panel-icon" aria-hidden="true">◈</span> Werkruimte</h2></header>

    <div className="agents-scroll">
      <article className={`agents-card agents-card--${card.priority}`}>
        <h3 className="agents-card-title">{card.title}</h3>
        <dl className="agents-facts">
          <div><dt>Prioriteit</dt><dd><span className={`agents-prio agents-prio--${card.priority}`}>{priorityLabels[card.priority]}</span></dd></div>
          <div><dt>Deadline</dt><dd>{card.due_at ? longDate(card.due_at) : <span className="agents-none">Geen deadline</span>}</dd></div>
          <div><dt>Lijst</dt><dd>{listTitle ?? <span className="agents-none">Onbekend</span>}</dd></div>
        </dl>

        <section className="agents-sub">
          <h4>Omschrijving</h4>
          {card.description?.trim() ? <p className="agents-description">{card.description}</p> : <p className="agents-none">Geen omschrijving. Geef de agent dan wat meer uitleg in je instructie.</p>}
        </section>

        <section className="agents-sub">
          <h4>Subtaken {subtasks.length > 0 && <small>{done}/{subtasks.length}</small>}</h4>
          {subtasks.length ? <ul className="agents-subtasks">{subtasks.map((item) => <li key={item.id} className={item.completed ? 'is-done' : undefined}>
            <span aria-hidden="true">{item.completed ? '☑' : '☐'}</span><span>{item.title}</span>
          </li>)}</ul> : <p className="agents-none">Geen subtaken.</p>}
        </section>

        <section className="agents-sub">
          <h4>Bijlagen {attachments.length > 0 && <small>{includedAttachments.length} van max. {MAX_AGENT_ATTACHMENTS} meegestuurd</small>}</h4>
          {attachments.length ? <>
            <ul className="agents-attachments">{attachments.map((item) => {
              const checked = includedAttachments.includes(item.id)
              const full = !checked && includedAttachments.length >= MAX_AGENT_ATTACHMENTS
              return <li key={item.id} className={checked ? 'is-included' : undefined}>
                <span className="agents-attach-thumb">{attachmentUrls[item.storage_path] ? <img src={attachmentUrls[item.storage_path]} alt="Screenshot bij deze taak" loading="lazy" /> : <span className="echo-spinner" aria-hidden="true" />}</span>
                <label><input type="checkbox" checked={checked} disabled={full || busy} onChange={() => props.onToggleAttachment(item.id)} /><span>Meesturen</span></label>
              </li>
            })}</ul>
            <p className="agents-hint">Afbeeldingen gaan alleen naar ECHO (Gemini) als je ze aanvinkt.</p>
          </> : <p className="agents-none">Geen bijlagen. Je voegt screenshots toe door ze in de kaart op het Board te plakken.</p>}
        </section>

        {analyses.length > 0 && <section className="agents-sub">
          <h4>Bestaande ECHO-voorstellen</h4>
          <ul className="agents-history">{analyses.slice(0, 5).map((item) => <li key={item.id} className="agents-history-item agents-history-item--static">
            <span className="agents-history-text">{item.summary}</span>
            <span className="agents-history-meta"><span className={`agents-badge agents-badge--${item.status}`}>{proposalStatus[item.status]}</span>{stamp(item.created_at)}</span>
          </li>)}</ul>
        </section>}
      </article>

      <form className="agents-instruction" onSubmit={submit}>
        <label htmlFor="agents-instruction-input">Wat moet de agent doen?</label>
        <textarea id="agents-instruction-input" value={instruction} onChange={(event) => props.onInstructionChange(event.target.value)} onKeyDown={onKey}
          placeholder="Beschrijf wat ECHO met deze taak moet doen… (bijv. ‘Schrijf een conceptmail aan de klant met een statusupdate’)"
          rows={5} maxLength={MAX_INSTRUCTION_CHARS} disabled={busy} />
        <div className="agents-instruction-foot">
          <p className="agents-hint">De agent ziet alleen deze taak, je instructie en aangevinkte bijlagen. Hij kan niet browsen, geen externe documenten openen en niets versturen.</p>
          <button type="submit" className="agents-primary" disabled={busy}>
            {busy ? <><span className="echo-spinner" aria-hidden="true" />Bezig…</> : <><span aria-hidden="true">✦</span> Start agent</>}
          </button>
        </div>
      </form>

      {runs.length > 0 && <section className="agents-sub agents-runs">
        <h4>Eerdere agent-runs voor deze taak</h4>
        <ul className="agents-history">{runs.slice(0, 10).map((run) => <li key={run.id}>
          <button type="button" className={`agents-history-item${run.id === props.activeRunId ? ' is-active' : ''}`} onClick={() => props.onOpenRun(run)} aria-pressed={run.id === props.activeRunId}>
            <span className="agents-history-text">{run.refinement ? `Verfijning: ${run.refinement}` : run.instruction || 'Zonder extra instructie'}</span>
            <span className="agents-history-meta"><span className={`agents-badge agents-badge--${run.status}`}>{runStatusLabel(run)}</span>{stamp(run.createdAt)}</span>
          </button>
        </li>)}</ul>
      </section>}
    </div>
  </section>
}

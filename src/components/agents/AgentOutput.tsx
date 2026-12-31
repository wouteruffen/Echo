import type { FormEvent } from 'react'
import type { KanbanCard } from '../../types/kanban'
import type { AgentRun } from '../../services/agentRunService'
import MarkdownText from './MarkdownText'
import { runStatusLabel, stamp, stateLabels, type AgentState } from './agentHelpers'

interface Props {
  card: KanbanCard | null
  state: AgentState
  run: AgentRun | null
  error: string | null
  notice: string | null
  /** Whether the current permission mode lets the user edit the result before approving it. */
  canEdit: boolean
  draft: string
  onDraftChange: (value: string) => void
  refinement: string
  onRefinementChange: (value: string) => void
  copied: boolean
  busy: boolean
  onCopy: () => void
  onRegenerate: () => void
  onRefine: () => void
  onApprove: () => void
  onSave: () => void
  onReject: () => void
  onRetry: () => void
}

export default function AgentOutput(props: Props) {
  const { card, state, run, error, notice, canEdit, draft, refinement, busy } = props
  const reviewing = run?.status === 'pending'

  function refine(event: FormEvent) { event.preventDefault(); if (refinement.trim() && !busy) props.onRefine() }

  return <section className="agents-panel agents-output" aria-labelledby="agents-output-title">
    <header className="agents-panel-head">
      <h2 id="agents-output-title"><span className="agents-panel-icon" aria-hidden="true">▤</span> Resultaat</h2>
      <span className={`agents-state agents-state--${state}`} role="status">
        {state === 'processing' ? <span className="echo-spinner" aria-hidden="true" /> : <span className="agents-state-dot" aria-hidden="true" />}
        {stateLabels[state]}
      </span>
    </header>

    <div className="agents-scroll" aria-live="polite">
      <div className="agents-processing-for">
        <span>Taak</span>
        <strong>{card ? card.title : 'Nog geen taak gekozen'}</strong>
      </div>

      {notice && <p className="agents-notice">{notice}</p>}

      {state === 'processing' && <div className="agents-progress">
        <span className="agents-progress-bar" aria-hidden="true" />
        <p>ECHO werkt aan deze taak. Dit duurt meestal 5 tot 30 seconden.</p>
      </div>}

      {error && state === 'failed' && <div className="agents-error" role="alert">
        <p><strong>Er ging iets mis.</strong> {error}</p>
        <button type="button" className="agents-secondary" onClick={props.onRetry} disabled={busy}>Opnieuw proberen</button>
      </div>}
      {error && state !== 'failed' && <p className="agents-error" role="alert">{error}</p>}

      {!run && state !== 'processing' && state !== 'failed' && <div className="agents-placeholder agents-placeholder--small">
        <p>{card ? 'Geef een instructie in de werkruimte en klik op “Start agent”. Het resultaat verschijnt hier.' : 'Het resultaat van de agent verschijnt hier.'}</p>
      </div>}

      {run && state !== 'processing' && <article className="agents-result">
        <header className="agents-result-head">
          <span className={`agents-badge agents-badge--${run.status}`}>{runStatusLabel(run)}</span>
          <span className="agents-result-meta">
            {stamp(run.createdAt)}{run.model && ` · ${run.model}`}{run.usage?.totalTokens != null && ` · ${run.usage.totalTokens.toLocaleString('nl-NL')} tokens`}{run.attachments > 0 && ` · ${run.attachments} ${run.attachments === 1 ? 'bijlage' : 'bijlagen'}`}
          </span>
        </header>

        {reviewing && canEdit
          ? <label className="agents-edit">
              <span>Je kunt het resultaat aanpassen voordat je het goedkeurt</span>
              <textarea value={draft} onChange={(event) => props.onDraftChange(event.target.value)} rows={16} disabled={busy} />
            </label>
          : <div className="agents-result-body"><MarkdownText text={reviewing ? draft : run.output} /></div>}

        <div className="agents-result-tools">
          <button type="button" className="agents-secondary" onClick={props.onCopy}>{props.copied ? '✓ Gekopieerd' : '⧉ Kopiëren'}</button>
          <button type="button" className="agents-secondary" onClick={props.onRegenerate} disabled={busy}>↻ Opnieuw genereren</button>
        </div>

        {reviewing && <>
          <div className="agents-review">
            <p className="agents-review-title">Beoordeel dit resultaat</p>
            <div className="agents-review-actions">
              <button type="button" className="agents-primary" onClick={props.onSave} disabled={busy || !draft.trim()}>Opslaan in kaart</button>
              <button type="button" className="agents-secondary agents-secondary--positive" onClick={props.onApprove} disabled={busy}>✓ Goedkeuren</button>
              <button type="button" className="agents-secondary agents-secondary--danger" onClick={props.onReject} disabled={busy}>✕ Afwijzen</button>
            </div>
            <p className="agents-hint">“Opslaan in kaart” voegt het resultaat toe aan de omschrijving van de originele kaart. De kaart wordt nooit automatisch als afgerond gemarkeerd.</p>
          </div>

          <form className="agents-refine" onSubmit={refine}>
            <label htmlFor="agents-refine-input">Verfijnen</label>
            <div className="agents-refine-row">
              <input id="agents-refine-input" type="text" value={refinement} onChange={(event) => props.onRefinementChange(event.target.value)}
                placeholder="Bijv. ‘Maak het korter en formeler’" maxLength={4000} disabled={busy} />
              <button type="submit" className="agents-secondary" disabled={busy || !refinement.trim()}>Verfijn</button>
            </div>
            {canEdit && draft !== run.output && <p className="agents-hint">Let op: een verfijning gaat uit van de oorspronkelijke versie van ECHO, niet van jouw handmatige aanpassingen.</p>}
          </form>
        </>}
      </article>}
    </div>
  </section>
}

import { useMemo, useState, type CSSProperties } from 'react'
import type { KanbanCard, KanbanList } from '../../types/kanban'
import { belongsTo, priorityLabels } from './agentHelpers'

const shortDate = (value: string) => new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' }).format(new Date(value))
const isOverdue = (value: string) => value.slice(0, 10) < new Date().toISOString().slice(0, 10)

const isCompleted = (card: KanbanCard, list: KanbanList) => list.system_status === 'done' || Boolean(card.completed_at)

interface Props {
  lists: KanbanList[]
  cards: KanbanCard[]
  loading: boolean
  selectedId: string | null
  onSelect: (card: KanbanCard) => void
}

export default function TaskPicker({ lists, cards, loading, selectedId, onSelect }: Props) {
  const [query, setQuery] = useState('')
  const [showCompleted, setShowCompleted] = useState(false)

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return lists.map((list) => ({
      list,
      cards: cards
        .filter((card) => belongsTo(card, list))
        .filter((card) => showCompleted || !isCompleted(card, list))
        .filter((card) => !needle || card.title.toLowerCase().includes(needle) || (card.description ?? '').toLowerCase().includes(needle))
        .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at)),
    })).filter((group) => group.cards.length > 0)
  }, [lists, cards, query, showCompleted])

  const total = groups.reduce((sum, group) => sum + group.cards.length, 0)

  return <section className="agents-panel agents-tasks" aria-labelledby="agents-tasks-title">
    <header className="agents-panel-head">
      <h2 id="agents-tasks-title"><span className="agents-panel-icon" aria-hidden="true">▦</span> Kies een taak</h2>
      <span className="agents-count">{total}</span>
    </header>

    <div className="agents-tasks-tools">
      <label className="agents-search">
        <span aria-hidden="true">⌕</span>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Zoek in je taken…" aria-label="Zoek taken" />
      </label>
      <label className="agents-toggle">
        <input type="checkbox" checked={showCompleted} onChange={(event) => setShowCompleted(event.target.checked)} />
        <span>Toon afgeronde taken</span>
      </label>
    </div>

    <div className="agents-tasks-list">
      {loading && <p className="agents-empty">Taken laden…</p>}
      {!loading && total === 0 && <p className="agents-empty">{query ? 'Geen taken gevonden voor deze zoekopdracht.' : 'Er staan nog geen open taken op je bord. Maak eerst een taak aan op het Board.'}</p>}
      {groups.map(({ list, cards: items }) => <div key={list.id} className="agents-group" style={list.color ? { '--list-accent': `var(--list-${list.color})` } as CSSProperties : undefined}>
        <h3 className={`agents-group-title${list.color ? ' agents-group-title--colored' : ''}`}>
          <span>{list.title}</span><small>{items.length}</small>
        </h3>
        <ul>
          {items.map((card) => {
            const selected = card.id === selectedId
            return <li key={card.id}>
              <button type="button" className={`agents-task${selected ? ' agents-task--selected' : ''}`} aria-pressed={selected} onClick={() => onSelect(card)}>
                <span className="agents-task-title">{card.title}</span>
                <span className="agents-task-meta">
                  <span className={`agents-prio agents-prio--${card.priority}`}>{priorityLabels[card.priority]}</span>
                  {card.due_at && <span className={`agents-due${isOverdue(card.due_at) && !isCompleted(card, list) ? ' agents-due--late' : ''}`}>◷ {shortDate(card.due_at)}</span>}
                  <span className="agents-task-list">{list.title}</span>
                </span>
              </button>
            </li>
          })}
        </ul>
      </div>)}
    </div>
  </section>
}

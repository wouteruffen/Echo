import { useEffect, useState, type FormEvent } from 'react'
import { listCardActivity } from '../../services/kanbanService'
import type { CardActivity, KanbanCard, KanbanList, KanbanPriority } from '../../types/kanban'
import type { CardDetails } from '../../hooks/useKanbanBoard'
import { priorityLabels } from './labels'

interface CardEditorProps {
  card: KanbanCard
  lists: KanbanList[]
  currentList: KanbanList | null
  onSave: (details: CardDetails, list: KanbanList) => void
  onDelete: () => void
  onClose: () => void
}

const dateValue = (value: string | null) => value ? value.slice(0, 10) : ''
const readTimestamp = (value: string) =>
  new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))

export default function CardEditor({ card, lists, currentList, onSave, onDelete, onClose }: CardEditorProps) {
  const [title, setTitle] = useState(card.title)
  const [description, setDescription] = useState(card.description ?? '')
  const [priority, setPriority] = useState<KanbanPriority>(card.priority)
  const [dueDate, setDueDate] = useState(dateValue(card.due_at))
  const [listId, setListId] = useState(currentList?.id ?? lists[0]?.id ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [activity, setActivity] = useState<CardActivity[] | null>(null)

  useEffect(() => {
    let active = true
    listCardActivity(card.id)
      .then((items) => { if (active) setActivity(items) })
      .catch(() => { if (active) setActivity([]) })
    return () => { active = false }
  }, [card.id, card.updated_at])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  function describe(item: CardActivity) {
    if (item.event_type === 'card_created') return 'Kaart aangemaakt'
    if (item.event_type === 'card_updated') return 'Details bewerkt'
    if (item.event_type === 'card_moved') {
      const target = lists.find((list) => list.id === item.detail.to_list_id)
      return target ? `Verplaatst naar ${target.title}` : 'Verplaatst'
    }
    return 'Kaart verwijderd'
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const list = lists.find((item) => item.id === listId)
    if (!list || !title.trim()) return
    onSave({
      title,
      description: description.trim() || null,
      priority,
      dueAt: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null,
    }, list)
  }

  return (
    <div className="kanban-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section className="kanban-modal" role="dialog" aria-modal="true" aria-labelledby="kanban-editor-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className="kanban-modal-header">
          <p className="kanban-eyebrow">Kaartdetails</p>
          <button className="kanban-modal-close" type="button" aria-label="Sluiten" onClick={onClose}>×</button>
        </header>
        <h2 id="kanban-editor-title">Maak de taak concreet.</h2>

        <form className="kanban-editor-form" onSubmit={submit}>
          <label>Titel<input value={title} onChange={(event) => setTitle(event.target.value)} required /></label>
          <label>
            Omschrijving
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Context, notities of gewenste uitkomst…" rows={5} />
          </label>
          <div className="kanban-editor-row kanban-editor-row--three">
            <label>
              Lijst
              <select value={listId} onChange={(event) => setListId(event.target.value)}>
                {lists.map((list) => <option key={list.id} value={list.id}>{list.title}</option>)}
              </select>
            </label>
            <label>
              Prioriteit
              <select value={priority} onChange={(event) => setPriority(event.target.value as KanbanPriority)}>
                {Object.entries(priorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label>Deadline<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
          </div>

          <footer className="kanban-editor-actions">
            {confirmDelete ? (
              <span className="kanban-delete-confirm">
                Zeker weten?
                <button className="kanban-delete-button" type="button" onClick={onDelete}>Ja, verwijderen</button>
                <button className="kanban-modal-cancel" type="button" onClick={() => setConfirmDelete(false)}>Nee</button>
              </span>
            ) : (
              <button className="kanban-delete-button" type="button" onClick={() => setConfirmDelete(true)}>Kaart verwijderen</button>
            )}
            <button className="kanban-modal-cancel" type="button" onClick={onClose}>Annuleren</button>
            <button className="kanban-add-button">Wijzigingen opslaan</button>
          </footer>
        </form>

        <section className="kanban-activity" aria-label="Activiteit">
          <p className="kanban-eyebrow">Activiteit</p>
          {activity === null && <p className="kanban-activity-empty">Laden…</p>}
          {activity?.length === 0 && <p className="kanban-activity-empty">Nog geen activiteit.</p>}
          {!!activity?.length && (
            <ol>
              {activity.map((item) => (
                <li key={item.id}>
                  <span>{describe(item)}</span>
                  <time dateTime={item.created_at}>{readTimestamp(item.created_at)}</time>
                </li>
              ))}
            </ol>
          )}
        </section>
      </section>
    </div>
  )
}

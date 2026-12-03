import { useRef, useState, type FormEvent } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { KanbanCard, KanbanList } from '../../types/kanban'
import KanbanCardItem from './KanbanCardItem'
import ListMenu from './ListMenu'

interface KanbanColumnProps {
  list: KanbanList
  cards: KanbanCard[]
  menuOpen: boolean
  isDropTarget: boolean
  onToggleMenu: () => void
  onCloseMenu: () => void
  onAddCard: (title: string) => void
  onRename: () => void
  onDelete: () => void
  onOpenCard: (card: KanbanCard) => void
}

export default function KanbanColumn({ list, cards, menuOpen, isDropTarget, onToggleMenu, onCloseMenu, onAddCard, onRename, onDelete, onOpenCard }: KanbanColumnProps) {
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const { setNodeRef } = useDroppable({ id: list.id, data: { type: 'list' } })
  const menuId = `list-menu-${list.id}`

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) return
    onAddCard(title)
    setTitle('')
    setAdding(false)
  }

  return (
    <article className={`trello-list ${isDropTarget ? 'trello-list--drop-target' : ''}`}>
      <header className="trello-list-header">
        <h2>{list.title}</h2>
        <div className="trello-list-actions">
          <span>{cards.length}</span>
          <button
            ref={triggerRef}
            className="trello-menu-trigger"
            type="button"
            aria-label={`Acties voor ${list.title}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? menuId : undefined}
            onClick={onToggleMenu}
          >
            •••
          </button>
          {menuOpen && (
            <ListMenu
              id={menuId}
              label={`Acties voor ${list.title}`}
              anchorRef={triggerRef}
              onClose={onCloseMenu}
              actions={[
                { label: 'Kaart toevoegen', onSelect: () => setAdding(true) },
                { label: 'Lijst hernoemen', onSelect: onRename },
                { label: 'Lijst verwijderen', onSelect: onDelete },
              ]}
            />
          )}
        </div>
      </header>

      <SortableContext items={cards.map((card) => card.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="trello-cards">
          {cards.map((card) => <KanbanCardItem key={card.id} card={card} listId={list.id} onOpen={onOpenCard} />)}
          {!cards.length && <p className="trello-cards-empty">{isDropTarget ? 'Laat hier los' : 'Sleep een kaart hierheen'}</p>}
        </div>
      </SortableContext>

      {adding ? (
        <form className="trello-add-card-form" onSubmit={submit}>
          <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Titel van deze kaart" />
          <div>
            <button type="submit" className="kanban-add-button">Toevoegen</button>
            <button type="button" className="trello-text-button" onClick={() => setAdding(false)}>Annuleren</button>
          </div>
        </form>
      ) : (
        <button className="trello-add-card" type="button" onClick={() => setAdding(true)}>＋ Kaart toevoegen</button>
      )}
    </article>
  )
}

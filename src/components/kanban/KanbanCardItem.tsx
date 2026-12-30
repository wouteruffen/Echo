import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import type { KanbanCard } from '../../types/kanban'
import { priorityLabels } from './labels'

const readDate = (value: string | null) =>
  value ? new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' }).format(new Date(value)) : null

export function KanbanCardFace({ card }: { card: KanbanCard }) {
  const due = readDate(card.due_at)
  return (
    <>
      <div className="kanban-card-content">
        <div className="kanban-card-title">{card.title}</div>
        <div className="kanban-card-priority-row">
          <span className={`kanban-priority kanban-priority--${card.priority}`}>{priorityLabels[card.priority]}</span>
        </div>
        {card.description && <div className="kanban-card-context">{card.description}</div>}
      </div>
      {due && (
        <footer>
          <span className="kanban-due-date">◷ {due}</span>
        </footer>
      )}
    </>
  )
}

interface KanbanCardItemProps {
  card: KanbanCard
  listId: string
  onOpen: (card: KanbanCard) => void
}

export default function KanbanCardItem({ card, listId, onOpen }: KanbanCardItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: 'card', listId },
  })

  return (
    <article
      ref={setNodeRef}
      className={`trello-card ${isDragging ? 'trello-card--dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      aria-label={`Kaart ${card.title}. Spatie om te verslepen.`}
      onClick={() => onOpen(card)}
      {...attributes}
      {...listeners}
    >
      <button
        className="trello-card-edit"
        type="button"
        aria-label={`Kaart ${card.title} bewerken`}
        title="Kaart bewerken"
        onClick={(event) => { event.stopPropagation(); onOpen(card) }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        ✎
      </button>
      <KanbanCardFace card={card} />
    </article>
  )
}

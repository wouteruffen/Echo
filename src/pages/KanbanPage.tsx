import KanbanBoard from '../components/KanbanBoard'
import AuthGate from '../components/AuthGate'

export default function KanbanPage() {
  return (
    <section className="kanban-page">
      <header className="kanban-header">
        <h1 className="kanban-title">Kanban Board</h1>
      </header>
      <AuthGate><KanbanBoard /></AuthGate>
    </section>
  )
}

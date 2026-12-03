import { useCallback, useEffect, useRef, useState } from 'react'
import { arrayMove } from '@dnd-kit/sortable'
import { isSupabaseConfigured } from '../lib/supabase'
import * as service from '../services/kanbanService'
import type { KanbanCard, KanbanList, KanbanPriority } from '../types/kanban'

export interface CardDetails {
  title: string
  description: string | null
  priority: KanbanPriority
  dueAt: string | null
}

const message = (reason: unknown, fallback: string) => reason instanceof Error ? reason.message : fallback

export function belongsTo(card: KanbanCard, list: KanbanList) {
  return card.list_id ? card.list_id === list.id : card.status === list.system_status
}

export function sortCards(cards: KanbanCard[]) {
  return [...cards].sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
}

function nextPosition(items: Array<{ position: number }>) {
  return items.reduce((max, item) => Math.max(max, item.position), -1) + 1
}

/**
 * Places a card in `list`, before `overId` (or at the end), and renumbers that list.
 * Within the same list it behaves like arrayMove so dragging down lands after the target.
 */
export function placeCard(cards: KanbanCard[], cardId: string, list: KanbanList, overId: string | null) {
  const moving = cards.find((card) => card.id === cardId)
  if (!moving) return { cards, index: -1 }

  const inList = sortCards(cards.filter((card) => belongsTo(card, list)))
  const oldIndex = inList.findIndex((card) => card.id === cardId)
  const overIndex = overId ? inList.findIndex((card) => card.id === overId) : -1
  let ordered: KanbanCard[]
  if (oldIndex >= 0) {
    ordered = arrayMove(inList, oldIndex, overIndex >= 0 ? overIndex : inList.length - 1)
  } else {
    const at = overIndex >= 0 ? overIndex : inList.length
    ordered = [...inList.slice(0, at), moving, ...inList.slice(at)]
  }

  const positions = new Map(ordered.map((card, position) => [card.id, position]))
  const index = positions.get(cardId) ?? -1
  const next = cards.map((card) => {
    if (card.id === cardId) return { ...card, list_id: list.id, status: list.system_status ?? 'inbox', position: index }
    const position = positions.get(card.id)
    return position === undefined || position === card.position ? card : { ...card, position }
  })
  return { cards: next, index }
}

function upsertById<T extends { id: string }>(items: T[], item: T) {
  return items.some((existing) => existing.id === item.id)
    ? items.map((existing) => existing.id === item.id ? item : existing)
    : [...items, item]
}

export function useKanbanBoard() {
  const [lists, setLists] = useState<KanbanList[]>([])
  const [cards, setCards] = useState<KanbanCard[]>([])
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)
  const dragSnapshot = useRef<KanbanCard[] | null>(null)

  const reload = useCallback(() => Promise.all([service.listLists(), service.listCards()])
    .then(([nextLists, nextCards]) => {
      setLists(nextLists)
      setCards(nextCards)
    })
    .catch((reason: unknown) => setError(message(reason, 'Het bord kon niet worden geladen.')))
    .finally(() => setLoading(false)), [])

  useEffect(() => {
    if (!isSupabaseConfigured) return
    reload()
    return service.subscribeToBoard((change) => {
      if (change.table === 'kanban_cards') {
        const { payload } = change
        if (payload.eventType === 'DELETE') {
          setCards((all) => all.filter((card) => card.id !== payload.old.id))
          return
        }
        const incoming = payload.new
        setCards((all) => {
          const current = all.find((card) => card.id === incoming.id)
          if (current && current.updated_at > incoming.updated_at) return all
          return upsertById(all, incoming)
        })
      } else {
        const { payload } = change
        if (payload.eventType === 'DELETE') setLists((all) => all.filter((list) => list.id !== payload.old.id))
        else setLists((all) => upsertById(all, payload.new).sort((a, b) => a.position - b.position))
      }
    })
  }, [reload])

  /**
   * Applies a change locally right away. If the server rejects it, the previous board is restored
   * and a Dutch message is shown; the technical reason goes to the console.
   */
  async function optimistic(apply: () => void, request: () => Promise<unknown>, failMessage: string, previousCards = cards) {
    const previousLists = lists
    apply()
    try {
      await request()
    } catch (reason) {
      console.error(reason)
      setLists(previousLists)
      setCards(previousCards)
      setError(failMessage)
    }
  }

  function cardsFor(list: KanbanList) {
    return sortCards(cards.filter((card) => belongsTo(card, list)))
  }

  function listOf(card: KanbanCard) {
    return lists.find((list) => belongsTo(card, list)) ?? null
  }

  function addList(title: string) {
    const list: KanbanList = { id: crypto.randomUUID(), title: title.trim(), system_status: null, position: nextPosition(lists), created_at: new Date().toISOString() }
    return optimistic(
      () => setLists((all) => [...all, list]),
      () => service.createList(list),
      'De lijst kon niet worden aangemaakt. Probeer het opnieuw.',
    )
  }

  function renameList(list: KanbanList, title: string) {
    return optimistic(
      () => setLists((all) => all.map((item) => item.id === list.id ? { ...item, title: title.trim() } : item)),
      () => service.renameList(list.id, title),
      'De lijst kon niet worden hernoemd. De oude naam is hersteld.',
    )
  }

  function removeList(list: KanbanList) {
    if (cardsFor(list).length) {
      setError('Verplaats of verwijder eerst de kaarten uit deze lijst.')
      return
    }
    return optimistic(
      () => setLists((all) => all.filter((item) => item.id !== list.id)),
      () => service.deleteList(list.id),
      'De lijst kon niet worden verwijderd. Ze staat weer op het bord.',
    )
  }

  function addCard(list: KanbanList, title: string) {
    const now = new Date().toISOString()
    const card: KanbanCard = {
      id: crypto.randomUUID(), title: title.trim(), description: null, status: list.system_status ?? 'inbox', priority: 'medium',
      due_at: null, position: nextPosition(cardsFor(list)), list_id: list.id, created_at: now, updated_at: now,
    }
    return optimistic(
      () => setCards((all) => [...all, card]),
      () => service.createCard(card, list),
      'De kaart kon niet worden aangemaakt. Probeer het opnieuw.',
    )
  }

  function saveCard(card: KanbanCard, details: CardDetails, target: KanbanList) {
    const moving = listOf(card)?.id !== target.id
    const orderedIds = [...cardsFor(target).map((item) => item.id), card.id]
    return optimistic(
      () => setCards((all) => {
        const edited = all.map((item) => item.id === card.id
          ? { ...item, title: details.title.trim(), description: details.description, priority: details.priority, due_at: details.dueAt }
          : item)
        return moving ? placeCard(edited, card.id, target, null).cards : edited
      }),
      async () => {
        await service.updateCardDetails(card.id, details)
        if (moving) await service.moveCard(card.id, target, orderedIds)
      },
      'De kaart kon niet worden opgeslagen. De vorige versie is hersteld.',
    )
  }

  function removeCard(card: KanbanCard) {
    return optimistic(
      () => setCards((all) => all.filter((item) => item.id !== card.id)),
      () => service.deleteCard(card.id),
      'De kaart kon niet worden verwijderd. Ze staat weer op het bord.',
    )
  }

  function beginDrag() {
    dragSnapshot.current = cards
  }

  function cancelDrag() {
    if (dragSnapshot.current) setCards(dragSnapshot.current)
    dragSnapshot.current = null
  }

  /** Live preview while dragging across lists; nothing is saved yet. */
  function previewMove(cardId: string, list: KanbanList, overId: string | null) {
    setCards((all) => placeCard(all, cardId, list, overId).cards)
  }

  function commitMove(cardId: string, list: KanbanList, overId: string | null) {
    const before = dragSnapshot.current ?? cards
    dragSnapshot.current = null
    const { cards: next, index } = placeCard(cards, cardId, list, overId)
    if (index < 0) return

    const original = before.find((card) => card.id === cardId)
    const originalIndex = sortCards(before.filter((card) => belongsTo(card, list))).findIndex((card) => card.id === cardId)
    if (original && belongsTo(original, list) && originalIndex === index) {
      setCards(before)
      return
    }
    const orderedIds = sortCards(next.filter((card) => belongsTo(card, list))).map((card) => card.id)
    return optimistic(
      () => setCards(next),
      () => service.moveCard(cardId, list, orderedIds),
      'De kaart kon niet worden verplaatst. De vorige volgorde is hersteld.',
      before,
    )
  }

  return {
    lists, cards, loading, error,
    clearError: () => setError(null),
    cardsFor, listOf,
    addList, renameList, removeList,
    addCard, saveCard, removeCard,
    beginDrag, cancelDrag, previewMove, commitMove,
  }
}

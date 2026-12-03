import { useEffect, useLayoutEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'

export interface ListMenuAction {
  label: string
  onSelect: () => void
}

interface ListMenuProps {
  id: string
  label: string
  anchorRef: RefObject<HTMLButtonElement | null>
  actions: ListMenuAction[]
  onClose: () => void
}

const GAP = 6
const EDGE = 8

/**
 * Rendered into document.body with position: fixed, so list/board overflow can never clip it.
 * Opens below the trigger, flips above it near the bottom edge and stays inside the viewport.
 */
export default function ListMenu({ id, label, anchorRef, actions, onClose }: ListMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    function place() {
      const anchor = anchorRef.current
      const menu = menuRef.current
      if (!anchor || !menu) return
      const trigger = anchor.getBoundingClientRect()
      const { offsetWidth: width, offsetHeight: height } = menu
      const left = Math.min(Math.max(EDGE, trigger.right - width), window.innerWidth - width - EDGE)
      const below = trigger.bottom + GAP
      const top = below + height > window.innerHeight - EDGE ? Math.max(EDGE, trigger.top - height - GAP) : below
      menu.style.left = `${left}px`
      menu.style.top = `${top}px`
    }

    place()
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [anchorRef])

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node
      if (menuRef.current?.contains(target) || anchorRef.current?.contains(target)) return
      onClose()
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      onClose()
      anchorRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [anchorRef, onClose])

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
    const current = items.indexOf(document.activeElement as HTMLButtonElement)
    const next = {
      ArrowDown: (current + 1) % items.length,
      ArrowUp: (current - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key]
    if (next === undefined) {
      if (event.key === 'Tab') onClose()
      return
    }
    event.preventDefault()
    items[next]?.focus()
  }

  return createPortal(
    <div ref={menuRef} id={id} className="trello-list-menu" role="menu" aria-label={label} onKeyDown={onMenuKeyDown}>
      {actions.map((action) => (
        <button
          key={action.label}
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => { onClose(); action.onSelect() }}
        >
          {action.label}
        </button>
      ))}
    </div>,
    document.body,
  )
}

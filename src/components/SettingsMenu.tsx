import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'
import './SettingsMenu.css'

/** One category in the settings menu. Add new categories by adding items. */
export interface SettingsMenuItem {
  id: string
  label: string
  hint: string
  icon: ReactNode
  active?: boolean
  onSelect: () => void
}

interface PanelProps {
  title: string
  closeLabel: string
  items: SettingsMenuItem[]
  onClose: () => void
  style?: CSSProperties
  panelRef?: Ref<HTMLDivElement>
}

/** Presentation of the menu, shared by the real menu and the sidebar preview. */
export function SettingsMenuPanel({ title, closeLabel, items, onClose, style, panelRef }: PanelProps) {
  return (
    <div ref={panelRef} className="settings-menu" role="menu" aria-label={title} style={style}>
      <div className="settings-menu-head">
        <span className="settings-menu-title">{title}</span>
        <button type="button" className="settings-menu-close" aria-label={closeLabel} onClick={onClose}>×</button>
      </div>
      <div className="settings-menu-items">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            className={`settings-menu-item${item.active ? ' settings-menu-item--active' : ''}`}
            aria-current={item.active ? 'page' : undefined}
            onClick={item.onSelect}
          >
            <span className="settings-menu-icon" aria-hidden="true">{item.icon}</span>
            <span className="settings-menu-text">
              <strong>{item.label}</strong>
              <small>{item.hint}</small>
            </span>
            <span className="settings-menu-chevron" aria-hidden="true">›</span>
          </button>
        ))}
      </div>
    </div>
  )
}

interface MenuProps extends Omit<PanelProps, 'style' | 'panelRef'> {
  anchor: HTMLElement
}

const MENU_WIDTH = 300

/** The settings menu opened from the sidebar gear (or the mobile settings button). */
export default function SettingsMenu({ anchor, onClose, ...panel }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' })

  // Open beside the gear; on narrow screens above it.
  useLayoutEffect(() => {
    function place() {
      const rect = anchor.getBoundingClientRect()
      const fitsRight = rect.right + 12 + MENU_WIDTH <= window.innerWidth - 8
      setStyle(fitsRight
        ? { left: rect.right + 12, bottom: Math.max(8, window.innerHeight - rect.bottom), width: MENU_WIDTH }
        : { left: Math.max(8, rect.left), bottom: window.innerHeight - rect.top + 10, width: Math.min(MENU_WIDTH, window.innerWidth - 16) })
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchor])

  useEffect(() => {
    const menu = ref.current
    const items = () => Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    items()[0]?.focus()

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); anchor.focus(); return }
      if (event.key === 'Tab') { onClose(); return }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
      event.preventDefault()
      const list = items()
      const index = list.indexOf(document.activeElement as HTMLElement)
      const next = event.key === 'Home' ? 0
        : event.key === 'End' ? list.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length
      list[next]?.focus()
    }
    function onPointer(event: PointerEvent) {
      const target = event.target as Node
      if (!menu?.contains(target) && !anchor.contains(target)) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [anchor, onClose])

  return createPortal(
    <SettingsMenuPanel {...panel} onClose={() => { onClose(); anchor.focus() }} style={{ position: 'fixed', ...style }} panelRef={ref} />,
    document.body,
  )
}

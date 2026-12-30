// Non-blocking readability checks for the Display Settings page.

import { contrast } from './color'
import type { ColorKey, ColorSettings } from './model'

export type CheckId =
  | 'textOnCard' | 'secondaryOnCard' | 'headingOnCard' | 'textOnDashboard' | 'headingOnApp'
  | 'textOnKanbanCard' | 'secondaryOnKanbanCard' | 'headingOnKanbanList' | 'secondaryOnKanbanList'
  | 'textOnSidebar' | 'secondaryOnSidebar' | 'iconOnCard' | 'iconOnSidebar' | 'accentOnCard'
  | 'buttonText' | 'buttonOnCard' | 'cardSeparation' | 'kanbanSeparation'

export interface ContrastIssue {
  id: CheckId
  ratio: number
  min: number
  /** Colour fields involved, so the warning can be shown next to each of them. */
  keys: ColorKey[]
}

interface Check { id: CheckId; fg: ColorKey; bg: ColorKey; min: number }

// 4.5:1 for text (WCAG AA), 3:1 for icons and other non-text elements.
const CHECKS: Check[] = [
  { id: 'textOnCard', fg: 'textPrimary', bg: 'cardBg', min: 4.5 },
  { id: 'secondaryOnCard', fg: 'textSecondary', bg: 'cardBg', min: 4.5 },
  { id: 'headingOnCard', fg: 'heading', bg: 'cardBg', min: 4.5 },
  { id: 'textOnDashboard', fg: 'textPrimary', bg: 'dashboardBg', min: 4.5 },
  { id: 'headingOnApp', fg: 'heading', bg: 'appBg', min: 4.5 },
  { id: 'textOnKanbanCard', fg: 'heading', bg: 'kanbanCardBg', min: 4.5 },
  { id: 'secondaryOnKanbanCard', fg: 'textSecondary', bg: 'kanbanCardBg', min: 4.5 },
  { id: 'headingOnKanbanList', fg: 'heading', bg: 'kanbanListBg', min: 4.5 },
  { id: 'secondaryOnKanbanList', fg: 'textSecondary', bg: 'kanbanListBg', min: 4.5 },
  { id: 'textOnSidebar', fg: 'textPrimary', bg: 'sidebarBg', min: 4.5 },
  { id: 'secondaryOnSidebar', fg: 'textSecondary', bg: 'sidebarBg', min: 4.5 },
  { id: 'iconOnCard', fg: 'icon', bg: 'cardBg', min: 3 },
  { id: 'iconOnSidebar', fg: 'icon', bg: 'sidebarBg', min: 3 },
  { id: 'accentOnCard', fg: 'accent', bg: 'cardBg', min: 3 },
  { id: 'buttonText', fg: 'buttonText', bg: 'buttonBg', min: 4.5 },
  { id: 'buttonOnCard', fg: 'buttonBg', bg: 'cardBg', min: 3 },
]

/** Surfaces are distinguishable if either the fill or the border stands out from what is behind. */
function separation(surface: string, border: string, behind: string, borderWidth: number): number {
  const edge = borderWidth > 0 ? Math.max(contrast(border, behind), contrast(border, surface)) : 1
  return Math.max(contrast(surface, behind) * 1.6, edge)
}

export function checkContrast(colors: ColorSettings, borderWidth: number): ContrastIssue[] {
  const issues: ContrastIssue[] = []
  for (const check of CHECKS) {
    const ratio = contrast(colors[check.fg], colors[check.bg])
    if (ratio < check.min) issues.push({ id: check.id, ratio, min: check.min, keys: [check.fg, check.bg] })
  }
  const card = separation(colors.cardBg, colors.border, colors.dashboardBg, borderWidth)
  if (card < 1.35) issues.push({ id: 'cardSeparation', ratio: card, min: 1.35, keys: ['cardBg', 'dashboardBg', 'border'] })
  const kanban = separation(colors.kanbanCardBg, colors.border, colors.kanbanListBg, borderWidth)
  if (kanban < 1.35) issues.push({ id: 'kanbanSeparation', ratio: kanban, min: 1.35, keys: ['kanbanCardBg', 'kanbanListBg', 'border'] })
  return issues
}

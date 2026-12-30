// Turns appearance settings into CSS custom properties.
// The real app and the Display Settings previews both use buildThemeVars(), so a preview always
// shows exactly what the app will look like.

import { alpha, ensureContrast, isDark, mix, readableOn } from './color'
import type { AppearanceSettings, PhotoSettings, ThemeAppearance, ThemeMode } from './model'

const px = (n: number) => `${Math.round(n * 100) / 100}px`

function shadows(k: number, dark: boolean) {
  if (k <= 0) return { raised: 'none', list: 'none', card: 'none', cardHover: 'none', small: 'none' }
  const ink = dark ? '#000000' : '#0f172a'
  const a = (n: number) => alpha(ink, n * k)
  return dark
    ? {
        raised: `0 1px 2px ${a(0.45)}, 0 10px 28px ${a(0.35)}`,
        list: `0 1px 2px ${a(0.35)}, 0 4px 14px ${a(0.22)}`,
        card: `0 1px 2px ${a(0.4)}, 0 3px 8px ${a(0.25)}`,
        cardHover: `0 8px 22px ${a(0.4)}`,
        small: `0 1px 2px ${a(0.3)}`,
      }
    : {
        raised: `0 1px 2px ${a(0.08)}, 0 4px 14px ${a(0.07)}, 0 12px 32px ${a(0.06)}`,
        list: `0 1px 2px ${a(0.06)}, 0 2px 8px ${a(0.05)}`,
        card: `0 1px 2px ${a(0.1)}, 0 2px 6px ${a(0.07)}`,
        cardHover: `0 8px 20px ${a(0.14)}`,
        small: `0 1px 2px ${a(0.08)}`,
      }
}

/** Every CSS variable for one theme. Colours are solid HEX; derived tones never drop below AA. */
export function buildThemeVars(theme: ThemeAppearance): Record<string, string> {
  const c = theme.colors
  const m = theme.metrics
  const dark = isDark(c.cardBg)

  const inset = mix(c.cardBg, c.textPrimary, dark ? 0.06 : 0.035)
  const hover = mix(c.cardBg, c.textPrimary, dark ? 0.1 : 0.07)
  const borderBright = mix(c.border, c.textPrimary, 0.22)
  // Quieter text for the smallest labels, but never below 4.5:1 on cards.
  const tertiary = ensureContrast(mix(c.textSecondary, c.cardBg, 0.18), c.cardBg, 4.5, c.textSecondary)
  // Accent used as text or icon colour must stay readable on cards and on the accent tint.
  const accentSoft = mix(c.cardBg, c.accent, 0.16)
  const accentText = ensureContrast(ensureContrast(c.accent, c.cardBg, 4.5, c.textPrimary), accentSoft, 4.5, c.textPrimary)
  const divider = mix(c.cardBg, c.border, m.dividerStrength / 100)
  const cardDivider = mix(c.kanbanCardBg, c.border, m.dividerStrength / 100)
  const sh = shadows(m.shadow / 100, dark)

  const fs = m.fontScale / 100
  const is = m.iconScale / 100

  return {
    // Surfaces
    '--bg': c.appBg,
    '--ap-app-bg': c.appBg,
    '--ap-dashboard-bg': c.dashboardBg,
    '--ap-sidebar-bg': c.sidebarBg,
    '--surface-raised': c.cardBg,
    '--surface-solid': c.cardBg,
    '--surface-inset': inset,
    '--surface-hover': hover,
    '--bg-card': c.cardBg,
    '--bg-card-hover': hover,
    '--kb-board': mix(c.appBg, c.kanbanListBg, 0.35),
    '--kb-list': c.kanbanListBg,
    '--kb-card': c.kanbanCardBg,
    '--kb-list-border': c.border,
    '--kb-card-border': c.border,
    '--icon-well': mix(c.cardBg, c.accent, m.iconWell / 100),
    '--ap-icon-well': mix(c.cardBg, c.accent, m.iconWell / 100),
    // Text
    '--text': c.textPrimary,
    '--text-primary': c.textPrimary,
    '--text-dim': c.textSecondary,
    '--text-secondary': c.textSecondary,
    '--text-muted': tertiary,
    '--text-tertiary': tertiary,
    '--kb-text-secondary': c.textSecondary,
    '--kb-text-tertiary': tertiary,
    '--ap-heading': c.heading,
    '--icon-color': c.icon,
    // Accent & buttons
    '--accent': c.accent,
    '--accent-strong': accentText,
    '--accent-dim': accentText,
    '--accent-glow': alpha(c.accent, 0.15),
    '--accent-soft': accentSoft,
    '--accent-border': mix(c.cardBg, c.accent, 0.55),
    '--on-accent': readableOn(c.accent),
    '--ap-btn-bg': c.buttonBg,
    '--ap-btn-text': c.buttonText,
    '--ap-btn-hover': mix(c.buttonBg, c.buttonText, 0.12),
    // Lines
    '--border': c.border,
    '--border-strong': c.border,
    '--border-bright': borderBright,
    '--border-stronger': borderBright,
    '--ap-divider': divider,
    '--ap-card-divider': cardDivider,
    // Shadows
    '--shadow-raised': sh.raised,
    '--kb-list-shadow': sh.list,
    '--kb-card-shadow': sh.card,
    '--kb-card-shadow-hover': sh.cardHover,
    '--ap-shadow-small': sh.small,
    // Typography
    '--ap-fs-scale': String(fs),
    '--ap-fs-heading': px(m.headingSize * fs),
    '--ap-fs-title': px(m.cardTitleSize * fs),
    '--ap-fs-body': px(m.bodySize * fs),
    '--ap-fs-context': px(m.contextSize * fs),
    '--ap-fs-secondary': px(m.secondarySize * fs),
    '--ap-fw-text': String(m.textWeight),
    '--ap-fw-heading': String(m.headingWeight),
    '--ap-lh': String(m.lineHeight),
    // Icons
    '--ap-icon-scale': String(is),
    '--ap-icon-weather': px(m.weatherIconSize * is),
    '--ap-icon-sidebar': px(m.sidebarIconSize * is),
    '--ap-icon-stroke': String(m.iconStroke),
    '--ap-glyph-stroke': px(Math.max(0, m.iconStroke - 1.5) * 0.35),
    // Cards & spacing
    '--ap-border-w': px(m.borderWidth),
    '--radius': px(m.radius),
    '--radius-sm': px(Math.round(m.radius * 0.62)),
    '--ap-radius-list': px(Math.round(m.radius * 0.75)),
    '--ap-radius-card': px(Math.round(m.radius * 0.6)),
    '--ap-pad': px(m.cardPadding),
    '--ap-pad-kanban': px(Math.round(m.cardPadding * 0.6)),
    '--ap-gap-cards': px(m.cardGap),
    '--ap-gap-widgets': px(m.widgetGap),
    '--ap-gap-lists': px(m.listGap),
  }
}

function block(selector: string, vars: Record<string, string>, scheme: 'light' | 'dark'): string {
  const body = Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join('\n')
  return `${selector} {\n  color-scheme: ${scheme};\n${body}\n}`
}

/** Tokens for the background photo; used by the [data-photo] rules in appearance.css. */
function photoBlock(photo: PhotoSettings, url: string | null): string {
  if (!url) return ''
  return `\n\n:root[data-photo] {\n  --ap-photo: url("${url}");\n  --ap-photo-tint: ${photo.tint / 100};\n  --ap-photo-blur: ${px(photo.blur)};\n}`
}

/** Stylesheet for the real app: one block per theme, keyed on <html data-theme> (dark is the default). */
export function buildAppStylesheet(settings: AppearanceSettings, photoUrl: string | null): string {
  const selector: Record<ThemeMode, string> = {
    dark: ':root[data-appearance]:not([data-theme="light"])',
    light: ':root[data-appearance][data-theme="light"]',
  }
  return (['dark', 'light'] as ThemeMode[]).map((mode) =>
    block(selector[mode], buildThemeVars(settings[mode]), isDark(settings[mode].colors.appBg) ? 'dark' : 'light'),
  ).join('\n\n') + photoBlock(settings.photo, photoUrl)
}

/** Stylesheet for a single-theme preview document. */
export function buildPreviewStylesheet(theme: ThemeAppearance, photo: PhotoSettings, photoUrl: string | null): string {
  return block(':root[data-appearance]', buildThemeVars(theme), isDark(theme.colors.appBg) ? 'dark' : 'light') + photoBlock(photo, photoUrl)
}

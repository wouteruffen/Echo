// Appearance settings: the data model, presets and validation.
// Colours are stored per theme (light/dark). Sizes and spacing ("metrics") are also stored per
// theme, but are kept identical while `linkMetrics` is on.

import { normalizeHex } from './color'

export type ThemeMode = 'light' | 'dark'

export const COLOR_KEYS = [
  'appBg', 'dashboardBg', 'cardBg', 'kanbanListBg', 'kanbanCardBg', 'sidebarBg',
  'textPrimary', 'textSecondary', 'heading', 'icon', 'accent', 'border', 'buttonBg', 'buttonText',
] as const
export type ColorKey = typeof COLOR_KEYS[number]
export type ColorSettings = Record<ColorKey, string>

export interface MetricSettings {
  fontScale: number        // % applied to every text size below
  headingSize: number      // px: widget headings, list titles
  cardTitleSize: number    // px: Kanban card titles, event titles, light names
  bodySize: number         // px: normal text
  contextSize: number      // px: card descriptions / context
  secondarySize: number    // px: dates, labels, metadata
  textWeight: number       // 300–600
  headingWeight: number    // 500–800
  lineHeight: number       // unitless
  iconScale: number        // % applied to the icon sizes below
  weatherIconSize: number  // px: weather icons in the week view
  sidebarIconSize: number  // px
  iconStroke: number       // SVG stroke width (also thickens glyph icons)
  iconWell: number         // % strength of the circle behind weather icons
  borderWidth: number      // px
  radius: number           // px
  shadow: number           // % shadow intensity
  cardPadding: number      // px: widget padding (Kanban cards use ~60%)
  cardGap: number          // px: between Kanban cards and weather days
  widgetGap: number        // px: between Dashboard widgets
  dividerStrength: number  // % visibility of dividers inside cards
  listGap: number          // px: between Kanban lists
}
export type MetricKey = keyof MetricSettings

export const PRESET_IDS = ['echo', 'contrast', 'soft', 'deep'] as const
export type PresetId = typeof PRESET_IDS[number]
export type PresetChoice = PresetId | 'custom'

export interface ThemeAppearance {
  preset: PresetChoice
  colors: ColorSettings
  metrics: MetricSettings
}

/** Photo behind the whole app, shared by both themes. The image itself lives in photoStore.ts. */
export interface PhotoSettings {
  id: string | null
  tint: number  // % of the theme's own background colour laid over the photo
  blur: number  // px
}

export interface AppearanceSettings {
  version: 1
  linkMetrics: boolean
  photo: PhotoSettings
  light: ThemeAppearance
  dark: ThemeAppearance
}

// ── Metric ranges (also drive the sliders) ──────────────────────────────

export interface MetricRange { min: number; max: number; step: number; unit: 'px' | '%' | '' }

export const METRIC_RANGES: Record<MetricKey, MetricRange> = {
  fontScale: { min: 85, max: 150, step: 5, unit: '%' },
  headingSize: { min: 10, max: 22, step: 0.5, unit: 'px' },
  cardTitleSize: { min: 11, max: 22, step: 0.5, unit: 'px' },
  bodySize: { min: 11, max: 20, step: 0.5, unit: 'px' },
  contextSize: { min: 11, max: 20, step: 0.5, unit: 'px' },
  secondarySize: { min: 10, max: 18, step: 0.5, unit: 'px' },
  textWeight: { min: 300, max: 600, step: 100, unit: '' },
  headingWeight: { min: 500, max: 800, step: 100, unit: '' },
  lineHeight: { min: 1.2, max: 1.9, step: 0.05, unit: '' },
  iconScale: { min: 80, max: 160, step: 5, unit: '%' },
  weatherIconSize: { min: 32, max: 80, step: 2, unit: 'px' },
  sidebarIconSize: { min: 12, max: 28, step: 1, unit: 'px' },
  iconStroke: { min: 1, max: 3.5, step: 0.25, unit: '' },
  iconWell: { min: 0, max: 40, step: 2, unit: '%' },
  borderWidth: { min: 0, max: 4, step: 0.5, unit: 'px' },
  radius: { min: 0, max: 28, step: 1, unit: 'px' },
  shadow: { min: 0, max: 200, step: 10, unit: '%' },
  cardPadding: { min: 10, max: 36, step: 1, unit: 'px' },
  cardGap: { min: 4, max: 28, step: 1, unit: 'px' },
  widgetGap: { min: 8, max: 48, step: 2, unit: 'px' },
  dividerStrength: { min: 0, max: 100, step: 5, unit: '%' },
  listGap: { min: 6, max: 40, step: 1, unit: 'px' },
}

export const PHOTO_RANGES: Record<'tint' | 'blur', MetricRange> = {
  tint: { min: 0, max: 90, step: 5, unit: '%' },
  blur: { min: 0, max: 30, step: 1, unit: 'px' },
}

const DEFAULT_PHOTO: PhotoSettings = { id: null, tint: 35, blur: 0 }

// ── Presets ─────────────────────────────────────────────────────────────

const ECHO_METRICS: MetricSettings = {
  fontScale: 100,
  headingSize: 12,
  cardTitleSize: 14,
  bodySize: 14,
  contextSize: 14,
  secondarySize: 12,
  textWeight: 400,
  headingWeight: 600,
  lineHeight: 1.5,
  iconScale: 100,
  weatherIconSize: 52,
  sidebarIconSize: 16,
  iconStroke: 2,
  iconWell: 12,
  borderWidth: 1,
  radius: 16,
  shadow: 100,
  cardPadding: 22,
  cardGap: 10,
  widgetGap: 16,
  dividerStrength: 60,
  listGap: 16,
}

const CONTRAST_METRICS: MetricSettings = {
  ...ECHO_METRICS,
  headingSize: 13.5,
  cardTitleSize: 15,
  bodySize: 15,
  contextSize: 15,
  secondarySize: 13.5,
  textWeight: 500,
  headingWeight: 700,
  lineHeight: 1.55,
  iconScale: 115,
  sidebarIconSize: 19,
  iconStroke: 2.5,
  iconWell: 22,
  borderWidth: 2,
  radius: 12,
  shadow: 60,
  dividerStrength: 100,
}

const SOFT_METRICS: MetricSettings = { ...ECHO_METRICS, radius: 18, shadow: 70, dividerStrength: 45, lineHeight: 1.55 }
const DEEP_METRICS: MetricSettings = { ...ECHO_METRICS, shadow: 140, dividerStrength: 55 }

interface PresetDef { colors: Record<ThemeMode, ColorSettings>; metrics: MetricSettings }

export const PRESETS: Record<PresetId, PresetDef> = {
  echo: {
    metrics: ECHO_METRICS,
    colors: {
      dark: {
        appBg: '#070a0f', dashboardBg: '#070a0f', cardBg: '#181c22', kanbanListBg: '#0f141c', kanbanCardBg: '#252a31',
        sidebarBg: '#0c0f14', textPrimary: '#eef1f6', textSecondary: '#bcc4d1', heading: '#eef1f6', icon: '#c9d3e2',
        accent: '#4f9cf9', border: '#2f343d', buttonBg: '#4f9cf9', buttonText: '#06101f',
      },
      light: {
        appBg: '#dde2ea', dashboardBg: '#dde2ea', cardBg: '#ffffff', kanbanListBg: '#d5dce6', kanbanCardBg: '#ffffff',
        sidebarBg: '#f6f7fa', textPrimary: '#0f1420', textSecondary: '#384152', heading: '#0f1420', icon: '#334155',
        accent: '#2563eb', border: '#c3ccd9', buttonBg: '#2563eb', buttonText: '#ffffff',
      },
    },
  },
  contrast: {
    metrics: CONTRAST_METRICS,
    colors: {
      dark: {
        appBg: '#000000', dashboardBg: '#000000', cardBg: '#14171c', kanbanListBg: '#0b0d10', kanbanCardBg: '#1d2128',
        sidebarBg: '#0b0d10', textPrimary: '#ffffff', textSecondary: '#e3e7ee', heading: '#ffffff', icon: '#ffffff',
        accent: '#5cb0ff', border: '#8a94a6', buttonBg: '#5cb0ff', buttonText: '#000000',
      },
      light: {
        appBg: '#dfe4ec', dashboardBg: '#dfe4ec', cardBg: '#ffffff', kanbanListBg: '#cfd6e1', kanbanCardBg: '#ffffff',
        sidebarBg: '#ffffff', textPrimary: '#000000', textSecondary: '#1f2937', heading: '#000000', icon: '#0b1220',
        accent: '#0b46c2', border: '#4a5568', buttonBg: '#0b46c2', buttonText: '#ffffff',
      },
    },
  },
  soft: {
    metrics: SOFT_METRICS,
    colors: {
      dark: {
        appBg: '#1a1916', dashboardBg: '#1a1916', cardBg: '#26241f', kanbanListBg: '#201e1a', kanbanCardBg: '#2f2d28',
        sidebarBg: '#1e1d19', textPrimary: '#efebe3', textSecondary: '#cbc4b7', heading: '#f6f2ea', icon: '#d9d2c5',
        accent: '#7fb1e6', border: '#403c35', buttonBg: '#7fb1e6', buttonText: '#14120f',
      },
      light: {
        appBg: '#f4f1ea', dashboardBg: '#f4f1ea', cardBg: '#fffdf8', kanbanListBg: '#e9e4d8', kanbanCardBg: '#fffdf8',
        sidebarBg: '#efebe2', textPrimary: '#2a2722', textSecondary: '#554f46', heading: '#1f1c18', icon: '#4d473e',
        accent: '#2f6fb0', border: '#d3cbbb', buttonBg: '#2f6fb0', buttonText: '#ffffff',
      },
    },
  },
  deep: {
    metrics: DEEP_METRICS,
    colors: {
      dark: {
        appBg: '#020408', dashboardBg: '#020408', cardBg: '#0d1119', kanbanListBg: '#080b11', kanbanCardBg: '#151b26',
        sidebarBg: '#05070c', textPrimary: '#e6ebf3', textSecondary: '#aeb8c8', heading: '#f3f6fb', icon: '#bcc7d8',
        accent: '#4f9cf9', border: '#252d3a', buttonBg: '#4f9cf9', buttonText: '#020712',
      },
      light: {
        appBg: '#cfd6e1', dashboardBg: '#cfd6e1', cardBg: '#f8fafc', kanbanListBg: '#c2cbd8', kanbanCardBg: '#ffffff',
        sidebarBg: '#e7ebf1', textPrimary: '#0b1020', textSecondary: '#2f3a4c', heading: '#0b1020', icon: '#26334a',
        accent: '#1d4ed8', border: '#a9b4c4', buttonBg: '#1d4ed8', buttonText: '#ffffff',
      },
    },
  },
}

/** Legacy background presets (Settings → Display settings, stored as `echo-background`). */
const LEGACY_BACKGROUNDS: Record<string, Record<ThemeMode, Partial<ColorSettings>>> = {
  midnight: {
    dark: { appBg: '#0b1430', dashboardBg: '#0b1430', cardBg: '#1c2541', kanbanListBg: '#111c3b', kanbanCardBg: '#26304e', sidebarBg: '#101934', border: '#333c57' },
    light: { appBg: '#e3e9f7', dashboardBg: '#e3e9f7' },
  },
  soft: {
    dark: { appBg: '#1a1916', dashboardBg: '#1a1916', cardBg: '#292929', kanbanListBg: '#22201c', kanbanCardBg: '#353430', sidebarBg: '#1f1e1b', border: '#3f4042' },
    light: { appBg: '#f4f1ea', dashboardBg: '#f4f1ea' },
  },
  forest: {
    dark: { appBg: '#0b1a13', dashboardBg: '#0b1a13', cardBg: '#1c2a26', kanbanListBg: '#112219', kanbanCardBg: '#25362d', sidebarBg: '#101f18', border: '#334140' },
    light: { appBg: '#e4efe8', dashboardBg: '#e4efe8' },
  },
}

export function presetTheme(id: PresetId, mode: ThemeMode): ThemeAppearance {
  return { preset: id, colors: { ...PRESETS[id].colors[mode] }, metrics: { ...PRESETS[id].metrics } }
}

/**
 * ECHO Default. If the user picked one of the old background presets, its colours are kept so
 * nothing changes visually when the appearance system takes over.
 */
export function defaultSettings(legacyBackground?: string | null): AppearanceSettings {
  const legacy = legacyBackground ? LEGACY_BACKGROUNDS[legacyBackground] : undefined
  const theme = (mode: ThemeMode): ThemeAppearance => {
    const base = presetTheme('echo', mode)
    if (!legacy) return base
    return { ...base, preset: 'custom', colors: { ...base.colors, ...legacy[mode] } }
  }
  return { version: 1, linkMetrics: true, photo: { ...DEFAULT_PHOTO }, light: theme('light'), dark: theme('dark') }
}

// ── Validation (anything read from storage passes through here) ─────────

const clamp = (n: number, r: MetricRange) => Math.min(r.max, Math.max(r.min, n))

function sanitizeTheme(raw: unknown, fallback: ThemeAppearance): ThemeAppearance {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof ThemeAppearance, unknown>>
  const rawColors = (src.colors && typeof src.colors === 'object' ? src.colors : {}) as Record<string, unknown>
  const rawMetrics = (src.metrics && typeof src.metrics === 'object' ? src.metrics : {}) as Record<string, unknown>

  const colors = { ...fallback.colors }
  for (const key of COLOR_KEYS) {
    const value = rawColors[key]
    const hex = typeof value === 'string' ? normalizeHex(value) : null
    if (hex) colors[key] = hex
  }

  const metrics = { ...fallback.metrics }
  for (const key of Object.keys(METRIC_RANGES) as MetricKey[]) {
    const value = rawMetrics[key]
    if (typeof value === 'number' && Number.isFinite(value)) metrics[key] = clamp(value, METRIC_RANGES[key])
  }

  const preset = typeof src.preset === 'string' && (src.preset === 'custom' || (PRESET_IDS as readonly string[]).includes(src.preset))
    ? src.preset as PresetChoice
    : fallback.preset
  return { preset, colors, metrics }
}

function sanitizePhoto(raw: unknown, fallback: PhotoSettings): PhotoSettings {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const number = (key: 'tint' | 'blur') => {
    const value = src[key]
    return typeof value === 'number' && Number.isFinite(value) ? clamp(value, PHOTO_RANGES[key]) : fallback[key]
  }
  return { id: typeof src.id === 'string' && src.id ? src.id : null, tint: number('tint'), blur: number('blur') }
}

export function sanitizeSettings(raw: unknown, fallback: AppearanceSettings = defaultSettings()): AppearanceSettings {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  return {
    version: 1,
    linkMetrics: typeof src.linkMetrics === 'boolean' ? src.linkMetrics : fallback.linkMetrics,
    photo: sanitizePhoto(src.photo, fallback.photo),
    light: sanitizeTheme(src.light, fallback.light),
    dark: sanitizeTheme(src.dark, fallback.dark),
  }
}

export function settingsEqual(a: AppearanceSettings, b: AppearanceSettings): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

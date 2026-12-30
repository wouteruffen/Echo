// Where appearance settings are kept.
//
// Like the other display preferences in ECHO (theme `echo-theme`, language `echo-lang`,
// background `echo-background`), appearance settings are stored on this device in localStorage.
// Per-account sync through Supabase would need a new column on `profiles` (a database
// migration), which has not been added. To add it later, implement the same two functions
// against Supabase and keep this local copy as the offline cache.

import { defaultSettings, sanitizeSettings, type AppearanceSettings } from './model'

export const APPEARANCE_STORAGE_KEY = 'echo-appearance'
/** Read-only: the old background preset is only used to seed the first appearance settings. */
const LEGACY_BACKGROUND_KEY = 'echo-background'

function legacyBackground(): string | null {
  try { return localStorage.getItem(LEGACY_BACKGROUND_KEY) } catch { return null }
}

export function loadAppearance(): AppearanceSettings {
  const fallback = defaultSettings(legacyBackground())
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY)
    if (raw) return sanitizeSettings(JSON.parse(raw), fallback)
  } catch { /* unreadable or unavailable: use defaults */ }
  return fallback
}

/** Throws if the browser refuses to store the settings (e.g. storage disabled or full). */
export function saveAppearance(settings: AppearanceSettings): void {
  localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(settings))
}

/** Pure ECHO Default for both themes (used by "Restore all defaults"). */
export function factoryAppearance(): AppearanceSettings {
  return defaultSettings()
}

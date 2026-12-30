import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import type { AppearanceSettings } from './model'
import { buildAppStylesheet } from './tokens'
import { persistPhoto, prunePhotos, usePhotoUrl } from './photoStore'
import { APPEARANCE_STORAGE_KEY, loadAppearance, saveAppearance } from './storage'

const STYLE_ATTR = 'data-echo-appearance'

function styleElement(): HTMLStyleElement {
  let el = document.head.querySelector<HTMLStyleElement>(`style[${STYLE_ATTR}]`)
  if (!el) {
    el = document.createElement('style')
    el.setAttribute(STYLE_ATTR, '')
    document.head.appendChild(el)
  }
  return el
}

/**
 * The saved appearance, applied to the whole app. Draft changes on the Display Settings page
 * only reach the previews; the app changes when save() is called.
 */
export function useAppearance() {
  const [settings, setSettings] = useState<AppearanceSettings>(loadAppearance)
  const { url: photoUrl } = usePhotoUrl(settings.photo.id)

  // Before paint, so there is no flash of the old colours.
  useLayoutEffect(() => {
    styleElement().textContent = buildAppStylesheet(settings, photoUrl)
    document.documentElement.setAttribute('data-appearance', '')
    document.documentElement.toggleAttribute('data-photo', photoUrl !== null)
  }, [settings, photoUrl])

  // Keep other open ECHO tabs in step.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => { if (event.key === APPEARANCE_STORAGE_KEY) setSettings(loadAppearance()) }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const save = useCallback(async (next: AppearanceSettings) => {
    // Photo first, so the settings never point to an image that was not stored.
    // Both throw if storage is unavailable or full; the caller reports it.
    if (next.photo.id) await persistPhoto(next.photo.id)
    saveAppearance(next)
    setSettings(next)
    void prunePhotos(next.photo.id).catch(() => { /* leftovers are removed on the next save */ })
  }, [])

  return { settings, save }
}

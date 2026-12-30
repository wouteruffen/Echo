import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { AppearanceSettings, ThemeMode } from '../../appearance/model'
import type { Lang } from '../../i18n/translations'
import { displaySettingsStrings, type PreviewId } from '../../i18n/displaySettings'
import PreviewFrame from './PreviewFrame'
import { PreviewScene } from './PreviewScenes'
import { SCENE_SIZE } from './sceneSizes'

const PREVIEWS: PreviewId[] = ['dashboard', 'kanban', 'card', 'sidebar']
const MODES: ThemeMode[] = ['light', 'dark']
const LABEL_H = 34
const GAP = 14

interface Props {
  lang: Lang
  draft: AppearanceSettings
  photoUrl: string | null
  editing: ThemeMode
  preview: PreviewId
  onPreviewChange: (id: PreviewId) => void
}

export default function PreviewPanel({ lang, draft, photoUrl, editing, preview, onPreviewChange }: Props) {
  const s = displaySettingsStrings[lang]
  const stageRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })

  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Stack the two previews or put them side by side, whichever shows them larger.
  const { width, height } = SCENE_SIZE[preview]
  const stacked = Math.min(box.w / width, (box.h - 2 * LABEL_H - GAP) / (2 * height))
  const sideBySide = Math.min((box.w - GAP) / (2 * width), (box.h - LABEL_H) / height)
  const layout = stacked >= sideBySide ? 'stacked' : 'side'
  const scale = Math.max(0.15, Math.min(1, layout === 'stacked' ? stacked : sideBySide)) || 0.15

  // Scenes only re-render when the preview type or language changes; colours and sizes
  // reach the frames through their token stylesheet.
  const scenes = useMemo(() => ({
    light: <PreviewScene id={preview} lang={lang} mode="light" />,
    dark: <PreviewScene id={preview} lang={lang} mode="dark" />,
  }), [preview, lang])

  return (
    <div className="dp-preview-panel">
      <div className="dp-preview-head">
        <h2 className="dp-preview-title">{s.preview.title}</h2>
        <div className="dp-preview-tabs" role="radiogroup" aria-label={s.preview.selectorLabel}>
          {PREVIEWS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={preview === id}
              className={`dp-tab${preview === id ? ' dp-tab--active' : ''}`}
              onClick={() => onPreviewChange(id)}
            >
              {s.preview.options[id]}
            </button>
          ))}
        </div>
      </div>
      <p className="dp-preview-note">{s.preview.sampleNote}</p>
      <div ref={stageRef} className={`dp-stage dp-stage--${layout}`}>
        {box.w > 0 && MODES.map((mode) => {
          const themeName = mode === 'light' ? s.page.light : s.page.dark
          return (
            <figure key={mode} className={`dp-preview${editing === mode ? ' dp-preview--editing' : ''}`}>
              <figcaption className="dp-preview-label">
                <span className="dp-preview-mode">{themeName}</span>
                {editing === mode && <span className="dp-badge">{s.preview.editing}</span>}
              </figcaption>
              <PreviewFrame
                mode={mode}
                theme={draft[mode]}
                photo={draft.photo}
                photoUrl={photoUrl}
                width={width}
                height={height}
                scale={scale}
                title={s.preview.frameTitle(s.preview.options[preview], themeName)}
              >
                {scenes[mode]}
              </PreviewFrame>
            </figure>
          )
        })}
      </div>
    </div>
  )
}

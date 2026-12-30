import { useEffect, useMemo, useState } from 'react'
import {
  COLOR_KEYS, METRIC_RANGES, PRESETS, PRESET_IDS, presetTheme, settingsEqual,
  type AppearanceSettings, type ColorKey, type MetricKey, type PhotoSettings, type PresetId, type ThemeAppearance, type ThemeMode,
} from '../appearance/model'
import { checkContrast, type ContrastIssue } from '../appearance/contrast'
import { usePhotoUrl } from '../appearance/photoStore'
import { factoryAppearance } from '../appearance/storage'
import type { Lang } from '../i18n/translations'
import { displaySettingsStrings, type PreviewId, type SectionId } from '../i18n/displaySettings'
import { ColorField, RangeField, Section, SelectField, SwitchField, WarningIcon, type FieldWarning } from '../components/appearance/Controls'
import PhotoField from '../components/appearance/PhotoField'
import PreviewPanel from '../components/appearance/PreviewPanel'
import './DisplaySettingsPage.css'

const TYPOGRAPHY: MetricKey[] = ['fontScale', 'headingSize', 'cardTitleSize', 'bodySize', 'contextSize', 'secondarySize', 'textWeight', 'headingWeight', 'lineHeight']
const ICONS: MetricKey[] = ['iconScale', 'weatherIconSize', 'sidebarIconSize', 'iconStroke', 'iconWell']
const CARDS: MetricKey[] = ['borderWidth', 'radius', 'shadow', 'cardPadding', 'cardGap', 'widgetGap', 'dividerStrength', 'listGap']
const SECTIONS: SectionId[] = ['photo', 'colors', 'typography', 'icons', 'cards']
const OTHER: Record<ThemeMode, ThemeMode> = { light: 'dark', dark: 'light' }

interface Props {
  lang: Lang
  /** The saved appearance, as currently applied to ECHO. */
  saved: AppearanceSettings
  onSave: (next: AppearanceSettings) => Promise<void>
  /** Theme currently active in the app; edited first. */
  appTheme: ThemeMode
}

export default function DisplaySettingsPage({ lang, saved, onSave, appTheme }: Props) {
  const s = displaySettingsStrings[lang]
  const [draft, setDraft] = useState(saved)
  const [base, setBase] = useState(saved)
  const [editing, setEditing] = useState<ThemeMode>(appTheme)
  const [preview, setPreview] = useState<PreviewId>('dashboard')
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle')
  const [saving, setSaving] = useState(false)
  const photo = usePhotoUrl(draft.photo.id)

  const dirty = !settingsEqual(draft, saved)

  // Saved elsewhere (another tab): take it over unless there are unsaved edits here.
  if (saved !== base) {
    setBase(saved)
    if (!dirty || settingsEqual(draft, base)) setDraft(saved)
  }

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const theme = draft[editing]
  const themeName = (mode: ThemeMode) => (mode === 'light' ? s.page.light : s.page.dark)

  const issues = useMemo(() => ({
    light: checkContrast(draft.light.colors, draft.light.metrics.borderWidth),
    dark: checkContrast(draft.dark.colors, draft.dark.metrics.borderWidth),
  }), [draft])

  // ── Updates (draft only) ──────────────────────────────────────────────

  function change(next: AppearanceSettings) { setDraft(next); setStatus('idle') }

  function withTheme(mode: ThemeMode, update: (t: ThemeAppearance) => ThemeAppearance, from = draft): AppearanceSettings {
    return { ...from, [mode]: update(from[mode]) }
  }

  function setColor(key: ColorKey, value: string) {
    change(withTheme(editing, (t) => ({ ...t, preset: 'custom', colors: { ...t.colors, [key]: value } })))
  }

  // Functional update: preparing a photo takes a moment, and other edits made meanwhile must survive.
  function setPhoto(next: Partial<PhotoSettings>) {
    setDraft((current) => ({ ...current, photo: { ...current.photo, ...next } }))
    setStatus('idle')
  }

  function setMetric(key: MetricKey, value: number) {
    const targets: ThemeMode[] = draft.linkMetrics ? ['light', 'dark'] : [editing]
    let next = draft
    for (const mode of targets) {
      if (next[mode].metrics[key] === value) continue
      next = withTheme(mode, (t) => ({ ...t, preset: 'custom', metrics: { ...t.metrics, [key]: value } }), next)
    }
    change(next)
  }

  function setLink(on: boolean) {
    let next: AppearanceSettings = { ...draft, linkMetrics: on }
    if (on) {
      // Use the metrics of the theme being edited for both.
      const other = OTHER[editing]
      if (JSON.stringify(next[other].metrics) !== JSON.stringify(next[editing].metrics)) {
        next = withTheme(other, (t) => ({ ...t, preset: 'custom', metrics: { ...next[editing].metrics } }), next)
      }
    }
    change(next)
  }

  function applyPreset(id: PresetId) {
    change({ ...draft, light: presetTheme(id, 'light'), dark: presetTheme(id, 'dark') })
  }

  function resetTheme() {
    let next = withTheme(editing, () => presetTheme('echo', editing))
    // Shared sizes are reset for the other theme too; its colours stay as they are.
    if (draft.linkMetrics) {
      const other = OTHER[editing]
      const current = next[other]
      if (JSON.stringify(current.metrics) !== JSON.stringify(PRESETS.echo.metrics)) {
        const echoColors = JSON.stringify(current.colors) === JSON.stringify(PRESETS.echo.colors[other])
        next = withTheme(other, () => ({ preset: echoColors ? 'echo' : 'custom', colors: current.colors, metrics: { ...PRESETS.echo.metrics } }), next)
      }
    }
    change(next)
  }

  async function save() {
    setSaving(true)
    try { await onSave(draft); setStatus('saved') } catch { setStatus('error') } finally { setSaving(false) }
  }

  // ── Rendering helpers ────────────────────────────────────────────────

  const ratio = (issue: ContrastIssue) => s.contrast.ratio(issue.ratio.toFixed(2), String(issue.min))

  function warningsFor(key: ColorKey): FieldWarning[] {
    return issues[editing].filter((issue) => issue.keys[0] === key).map((issue) => ({ text: s.contrast.issues[issue.id], detail: ratio(issue) }))
  }

  const formats: Partial<Record<MetricKey, (v: number) => string>> = {
    textWeight: (v) => `${s.weights[v] ?? v} (${v})`,
    headingWeight: (v) => `${s.weights[v] ?? v} (${v})`,
    lineHeight: (v) => v.toFixed(2),
    iconStroke: (v) => v.toFixed(2),
  }

  function metricField(key: MetricKey) {
    const range = METRIC_RANGES[key]
    const text = s.metrics[key]
    if (key === 'textWeight' || key === 'headingWeight') {
      const options = []
      for (let v = range.min; v <= range.max; v += range.step) options.push({ value: v, label: `${s.weights[v]} (${v})` })
      return <SelectField key={key} label={text.label} hint={text.hint} value={theme.metrics[key]} options={options} onChange={(v) => setMetric(key, v)} />
    }
    return <RangeField key={key} label={text.label} hint={text.hint} value={theme.metrics[key]} range={range} format={formats[key]} onChange={(v) => setMetric(key, v)} />
  }

  const metricNote = (
    <p className="dp-scope-note">{draft.linkMetrics ? s.page.linkedNote : s.page.separateNote(themeName(editing))}</p>
  )

  const jump = (id: SectionId) => document.getElementById(`dp-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="dp-page">
      <section className="dp-controls" aria-labelledby="dp-title">
        <header className="dp-head">
          <p className="dp-eyebrow">{s.page.eyebrow}</p>
          <h1 id="dp-title" className="dp-title">{s.page.title}</h1>
        </header>

        <div className="dp-toolbar">
          <div className="dp-theme-switch" role="radiogroup" aria-label={s.page.themeLegend}>
            {(['light', 'dark'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={editing === mode}
                className={`dp-theme-option${editing === mode ? ' dp-theme-option--active' : ''}`}
                onClick={() => setEditing(mode)}
              >
                <span className={`dp-theme-dot dp-theme-dot--${mode}`} style={{ background: draft[mode].colors.cardBg, borderColor: draft[mode].colors.border }} aria-hidden="true">
                  <span style={{ background: draft[mode].colors.textPrimary }} />
                </span>
                <span className="dp-theme-text">
                  <strong>{themeName(mode)}</strong>
                  <small>
                    {s.presets[draft[mode].preset].label}
                    {mode === appTheme && <> · {s.page.activeInApp}</>}
                  </small>
                </span>
                {issues[mode].length > 0 && <span className="dp-issue-count" title={s.contrast.title(themeName(mode))}><WarningIcon />{issues[mode].length}</span>}
              </button>
            ))}
          </div>
          <nav className="dp-section-nav" aria-label={s.page.title}>
            {SECTIONS.map((id) => <button key={id} type="button" className="dp-chip" onClick={() => jump(id)}>{s.sections[id].label}</button>)}
          </nav>
        </div>

        <div className="dp-scroll">
          <p className="dp-intro">{s.page.intro}</p>
          <fieldset className="dp-presets">
            <legend>{s.page.presetLegend}</legend>
            <p className="dp-hint">{s.page.presetNote}</p>
            <div className="dp-preset-grid">
              {PRESET_IDS.map((id) => {
                const colors = PRESETS[id].colors[editing]
                const active = theme.preset === id
                return (
                  <button key={id} type="button" className={`dp-preset${active ? ' dp-preset--active' : ''}`} aria-pressed={active} onClick={() => applyPreset(id)}>
                    <span className="dp-preset-swatch" aria-hidden="true" style={{ background: colors.appBg, borderColor: colors.border }}>
                      <span style={{ background: colors.cardBg, borderColor: colors.border }}>
                        <i style={{ background: colors.heading }} />
                        <i style={{ background: colors.textSecondary }} />
                        <b style={{ background: colors.accent }} />
                      </span>
                    </span>
                    <span className="dp-preset-text"><strong>{s.presets[id].label}</strong><small>{s.presets[id].hint}</small></span>
                  </button>
                )
              })}
            </div>
            {theme.preset === 'custom' && <p className="dp-custom-note"><span className="dp-badge">{s.presets.custom.label}</span> {s.presets.custom.hint}</p>}
          </fieldset>

          <div className={`dp-contrast${issues[editing].length ? ' dp-contrast--warn' : ''}`} role="status">
            <strong>{s.contrast.title(themeName(editing))}</strong>
            {issues[editing].length === 0
              ? <p>{s.contrast.allGood}</p>
              : <ul>{issues[editing].map((issue) => <li key={issue.id}><WarningIcon /><span>{s.contrast.issues[issue.id]} <small>({ratio(issue)})</small></span></li>)}</ul>}
          </div>

          <Section id="dp-photo" title={s.sections.photo.label} hint={s.sections.photo.hint}>
            <PhotoField photo={draft.photo} url={photo.url} missing={photo.missing} text={s.photo} onChange={setPhoto} />
          </Section>

          <Section id="dp-colors" title={s.sections.colors.label} hint={s.sections.colors.hint}
            note={<p className="dp-scope-note">{s.page.separateNote(themeName(editing))}</p>}>
            <div className="dp-color-grid">
              {COLOR_KEYS.map((key) => (
                <ColorField
                  key={`${editing}-${key}`}
                  label={s.colors[key].label}
                  hint={s.colors[key].hint}
                  value={theme.colors[key]}
                  onChange={(hex) => setColor(key, hex)}
                  hexLabel={s.hexLabel(s.colors[key].label)}
                  pickerLabel={s.pickerLabel(s.colors[key].label)}
                  invalidText={s.hexInvalid}
                  warnings={warningsFor(key)}
                />
              ))}
            </div>
          </Section>

          <Section id="dp-typography" title={s.sections.typography.label} hint={s.sections.typography.hint}
            note={<>
              <SwitchField label={s.page.linkMetrics.label} hint={s.page.linkMetrics.hint} checked={draft.linkMetrics} onChange={setLink} />
              {metricNote}
            </>}>
            {TYPOGRAPHY.map(metricField)}
          </Section>

          <Section id="dp-icons" title={s.sections.icons.label} hint={s.sections.icons.hint} note={metricNote}>
            {ICONS.map(metricField)}
          </Section>

          <Section id="dp-cards" title={s.sections.cards.label} hint={s.sections.cards.hint} note={metricNote}>
            {CARDS.map(metricField)}
          </Section>
        </div>

        <footer className="dp-actions">
          <p className={`dp-status${dirty ? ' dp-status--dirty' : ''}${status === 'error' ? ' dp-status--error' : ''}`} role="status" aria-live="polite">
            {status === 'error' ? s.actions.saveError : dirty ? s.actions.unsaved : status === 'saved' ? s.actions.saved : s.actions.noChanges}
          </p>
          <div className="dp-action-row">
            <button type="button" className="dp-btn ap-btn-primary" onClick={() => { void save() }} disabled={!dirty || saving}>{s.actions.save}</button>
            <button type="button" className="dp-btn" onClick={() => change(saved)} disabled={!dirty}>{s.actions.cancel}</button>
          </div>
          <div className="dp-action-row dp-action-row--quiet">
            <button type="button" className="dp-btn dp-btn--quiet" onClick={resetTheme}>{s.actions.resetTheme(themeName(editing))}</button>
            <button type="button" className="dp-btn dp-btn--quiet" onClick={() => change(factoryAppearance())}>{s.actions.resetAll}</button>
          </div>
          <p className="dp-hint">{s.actions.resetNote}</p>
        </footer>
      </section>

      <section className="dp-previews" aria-label={s.preview.title}>
        <PreviewPanel lang={lang} draft={draft} photoUrl={photo.url} editing={editing} preview={preview} onPreviewChange={setPreview} />
      </section>
    </div>
  )
}

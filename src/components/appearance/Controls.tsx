import { useId, useState, type ReactNode } from 'react'
import { normalizeHex } from '../../appearance/color'
import type { MetricRange } from '../../appearance/model'

export interface FieldWarning { text: string; detail: string }

function Warnings({ warnings, id }: { warnings: FieldWarning[]; id: string }) {
  if (!warnings.length) return null
  return (
    <ul className="dp-warnings" id={id}>
      {warnings.map((w) => (
        <li key={w.text} className="dp-warning">
          <WarningIcon />
          <span><strong>{w.text}</strong> <small>({w.detail})</small></span>
        </li>
      ))}
    </ul>
  )
}

export function WarningIcon() {
  return (
    <svg className="dp-warning-icon ap-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3.5 2.8 19.5h18.4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 10v4.5M12 17.2v.3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

interface ColorFieldProps {
  label: string
  hint: string
  value: string
  onChange: (hex: string) => void
  hexLabel: string
  pickerLabel: string
  invalidText: string
  warnings: FieldWarning[]
}

/** Colour picker (doubles as the swatch) plus an editable HEX field. */
export function ColorField({ label, hint, value, onChange, hexLabel, pickerLabel, invalidText, warnings }: ColorFieldProps) {
  const id = useId()
  const [text, setText] = useState(value)
  const [shown, setShown] = useState(value)
  const [invalid, setInvalid] = useState(false)

  // Follow outside changes (presets, reset) without fighting the user while they type.
  if (value !== shown) {
    setShown(value)
    setText(value)
    setInvalid(false)
  }

  function type(next: string) {
    setText(next)
    const hex = normalizeHex(next)
    // Commit complete 6-digit values right away; short forms are committed on blur.
    if (hex && next.replace('#', '').length === 6) { setInvalid(false); if (hex !== value) onChange(hex) }
  }

  function commit() {
    const hex = normalizeHex(text)
    if (!hex) { setInvalid(true); return }
    setInvalid(false)
    setText(hex)
    if (hex !== value) onChange(hex)
  }

  const describedBy = [`${id}-hint`, invalid ? `${id}-invalid` : '', warnings.length ? `${id}-warn` : ''].filter(Boolean).join(' ')

  return (
    <div className={`dp-field dp-color${warnings.length ? ' dp-field--warn' : ''}`}>
      <div className="dp-field-text">
        <label htmlFor={`${id}-hex`}>{label}</label>
        <small id={`${id}-hint`}>{hint}</small>
      </div>
      <div className="dp-color-controls">
        <input
          type="color"
          className="dp-swatch"
          value={value}
          aria-label={pickerLabel}
          onChange={(event) => onChange(event.target.value.toLowerCase())}
        />
        <input
          id={`${id}-hex`}
          type="text"
          className={`dp-hex${invalid ? ' dp-hex--invalid' : ''}`}
          value={text}
          spellCheck={false}
          autoComplete="off"
          maxLength={7}
          aria-label={hexLabel}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          onChange={(event) => type(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => { if (event.key === 'Enter') commit() }}
        />
      </div>
      {invalid && <p className="dp-invalid" id={`${id}-invalid`} role="alert">{invalidText}</p>}
      <Warnings warnings={warnings} id={`${id}-warn`} />
    </div>
  )
}

interface RangeFieldProps {
  label: string
  hint: string
  value: number
  range: MetricRange
  onChange: (value: number) => void
  format?: (value: number) => string
}

const defaultFormat = (range: MetricRange) => (v: number) => `${Number.isInteger(v) ? v : v.toFixed(range.step < 0.1 ? 2 : 1)}${range.unit}`

export function RangeField({ label, hint, value, range, onChange, format }: RangeFieldProps) {
  const id = useId()
  const show = format ?? defaultFormat(range)
  const step = (dir: 1 | -1) => {
    const next = Math.round((value + dir * range.step) * 1000) / 1000
    onChange(Math.min(range.max, Math.max(range.min, next)))
  }
  return (
    <div className="dp-field dp-range">
      <div className="dp-field-text">
        <label htmlFor={id}>{label}</label>
        <small id={`${id}-hint`}>{hint}</small>
      </div>
      <div className="dp-range-controls">
        <button type="button" className="dp-step" aria-label={`${label} −`} onClick={() => step(-1)} disabled={value <= range.min}>−</button>
        <input
          id={id}
          type="range"
          min={range.min}
          max={range.max}
          step={range.step}
          value={value}
          aria-describedby={`${id}-hint`}
          aria-valuetext={show(value)}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <button type="button" className="dp-step" aria-label={`${label} +`} onClick={() => step(1)} disabled={value >= range.max}>+</button>
        <output className="dp-range-value" htmlFor={id}>{show(value)}</output>
      </div>
    </div>
  )
}

interface SelectFieldProps {
  label: string
  hint: string
  value: number
  options: Array<{ value: number; label: string }>
  onChange: (value: number) => void
}

export function SelectField({ label, hint, value, options, onChange }: SelectFieldProps) {
  const id = useId()
  return (
    <div className="dp-field dp-select">
      <div className="dp-field-text">
        <label htmlFor={id}>{label}</label>
        <small id={`${id}-hint`}>{hint}</small>
      </div>
      <select id={id} value={value} aria-describedby={`${id}-hint`} onChange={(event) => onChange(Number(event.target.value))}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

export function SwitchField({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId()
  return (
    <label className={`dp-switch${checked ? ' dp-switch--on' : ''}`} htmlFor={id}>
      <span className="dp-field-text">
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <input id={id} type="checkbox" role="switch" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span className="dp-switch-track" aria-hidden="true" />
    </label>
  )
}

export function Section({ id, title, hint, children, note }: { id: string; title: string; hint: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="dp-section" id={id} aria-labelledby={`${id}-title`}>
      <header className="dp-section-head">
        <h2 id={`${id}-title`}>{title}</h2>
        <p>{hint}</p>
        {note}
      </header>
      <div className="dp-section-body">{children}</div>
    </section>
  )
}

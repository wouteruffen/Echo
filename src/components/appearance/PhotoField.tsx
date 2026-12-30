import { useRef, useState, type ChangeEvent } from 'react'
import { PHOTO_RANGES, type PhotoSettings } from '../../appearance/model'
import { PHOTO_ACCEPT, PhotoFileError, preparePhoto, type PhotoError } from '../../appearance/photoStore'
import type { DisplaySettingsStrings } from '../../i18n/displaySettings'
import { RangeField } from './Controls'

interface Props {
  photo: PhotoSettings
  url: string | null
  missing: boolean
  text: DisplaySettingsStrings['photo']
  onChange: (change: Partial<PhotoSettings>) => void
}

/** Choose, replace or remove the background photo, plus its tint and blur. */
export default function PhotoField({ photo, url, missing, text, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<PhotoError | null>(null)

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setBusy(true)
    setError(null)
    try { onChange({ id: await preparePhoto(file) }) }
    catch (e) { setError(e instanceof PhotoFileError ? e.code : 'read') }
    finally {
      setBusy(false)
      input.value = '' // so the same file can be chosen again
    }
  }

  return (
    <>
      <div className="dp-field dp-photo">
        <div className="dp-photo-thumb" aria-hidden="true">{url ? <img src={url} alt="" /> : <span>{text.none}</span>}</div>
        <div className="dp-photo-actions">
          <button type="button" className="dp-btn" disabled={busy} onClick={() => inputRef.current?.click()}>
            {busy ? text.busy : photo.id ? text.replace : text.choose}
          </button>
          {photo.id && <button type="button" className="dp-btn dp-btn--quiet" disabled={busy} onClick={() => { setError(null); onChange({ id: null }) }}>{text.remove}</button>}
          <input ref={inputRef} type="file" accept={PHOTO_ACCEPT} hidden onChange={(event) => { void pick(event) }} />
        </div>
        {error && <p className="dp-invalid" role="alert">{text.errors[error]}</p>}
        {missing && !error && <p className="dp-invalid" role="status">{text.missing}</p>}
      </div>
      {photo.id && <>
        <RangeField label={text.tint.label} hint={text.tint.hint} value={photo.tint} range={PHOTO_RANGES.tint} onChange={(tint) => onChange({ tint })} />
        <RangeField label={text.blur.label} hint={text.blur.hint} value={photo.blur} range={PHOTO_RANGES.blur} onChange={(blur) => onChange({ blur })} />
      </>}
    </>
  )
}

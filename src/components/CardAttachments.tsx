import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { deleteAttachment, listAttachments, signedUrls, uploadAttachment, validateImage, type CardAttachment } from '../services/attachmentService'
import ConfirmDialog from './ConfirmDialog'

interface Props {
  cardId: string
  /** Attachments the user explicitly chose to send along with the ECHO analysis. */
  includedIds: string[]
  onIncludedChange: (ids: string[]) => void
}

const formatSize = (bytes: number) => bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} kB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

/** Screenshots on a card: paste with Ctrl/Cmd+V while the card is open. */
export default function CardAttachments({ cardId, includedIds, onIncludedChange }: Props) {
  const [items, setItems] = useState<CardAttachment[]>([])
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [viewing, setViewing] = useState<CardAttachment | null>(null)
  const [confirm, setConfirm] = useState<CardAttachment | null>(null)
  const cancelConfirm = useCallback(() => setConfirm(null), [])

  const refreshUrls = useCallback(async (rows: CardAttachment[]) => {
    try { setUrls(await signedUrls(rows.map((row) => row.storage_path))) } catch { setError('Voorbeelden konden niet worden geladen.') }
  }, [])

  useEffect(() => {
    let active = true
    listAttachments(cardId)
      .then((rows) => { if (active) { setItems(rows); void refreshUrls(rows) } })
      .catch(() => { if (active) setError('Bijlagen konden niet worden geladen. Is de bijlagen-migratie al uitgevoerd?') })
    return () => { active = false }
  }, [cardId, refreshUrls])

  const upload = useCallback(async (files: File[]) => {
    setError(null)
    for (const file of files) {
      const invalid = validateImage(file)
      if (invalid) { setError(invalid); continue }
      setUploading((n) => n + 1)
      try {
        const row = await uploadAttachment(cardId, file)
        const signed = await signedUrls([row.storage_path]).catch(() => ({}))
        setItems((all) => [...all, row])
        setUrls((all) => ({ ...all, ...signed }))
      } catch (e) { setError(e instanceof Error ? e.message : 'Uploaden mislukt.') }
      finally { setUploading((n) => n - 1) }
    }
  }, [cardId])

  // Listen while the card modal is open. Only image pastes are taken over; text pastes behave normally.
  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      const files = Array.from(event.clipboardData?.items ?? [])
        .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
        .map((item) => item.getAsFile())
        .filter((file): file is File => file !== null)
      if (!files.length) return
      event.preventDefault()
      void upload(files)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [upload])

  useEffect(() => {
    if (!viewing) return
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape') { event.stopImmediatePropagation(); setViewing(null) } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [viewing])

  async function remove(item: CardAttachment) {
    setConfirm(null); setError(null)
    try {
      await deleteAttachment(item)
      setItems((all) => all.filter((row) => row.id !== item.id))
      if (includedIds.includes(item.id)) onIncludedChange(includedIds.filter((id) => id !== item.id))
      if (viewing?.id === item.id) setViewing(null)
    } catch (e) { setError(e instanceof Error ? e.message : 'Verwijderen mislukt.') }
  }

  function toggleInclude(id: string) {
    onIncludedChange(includedIds.includes(id) ? includedIds.filter((value) => value !== id) : [...includedIds, id])
  }

  return <section className="card-section card-attachments" aria-live="polite">
    <h3><span aria-hidden="true">▣</span> Bijlagen {items.length > 0 && <small className="card-subtask-count">{items.length}</small>}</h3>

    {items.length === 0 && !uploading && <p className="card-attach-hint">Plak een screenshot met <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>V</kbd> terwijl deze kaart open is. Alleen afbeeldingen, max. 5 MB. Bijlagen zijn privé.</p>}

    {(items.length > 0 || uploading > 0) && <ul className="card-attach-grid">
      {items.map((item) => <li key={item.id} className="card-attach-item">
        <button type="button" className="card-attach-thumb" onClick={() => setViewing(item)} aria-label="Afbeelding groot bekijken">
          {urls[item.storage_path] ? <img src={urls[item.storage_path]} alt="Screenshot bij deze kaart" loading="lazy" /> : <span className="echo-spinner" aria-hidden="true" />}
        </button>
        <div className="card-attach-meta">
          <span>{formatSize(item.size_bytes)}</span>
          <button type="button" className="card-attach-delete" onClick={() => setConfirm(item)} aria-label="Bijlage verwijderen">Verwijderen</button>
        </div>
        <label className="card-attach-include">
          <input type="checkbox" checked={includedIds.includes(item.id)} onChange={() => toggleInclude(item.id)} />
          <span>Meesturen met ECHO-analyse</span>
        </label>
      </li>)}
      {uploading > 0 && <li className="card-attach-item card-attach-item--uploading" role="status">
        <div className="card-attach-thumb"><span className="echo-spinner" aria-hidden="true" /></div>
        <div className="card-attach-meta"><span>Uploaden…</span></div>
      </li>}
    </ul>}

    {items.length > 0 && <p className="card-attach-hint">Plak nog een screenshot om toe te voegen. Afbeeldingen gaan alleen naar ECHO (Gemini) als je ze hierboven aanvinkt.</p>}
    {error && <p className="kanban-state kanban-state--error" role="alert">{error}</p>}

    {viewing && createPortal(<div className="card-lightbox" role="dialog" aria-modal="true" aria-label="Bijlage" onMouseDown={() => setViewing(null)}>
      <figure onMouseDown={(event) => event.stopPropagation()}>
        {urls[viewing.storage_path] && <img src={urls[viewing.storage_path]} alt="Screenshot bij deze kaart, groot" />}
        <figcaption>
          <span>{new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(viewing.created_at))} · {formatSize(viewing.size_bytes)}</span>
          <span className="card-lightbox-actions">
            <button type="button" className="kanban-delete-button" onClick={() => setConfirm(viewing)}>Verwijderen</button>
            <button type="button" className="kanban-modal-cancel" onClick={() => setViewing(null)}>Sluiten</button>
          </span>
        </figcaption>
      </figure>
    </div>, document.body)}

    {confirm && <ConfirmDialog title="Bijlage verwijderen?" message="De afbeelding wordt definitief verwijderd. Dit kan niet ongedaan worden gemaakt."
      confirmLabel="Verwijderen" onConfirm={() => { void remove(confirm) }} onCancel={cancelConfirm} />}
  </section>
}

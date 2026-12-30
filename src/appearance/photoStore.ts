// The background photo itself. Only its id lives in the appearance settings; the image is kept in
// IndexedDB because localStorage is far too small for it. It never leaves this device.
//
// A newly chosen photo stays in memory (enough for the previews) until the settings are saved.

import { useEffect, useState } from 'react'

const DB_NAME = 'echo-photos'
const STORE = 'photos'
/** Longest side after resizing: sharp on large screens, still quick to load. */
const MAX_SIDE = 2560
const MAX_FILE_BYTES = 40 * 1024 * 1024

export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif'

export type PhotoError = 'type' | 'size' | 'read'
export class PhotoFileError extends Error {
  readonly code: PhotoError
  constructor(code: PhotoError) { super(code); this.code = code }
}

interface Entry { blob: Blob; url: string }
const loaded = new Map<string, Entry>()

function remember(id: string, blob: Blob): string {
  const known = loaded.get(id)
  if (known) return known.url
  const url = URL.createObjectURL(blob)
  loaded.set(id, { blob, url })
  return url
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE) }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/** Runs one transaction and resolves once it has been fully committed. */
async function transact<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode)
      const request = run(tx.objectStore(STORE))
      tx.oncomplete = () => resolve(request.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}

/** Resizes the chosen file and returns the id to use in the settings. Nothing is stored yet. */
export async function preparePhoto(file: File): Promise<string> {
  if (!PHOTO_ACCEPT.split(',').includes(file.type)) throw new PhotoFileError('type')
  if (file.size > MAX_FILE_BYTES) throw new PhotoFileError('size')
  let blob: Blob | null = null
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (context) {
      // JPEG has no transparency: put see-through images on white instead of black.
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
    }
    bitmap.close()
  } catch { /* not a readable image: reported below */ }
  if (!blob) throw new PhotoFileError('read')
  const id = `photo-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  remember(id, blob)
  return id
}

/** Stores a chosen photo permanently. Throws if the browser refuses. */
export async function persistPhoto(id: string): Promise<void> {
  const entry = loaded.get(id)
  if (entry) await transact('readwrite', (store) => store.put(entry.blob, id))
}

/** Deletes every stored photo except the one in use. */
export async function prunePhotos(keep: string | null): Promise<void> {
  const keys = await transact('readonly', (store) => store.getAllKeys())
  for (const key of keys) if (key !== keep) await transact('readwrite', (store) => store.delete(key))
}

async function loadPhoto(id: string): Promise<string | null> {
  try {
    const blob = await transact<unknown>('readonly', (store) => store.get(id))
    return blob instanceof Blob ? remember(id, blob) : null
  } catch { return null }
}

/** URL of a photo; `missing` when this browser no longer has it (e.g. site data was cleared). */
export function usePhotoUrl(id: string | null): { url: string | null; missing: boolean } {
  const [result, setResult] = useState<{ id: string; url: string | null } | null>(null)

  useEffect(() => {
    if (!id || loaded.has(id)) return
    let active = true
    void loadPhoto(id).then((url) => { if (active) setResult({ id, url }) })
    return () => { active = false }
  }, [id])

  if (!id) return { url: null, missing: false }
  const url = loaded.get(id)?.url ?? null
  return { url, missing: !url && result?.id === id }
}

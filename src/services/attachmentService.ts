import { supabase } from '../lib/supabase'

export const ATTACHMENT_BUCKET = 'card-attachments'
/** Must match the bucket's file_size_limit and the table check (5 MB). */
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024
export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const
const extensions: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }
/** Signed URLs are short-lived; the bucket itself is private. */
const SIGNED_URL_SECONDS = 60 * 30

export interface CardAttachment {
  id: string
  card_id: string
  storage_path: string
  mime_type: string
  size_bytes: number
  created_at: string
}

function client() {
  if (!supabase) throw new Error('Supabase is nog niet geconfigureerd.')
  return supabase
}

/** Returns a Dutch error message when the file is not acceptable, otherwise null. */
export function validateImage(file: File): string | null {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) return 'Alleen afbeeldingen (PNG, JPEG, WebP of GIF) kunnen worden toegevoegd.'
  if (file.size > MAX_ATTACHMENT_BYTES) return `Deze afbeelding is te groot (max. ${MAX_ATTACHMENT_BYTES / 1024 / 1024} MB).`
  if (file.size === 0) return 'Deze afbeelding is leeg.'
  return null
}

export async function listAttachments(cardId: string): Promise<CardAttachment[]> {
  const { data, error } = await client().from('card_attachments').select('id, card_id, storage_path, mime_type, size_bytes, created_at').eq('card_id', cardId).order('created_at')
  if (error) throw error
  return data as CardAttachment[]
}

export async function uploadAttachment(cardId: string, file: File): Promise<CardAttachment> {
  const invalid = validateImage(file)
  if (invalid) throw new Error(invalid)
  const api = client()
  const { data: auth } = await api.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Je bent niet ingelogd.')

  // Path layout is enforced by the Storage policies: <user>/<card>/<random>.<ext>
  const path = `${userId}/${cardId}/${crypto.randomUUID()}.${extensions[file.type]}`
  const { error: uploadError } = await api.storage.from(ATTACHMENT_BUCKET).upload(path, file, { contentType: file.type, upsert: false })
  if (uploadError) throw new Error('Uploaden mislukt. Is de bijlagen-migratie al uitgevoerd?')

  const { data, error } = await api.from('card_attachments')
    .insert({ card_id: cardId, storage_path: path, mime_type: file.type, size_bytes: file.size })
    .select('id, card_id, storage_path, mime_type, size_bytes, created_at').single()
  if (error) {
    // Do not leave an orphaned file behind.
    await api.storage.from(ATTACHMENT_BUCKET).remove([path]).catch(() => undefined)
    throw new Error('De bijlage kon niet worden opgeslagen.')
  }
  return data as CardAttachment
}

export async function deleteAttachment(attachment: CardAttachment): Promise<void> {
  const api = client()
  const { error: storageError } = await api.storage.from(ATTACHMENT_BUCKET).remove([attachment.storage_path])
  if (storageError) throw new Error('De afbeelding kon niet worden verwijderd.')
  const { error } = await api.from('card_attachments').delete().eq('id', attachment.id)
  if (error) throw new Error('De bijlage kon niet worden verwijderd.')
}

/** Removes all files of a card. The metadata rows disappear with the card (on delete cascade). */
export async function deleteCardAttachmentFiles(cardId: string): Promise<void> {
  const rows = await listAttachments(cardId).catch(() => [])
  if (rows.length) await client().storage.from(ATTACHMENT_BUCKET).remove(rows.map((row) => row.storage_path))
}

export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {}
  const { data, error } = await client().storage.from(ATTACHMENT_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS)
  if (error) throw error
  return Object.fromEntries(data.flatMap((item) => item.signedUrl && item.path ? [[item.path, item.signedUrl] as const] : []))
}

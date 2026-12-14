import { db, type Attachment } from './db'
import { supabase } from './supabase'
import { uid } from './db'

const BUCKET = 'files'

async function userId(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data.session?.user.id ?? null
}

/** Verkleinert Fotos auf max. 2000 px (JPEG), PDFs bleiben unverändert. */
async function prepare(file: File): Promise<{ blob: Blob; kind: Attachment['kind'] }> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) return { blob: file, kind: 'pdf' }
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', 0.85))
  return { blob, kind: 'image' }
}

/** Speichert Dateien lokal und lädt sie (falls angemeldet) im Hintergrund hoch. */
export async function addFiles(files: FileList | File[]): Promise<Attachment[]> {
  const out: Attachment[] = []
  for (const file of Array.from(files)) {
    const { blob, kind } = await prepare(file)
    const id = uid()
    await db.files.put({ id, blob, type: blob.type || (kind === 'pdf' ? 'application/pdf' : 'image/jpeg'), uploaded: 0 })
    out.push({ id, name: file.name, kind, size: blob.size })
  }
  uploadPending().catch((e) => console.warn('Upload fehlgeschlagen', e))
  return out
}

/** Lädt noch nicht hochgeladene Dateien in Supabase Storage. */
export async function uploadPending() {
  const uidStr = await userId()
  if (!uidStr || !supabase) return
  const pending = await db.files.where('uploaded').equals(0).toArray()
  for (const f of pending) {
    const { error } = await supabase.storage.from(BUCKET).upload(`${uidStr}/${f.id}`, f.blob, { contentType: f.type, upsert: true })
    if (error) throw error
    await db.files.update(f.id, { uploaded: 1 })
  }
}

/** Liefert die Datei: lokal, sonst aus Supabase Storage (und speichert sie dann lokal). */
export async function getFile(id: string): Promise<Blob | null> {
  const local = await db.files.get(id)
  if (local) return local.blob
  const uidStr = await userId()
  if (!uidStr || !supabase) return null
  const { data, error } = await supabase.storage.from(BUCKET).download(`${uidStr}/${id}`)
  if (error || !data) return null
  await db.files.put({ id, blob: data, type: data.type, uploaded: 1 })
  return data
}

export async function removeFiles(ids: string[]) {
  if (!ids.length) return
  await db.files.bulkDelete(ids)
  const uidStr = await userId()
  if (uidStr && supabase) await supabase.storage.from(BUCKET).remove(ids.map((id) => `${uidStr}/${id}`))
}

export function formatSize(bytes: number) {
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`
}

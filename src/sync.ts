import { db, SYNC_KINDS, syncState, type SyncKind } from './db'
import { supabase } from './supabase'
import { uploadPending } from './files'

const LAST_PULL = 'sync.lastPull'
const LAST_PUSH = 'sync.lastPush'

interface Row {
  id: string
  kind: SyncKind
  data: Record<string, unknown> | null
  deleted: boolean
  updated_at: number
  server_updated_at: string
}

let running: Promise<void> | null = null

/** Gleicht lokale Daten mit Supabase ab. Bei Konflikten gewinnt die neuere Änderung. */
export function syncNow(): Promise<void> {
  running ??= doSync().finally(() => (running = null))
  return running
}

async function doSync() {
  if (!supabase) return
  const { data: session } = await supabase.auth.getSession()
  if (!session.session) return

  // 1. Holen: alles, was seit dem letzten Abgleich auf dem Server geändert wurde.
  const since = localStorage.getItem(LAST_PULL) ?? '1970-01-01T00:00:00Z'
  const { data: rows, error } = await supabase
    .from('items')
    .select('id, kind, data, deleted, updated_at, server_updated_at')
    .gt('server_updated_at', since)
    .order('server_updated_at')
  if (error) throw error

  if (rows.length) {
    await db.transaction('rw', [...SYNC_KINDS, 'tombstones'], async () => {
      syncState.applyingRemote = true
      try {
        for (const r of rows as Row[]) {
          if (!SYNC_KINDS.includes(r.kind)) continue
          const table = db.table(r.kind)
          const local = await table.get(r.id)
          const tomb = await db.tombstones.get(r.id)
          const localUpdated = Math.max(local?.updatedAt ?? 0, tomb?.updatedAt ?? 0)
          if (localUpdated > r.updated_at) continue
          if (r.deleted) {
            await table.delete(r.id)
            await db.tombstones.delete(r.id)
          } else {
            await table.put({ ...r.data, id: r.id, updatedAt: r.updated_at })
          }
        }
      } finally {
        syncState.applyingRemote = false
      }
    })
    localStorage.setItem(LAST_PULL, (rows as Row[])[rows.length - 1].server_updated_at)
  }

  // 2. Senden: alles, was lokal seit dem letzten Senden geändert oder gelöscht wurde.
  const lastPush = Number(localStorage.getItem(LAST_PUSH) ?? 0)
  const startedAt = Date.now()
  const out: Omit<Row, 'server_updated_at'>[] = []
  for (const kind of SYNC_KINDS) {
    const changed = await db.table(kind).where('updatedAt').above(lastPush).toArray()
    for (const obj of changed) {
      const { id, updatedAt, ...data } = obj
      out.push({ id, kind, data, deleted: false, updated_at: updatedAt })
    }
  }
  for (const t of await db.tombstones.where('updatedAt').above(lastPush).toArray()) {
    out.push({ id: t.id, kind: t.kind, data: null, deleted: true, updated_at: t.updatedAt })
  }
  for (let i = 0; i < out.length; i += 100) {
    const { error } = await supabase.from('items').upsert(out.slice(i, i + 100))
    if (error) throw error
  }
  localStorage.setItem(LAST_PUSH, String(startedAt))

  // 3. Dateien (PDFs, Fotos) nachladen, die offline oder vor dem Anmelden hinzugefügt wurden.
  await uploadPending()
}

/** Synchronisiert automatisch beim Start, alle 60 s, beim Zurückkehren in die App und bei Netz. */
export function startAutoSync(onError: (e: unknown) => void) {
  if (!supabase) return
  const run = () => syncNow().catch(onError)
  run()
  setInterval(run, 60_000)
  window.addEventListener('online', run)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && run())
  supabase.auth.onAuthStateChange((event) => event === 'SIGNED_IN' && run())
}

/** Macht Fehler von Supabase (einfache Objekte, kein Error) lesbar und gibt bei bekannten Ursachen einen Tipp. */
export function describeSyncError(e: unknown): string {
  if (typeof e !== 'object' || e === null) return String(e)
  const err = e as { message?: string; code?: string; details?: string; hint?: string }
  const parts = [err.message, err.details, err.hint].filter(Boolean)
  const text = parts.length ? parts.join(' – ') : JSON.stringify(e)
  const tips: Record<string, string> = {
    PGRST205: 'Eine Tabelle fehlt in Supabase: Bitte supabase/migration-002.sql (bei neuem Projekt schema.sql) im SQL Editor ausführen.',
    '42P01': 'Die Tabelle "items" fehlt: Bitte supabase/schema.sql im SQL Editor von Supabase ausführen.',
    '23514': 'Neue Datentypen sind in Supabase noch nicht erlaubt: Bitte supabase/migration-003.sql im SQL Editor ausführen.',
    '42501': 'Keine Berechtigung: Bitte im SQL Editor ausführen: grant select, insert, update, delete on public.items to authenticated;',
  }
  if (/bucket not found/i.test(text)) return `Der Dateispeicher fehlt: Bitte supabase/migration-004.sql im SQL Editor ausführen. (${text})`
  const tip = err.code ? tips[err.code] : undefined
  return tip ? `${tip} (${err.code}: ${text})` : err.code ? `${err.code}: ${text}` : text
}

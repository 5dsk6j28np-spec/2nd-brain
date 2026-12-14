import Dexie, { type EntityTable } from 'dexie'
import type { SrsState } from './srs'

export interface Deck {
  id: string
  name: string
  subject: string
  createdAt: number
  updatedAt?: number
}

export interface Card extends SrsState {
  id: string
  deckId: string
  front: string
  back: string
  createdAt: number
  updatedAt?: number
  /** Bilder als verkleinerte Data-URL (JPEG). */
  frontImage?: string
  backImage?: string
  /** Notiz, aus der die Karte erzeugt wurde (optional). */
  noteId?: string
}

export type NoteTemplate = 'cornell' | 'free' | 'vocab' | 'definitions' | 'document'

export interface CornellContent {
  cues: string
  notes: string
  summary: string
}
export interface PairsContent {
  pairs: { left: string; right: string }[]
}
export interface FreeContent {
  text: string
}

/** Eine Datei in einem Dokument (PDF oder Foto). Die Datei selbst liegt in `files` bzw. Supabase Storage. */
export interface Stroke {
  tool: 'pen' | 'marker'
  color: string
  /** Strichbreite relativ zur Seitenbreite */
  width: number
  /** Punkte [x, y, Druck], x und y relativ zur Seitenbreite (0–1) */
  points: [number, number, number][]
}

export interface Attachment {
  id: string
  name: string
  kind: 'pdf' | 'image'
  size: number
  /** Handschrift und Markierungen je Seite (Schlüssel: Seitennummer ab 0) */
  ink?: Record<string, Stroke[]>
}
export interface DocContent {
  attachments: Attachment[]
}

/** Lokale Kopie einer Datei (nicht über items synchronisiert, sondern über Supabase Storage). */
export interface StoredFile {
  id: string
  blob: Blob
  type: string
  /** 1 = in Supabase Storage hochgeladen */
  uploaded: 0 | 1
}

export interface Note {
  id: string
  /** Ordner, in dem die Notiz liegt (optional). */
  folderId?: string
  /** Angehängte PDFs und Fotos (bei allen Vorlagen außer „Arbeitsblatt“, das sie im Inhalt führt). */
  attachments?: Attachment[]
  title: string
  subject: string
  template: NoteTemplate
  content: CornellContent | PairsContent | FreeContent | DocContent
  createdAt: number
  updatedAt: number
}

export interface Todo {
  id: string
  title: string
  subject: string
  /** Fälligkeitsdatum als YYYY-MM-DD, optional. */
  due?: string
  done: boolean
  /** Gehört zum Lernplan dieser Klausur. */
  examId?: string
  createdAt: number
  updatedAt?: number
}

export interface Folder {
  id: string
  name: string
  parentId?: string
  createdAt: number
  updatedAt?: number
}

export interface Exam {
  id: string
  subject: string
  title: string
  /** YYYY-MM-DD */
  date: string
  time?: string
  room?: string
  topics: string
  createdAt: number
  updatedAt?: number
}

/** Eine Fokus-Einheit des Lern-Timers. */
export interface FocusSession {
  id: string
  subject: string
  minutes: number
  startedAt: number
  completed: boolean
  updatedAt?: number
}

/** Ein Lernvorgang, Grundlage für die Statistik. */
export interface ReviewLog {
  id: string
  cardId: string
  rating: 'again' | 'hard' | 'good' | 'easy'
  at: number
  updatedAt?: number
}

/** Merkt sich gelöschte Einträge, damit die Löschung auf andere Geräte übertragen wird. */
export interface Tombstone {
  id: string
  kind: SyncKind
  updatedAt: number
}

export type SyncKind = 'decks' | 'cards' | 'notes' | 'todos' | 'reviews' | 'folders' | 'exams' | 'focus'
export const SYNC_KINDS: SyncKind[] = ['decks', 'cards', 'notes', 'todos', 'reviews', 'folders', 'exams', 'focus']

export const db = new Dexie('2nd-brain') as Dexie & {
  decks: EntityTable<Deck, 'id'>
  cards: EntityTable<Card, 'id'>
  notes: EntityTable<Note, 'id'>
  todos: EntityTable<Todo, 'id'>
  reviews: EntityTable<ReviewLog, 'id'>
  folders: EntityTable<Folder, 'id'>
  exams: EntityTable<Exam, 'id'>
  focus: EntityTable<FocusSession, 'id'>
  files: EntityTable<StoredFile, 'id'>
  tombstones: EntityTable<Tombstone, 'id'>
}

db.version(1).stores({
  decks: 'id, subject, createdAt',
  cards: 'id, deckId, due, noteId',
  notes: 'id, subject, template, updatedAt',
})

db.version(2)
  .stores({
    decks: 'id, subject, createdAt, updatedAt',
    cards: 'id, deckId, due, noteId, updatedAt',
    notes: 'id, subject, template, updatedAt',
    tombstones: 'id, updatedAt',
  })
  .upgrade(async (tx) => {
    await tx.table('decks').toCollection().modify((d) => (d.updatedAt ??= d.createdAt))
    await tx.table('cards').toCollection().modify((c) => (c.updatedAt ??= c.createdAt))
  })

db.version(3).stores({
  todos: 'id, due, done, updatedAt',
  reviews: 'id, cardId, at, updatedAt',
})

db.version(4).stores({
  notes: 'id, subject, template, updatedAt, folderId',
  folders: 'id, parentId, updatedAt',
  exams: 'id, date, updatedAt',
  focus: 'id, startedAt, updatedAt',
})

db.version(5).stores({ files: 'id, uploaded' })

/** Während Daten vom Server übernommen werden, keine Zeitstempel/Tombstones setzen. */
export const syncState = { applyingRemote: false }

for (const kind of SYNC_KINDS) {
  const table = db.table(kind)
  table.hook('creating', (_key, obj) => {
    if (!syncState.applyingRemote) obj.updatedAt = Date.now()
  })
  table.hook('updating', (mods) => {
    if (!syncState.applyingRemote && !('updatedAt' in mods)) return { updatedAt: Date.now() }
  })
  table.hook('deleting', function (key) {
    if (syncState.applyingRemote) return
    this.onsuccess = () => {
      setTimeout(() => db.tombstones.put({ id: key as string, kind, updatedAt: Date.now() }))
    }
  })
}

export const uid = () => crypto.randomUUID()

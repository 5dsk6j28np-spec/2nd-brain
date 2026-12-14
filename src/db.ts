import Dexie, { type EntityTable } from 'dexie'
import type { SrsState } from './srs'

export interface Deck {
  id: string
  name: string
  subject: string
  createdAt: number
}

export interface Card extends SrsState {
  id: string
  deckId: string
  front: string
  back: string
  createdAt: number
  /** Notiz, aus der die Karte erzeugt wurde (optional). */
  noteId?: string
}

export type NoteTemplate = 'cornell' | 'free' | 'vocab' | 'definitions'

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

export interface Note {
  id: string
  title: string
  subject: string
  template: NoteTemplate
  content: CornellContent | PairsContent | FreeContent
  createdAt: number
  updatedAt: number
}

export const db = new Dexie('2nd-brain') as Dexie & {
  decks: EntityTable<Deck, 'id'>
  cards: EntityTable<Card, 'id'>
  notes: EntityTable<Note, 'id'>
}

db.version(1).stores({
  decks: 'id, subject, createdAt',
  cards: 'id, deckId, due, noteId',
  notes: 'id, subject, template, updatedAt',
})

export const uid = () => crypto.randomUUID()

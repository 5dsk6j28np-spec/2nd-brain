import type { CornellContent, FreeContent, Note, PairsContent } from './db'

/** Gesamter Text einer Notiz (für Links und Suche). */
export function noteText(note: Note): string {
  switch (note.template) {
    case 'cornell': {
      const c = note.content as CornellContent
      return [c.cues, c.notes, c.summary].join('\n')
    }
    case 'free':
      return (note.content as FreeContent).text
    case 'vocab':
    case 'definitions':
      return (note.content as PairsContent).pairs.map((p) => `${p.left} ${p.right}`).join('\n')
    default:
      return ''
  }
}

/** Alle [[Verweise]] in einem Text, ohne Doppelte. */
export function extractLinks(text: string): string[] {
  const out: string[] = []
  for (const m of text.matchAll(/\[\[([^[\]\n]+)\]\]/g)) {
    const t = m[1].trim()
    if (t && !out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t)
  }
  return out
}

export function findByTitle(notes: Note[], title: string): Note | undefined {
  const t = title.trim().toLowerCase()
  return notes.find((n) => n.title.trim().toLowerCase() === t)
}

/** Notizen, die auf diese Notiz verweisen. */
export function backlinks(notes: Note[], target: Note): Note[] {
  const t = target.title.trim().toLowerCase()
  if (!t) return []
  return notes.filter((n) => n.id !== target.id && extractLinks(noteText(n)).some((l) => l.toLowerCase() === t))
}

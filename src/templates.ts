import type { CornellContent, FreeContent, Note, NoteTemplate, PairsContent } from './db'

export const TEMPLATES: { id: NoteTemplate; label: string; hint: string }[] = [
  { id: 'cornell', label: 'Cornell', hint: 'Stichworte/Fragen, Notizen, Zusammenfassung' },
  { id: 'vocab', label: 'Vokabeln', hint: 'Wort und Übersetzung, z. B. Englisch, Französisch, Latein' },
  { id: 'definitions', label: 'Begriffe & Formeln', hint: 'Begriff und Erklärung, z. B. Mathe, Bio, Physik' },
  { id: 'free', label: 'Freitext', hint: 'Freie Notiz, z. B. Deutsch, Geschichte, Tagebuch' },
]

export function emptyContent(t: NoteTemplate): Note['content'] {
  switch (t) {
    case 'cornell':
      return { cues: '', notes: '', summary: '' } satisfies CornellContent
    case 'vocab':
    case 'definitions':
      return { pairs: [{ left: '', right: '' }] } satisfies PairsContent
    case 'free':
      return { text: '' } satisfies FreeContent
  }
}

/**
 * Leitet Karteikarten aus einer Notiz ab.
 * Cornell: jede Zeile der Stichwort-Spalte wird eine Frage. Steht "::" in der Zeile,
 * ist der Rest die Antwort, sonst gilt die Zusammenfassung (bzw. die Notizen) als Antwort.
 */
export function cardsFromNote(note: Note): { front: string; back: string }[] {
  if (note.template === 'cornell') {
    const c = note.content as CornellContent
    const cues = c.cues.split('\n').map((l) => l.trim()).filter(Boolean)
    const back = c.summary.trim() || c.notes.trim()
    return cues.map((line) => {
      const [front, ...rest] = line.split('::')
      const answer = rest.join('::').trim()
      return { front: front.trim(), back: answer || back }
    })
  }
  if (note.template === 'vocab' || note.template === 'definitions') {
    return (note.content as PairsContent).pairs
      .filter((p) => p.left.trim() && p.right.trim())
      .map((p) => ({ front: p.left.trim(), back: p.right.trim() }))
  }
  return []
}

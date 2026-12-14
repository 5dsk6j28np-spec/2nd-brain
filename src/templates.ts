import type { CornellContent, DocContent, FreeContent, Note, NoteTemplate, PairsContent } from './db'

export const TEMPLATES: { id: NoteTemplate; label: string; hint: string }[] = [
  { id: 'cornell', label: 'Cornell', hint: 'Stichworte/Fragen, Notizen, Zusammenfassung' },
  { id: 'vocab', label: 'Vokabeln', hint: 'Wort und Übersetzung, z. B. Englisch, Französisch, Latein' },
  { id: 'definitions', label: 'Begriffe & Formeln', hint: 'Begriff und Erklärung, z. B. Mathe, Bio, Physik' },
  { id: 'document', label: 'Arbeitsblatt / PDF', hint: 'PDFs und Fotos, mehrere Seiten hintereinander' },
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
    case 'document':
      return { attachments: [] } satisfies DocContent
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

/** Kurzer Vorschautext einer Notiz. */
export function notePreview(note: Note, max = 160): string {
  let text = ''
  if (note.template === 'cornell') {
    const c = note.content as CornellContent
    text = c.summary || c.notes || c.cues
  } else if (note.template === 'document') {
    const a = (note.content as DocContent).attachments
    text = a.length ? `${a.length} ${a.length === 1 ? 'Datei' : 'Dateien'}: ${a.map((x) => x.name).join(', ')}` : ''
  } else if (note.template === 'free') {
    text = (note.content as FreeContent).text
  } else {
    text = (note.content as PairsContent).pairs.filter((p) => p.left).map((p) => `${p.left} – ${p.right}`).join(' · ')
  }
  text = text.replace(/\s+/g, ' ').trim()
  return text.length > max ? text.slice(0, max - 1) + '…' : text
}

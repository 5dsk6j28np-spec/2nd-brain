import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, uid, type CornellContent, type FreeContent, type Note, type NoteTemplate, type PairsContent } from '../db'
import { newSrsState } from '../srs'
import { TEMPLATES, cardsFromNote, emptyContent } from '../templates'
import { IconBack } from '../icons'

export default function Notes() {
  const [openId, setOpenId] = useState<string | null>(null)
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray())

  const open = notes?.find((n) => n.id === openId)
  if (open) return <NoteEditor key={open.id} note={open} onBack={() => setOpenId(null)} />

  async function create(template: NoteTemplate) {
    const now = Date.now()
    const id = uid()
    await db.notes.add({ id, title: '', subject: '', template, content: emptyContent(template), createdAt: now, updatedAt: now })
    setOpenId(id)
  }

  const bySubject = new Map<string, Note[]>()
  notes?.forEach((n) => {
    const key = n.subject || 'Ohne Fach'
    bySubject.set(key, [...(bySubject.get(key) ?? []), n])
  })

  return (
    <section>
      <h1>Notizen</h1>
      <p className="subtitle">Neue Notiz mit Vorlage beginnen</p>
      <div className="templates">
        {TEMPLATES.map((t) => (
          <button key={t.id} onClick={() => create(t.id)}>
            <strong>+ {t.label}</strong>
            <small>{t.hint}</small>
          </button>
        ))}
      </div>
      {[...bySubject].map(([subject, list]) => (
        <div key={subject}>
          <h2>{subject}</h2>
          <ul className="list">
            {list.map((n) => (
              <li key={n.id} className="click" onClick={() => setOpenId(n.id)}>
                <div className="grow">
                  <span className="title">{n.title || 'Ohne Titel'}</span>
                  <span className="meta">{new Date(n.updatedAt).toLocaleDateString('de-DE')}</span>
                </div>
                <span className="tag">{TEMPLATES.find((t) => t.id === n.template)?.label}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

function NoteEditor({ note: initial, onBack }: { note: Note; onBack: () => void }) {
  // Lokaler Entwurf, damit beim Tippen der Cursor nicht springt; jede Änderung wird sofort gespeichert.
  const [note, setNote] = useState(initial)
  const decks = useLiveQuery(() => db.decks.toArray())
  const [deckId, setDeckId] = useState('')
  const [msg, setMsg] = useState('')

  const save = (patch: Partial<Note>) => {
    const next = { ...note, ...patch, updatedAt: Date.now() }
    setNote(next)
    db.notes.put(next)
  }
  const setContent = (content: Note['content']) => save({ content })

  async function toCards() {
    const items = cardsFromNote(note)
    if (!items.length) return setMsg('Keine Karten gefunden.')
    let target = deckId
    if (!target) {
      target = uid()
      await db.decks.add({ id: target, name: note.title || 'Ohne Titel', subject: note.subject, createdAt: Date.now() })
      setDeckId(target)
    }
    const existing = new Set((await db.cards.where('noteId').equals(note.id).toArray()).map((c) => c.front))
    const fresh = items.filter((i) => !existing.has(i.front))
    await db.cards.bulkAdd(
      fresh.map((i) => ({ id: uid(), deckId: target, noteId: note.id, createdAt: Date.now(), ...i, ...newSrsState() })),
    )
    setMsg(`${fresh.length} neue Karteikarten erstellt.`)
  }

  async function remove() {
    if (!confirm('Notiz löschen?')) return
    await db.notes.delete(note.id)
    onBack()
  }

  return (
    <section>
      <button className="ghost back" onClick={onBack}><IconBack /> Notizen</button>
      <input className="title-input" placeholder="Titel" value={note.title} onChange={(e) => save({ title: e.target.value })} />
      <input className="subject-input" placeholder="Fach hinzufügen" value={note.subject} onChange={(e) => save({ subject: e.target.value })} />

      {note.template === 'cornell' && <CornellEditor c={note.content as CornellContent} set={setContent} />}
      {(note.template === 'vocab' || note.template === 'definitions') && (
        <PairsEditor
          c={note.content as PairsContent}
          set={setContent}
          labels={note.template === 'vocab' ? ['Wort', 'Übersetzung'] : ['Begriff / Formel', 'Erklärung']}
        />
      )}
      {note.template === 'free' && (
        <textarea className="free" value={(note.content as FreeContent).text} onChange={(e) => setContent({ text: e.target.value })} />
      )}

      <div className="row">
        {note.template !== 'free' && (
          <>
            <select value={deckId} onChange={(e) => setDeckId(e.target.value)}>
              <option value="">Neuer Stapel aus Titel</option>
              {decks?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <button className="primary" onClick={toCards}>Karteikarten erstellen</button>
          </>
        )}
        <button className="ghost danger" onClick={remove}>Notiz löschen</button>
      </div>
      {msg && <p className="muted small">{msg}</p>}
    </section>
  )
}

function CornellEditor({ c, set }: { c: CornellContent; set: (c: CornellContent) => void }) {
  return (
    <div className="cornell">
      <label className="cues">
        Stichworte / Fragen
        <textarea
          placeholder={'Eine Frage pro Zeile.\nMit "::" direkt eine Antwort:\nWas ist DNA? :: Träger der Erbinformation'}
          value={c.cues}
          onChange={(e) => set({ ...c, cues: e.target.value })}
        />
      </label>
      <label className="notes">
        Notizen
        <textarea value={c.notes} onChange={(e) => set({ ...c, notes: e.target.value })} />
      </label>
      <label className="summary">
        Zusammenfassung
        <textarea value={c.summary} onChange={(e) => set({ ...c, summary: e.target.value })} />
      </label>
    </div>
  )
}

function PairsEditor({ c, set, labels }: { c: PairsContent; set: (c: PairsContent) => void; labels: [string, string] }) {
  const update = (i: number, key: 'left' | 'right', v: string) =>
    set({ pairs: c.pairs.map((p, j) => (j === i ? { ...p, [key]: v } : p)) })
  return (
    <table className="pairs">
      <thead>
        <tr><th>{labels[0]}</th><th>{labels[1]}</th><th /></tr>
      </thead>
      <tbody>
        {c.pairs.map((p, i) => (
          <tr key={i}>
            <td><input value={p.left} onChange={(e) => update(i, 'left', e.target.value)} /></td>
            <td><input value={p.right} onChange={(e) => update(i, 'right', e.target.value)} /></td>
            <td><button className="ghost" onClick={() => set({ pairs: c.pairs.filter((_, j) => j !== i) })} aria-label="Zeile löschen">✕</button></td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr><td colSpan={3}><button className="ghost" onClick={() => set({ pairs: [...c.pairs, { left: '', right: '' }] })}>+ Zeile</button></td></tr>
      </tfoot>
    </table>
  )
}

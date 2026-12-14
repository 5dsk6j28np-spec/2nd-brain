import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import type { Go } from '../App'
import { notePreview } from '../templates'
import { relativeDay } from '../util'

interface Hit {
  kind: string
  title: string
  sub: string
  open: () => void
}

const norm = (s: string) => s.toLocaleLowerCase('de').normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Suche über Notizen, Karten, Aufgaben, Klausuren und Ordner (⌘K / Strg+K). */
export default function Search({ go, onClose }: { go: Go; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const data = useLiveQuery(async () => ({
    notes: await db.notes.toArray(),
    cards: await db.cards.toArray(),
    decks: await db.decks.toArray(),
    todos: await db.todos.toArray(),
    exams: await db.exams.toArray(),
    folders: await db.folders.toArray(),
  }))

  useEffect(() => input.current?.focus(), [])

  const hits = useMemo<Hit[]>(() => {
    const term = norm(q.trim())
    if (!term || !data) return []
    const match = (...parts: (string | undefined)[]) => parts.some((p) => p && norm(p).includes(term))
    const close = (fn: () => void) => () => {
      fn()
      onClose()
    }
    const deckName = new Map(data.decks.map((d) => [d.id, d.name]))
    const out: Hit[] = []
    data.notes.filter((n) => match(n.title, n.subject, JSON.stringify(n.content))).forEach((n) =>
      out.push({ kind: 'Notiz', title: n.title || 'Ohne Titel', sub: notePreview(n, 90), open: close(() => go('notes', n.id)) }),
    )
    data.folders.filter((f) => match(f.name)).forEach((f) => out.push({ kind: 'Ordner', title: f.name, sub: '', open: close(() => go('notes', `folder:${f.id}`)) }))
    data.decks.filter((d) => match(d.name, d.subject)).forEach((d) => out.push({ kind: 'Stapel', title: d.name, sub: d.subject, open: close(() => go('decks', d.id)) }))
    data.cards.filter((c) => match(c.front, c.back)).forEach((c) =>
      out.push({ kind: 'Karte', title: c.front || 'Bild', sub: `${c.back} · ${deckName.get(c.deckId) ?? ''}`, open: close(() => go('decks', c.deckId)) }),
    )
    data.todos.filter((t) => match(t.title, t.subject)).forEach((t) =>
      out.push({ kind: 'Aufgabe', title: t.title, sub: [t.subject, t.due && relativeDay(t.due), t.done && 'erledigt'].filter(Boolean).join(' · '), open: close(() => go('todos')) }),
    )
    data.exams.filter((x) => match(x.subject, x.title, x.topics)).forEach((x) =>
      out.push({ kind: 'Klausur', title: `${x.subject}: ${x.title}`, sub: relativeDay(x.date), open: close(() => go('todos', 'exams')) }),
    )
    return out.slice(0, 50)
  }, [q, data, go, onClose])

  function key(e: React.KeyboardEvent) {
    if (e.key === 'Escape') onClose()
    if (e.key === 'ArrowDown') setSel((s) => Math.min(s + 1, hits.length - 1))
    if (e.key === 'ArrowUp') setSel((s) => Math.max(s - 1, 0))
    if (e.key === 'Enter') hits[sel]?.open()
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="search" onClick={(e) => e.stopPropagation()}>
        <input
          ref={input}
          placeholder="Suchen in Notizen, Karten, Aufgaben, Klausuren …"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setSel(0)
          }}
          onKeyDown={key}
        />
        {q.trim() && (
          <ul className="results">
            {hits.length ? (
              hits.map((h, i) => (
                <li key={i} className={i === sel ? 'sel' : ''} onClick={h.open} onMouseEnter={() => setSel(i)}>
                  <span className="tag">{h.kind}</span>
                  <div className="grow">
                    <span className="title">{h.title}</span>
                    {h.sub && <span className="meta">{h.sub}</span>}
                  </div>
                </li>
              ))
            ) : (
              <li className="empty">Nichts gefunden.</li>
            )}
          </ul>
        )}
      </div>
    </div>
  )
}

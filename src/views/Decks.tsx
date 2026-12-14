import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, uid, type Deck } from '../db'
import { newSrsState } from '../srs'
import Review from './Review'

export default function Decks() {
  const [openId, setOpenId] = useState<string | null>(null)
  const decks = useLiveQuery(() => db.decks.orderBy('createdAt').toArray())
  const cards = useLiveQuery(() => db.cards.toArray())
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')

  const open = decks?.find((d) => d.id === openId)
  if (open) return <DeckDetail deck={open} onBack={() => setOpenId(null)} />

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await db.decks.add({ id: uid(), name: name.trim(), subject: subject.trim(), createdAt: Date.now() })
    setName('')
  }

  const now = Date.now()
  return (
    <section>
      <h1>Karteikarten</h1>
      <form className="row" onSubmit={add}>
        <input placeholder="Neuer Stapel, z. B. Bio: Genetik" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Fach" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <button className="primary">Anlegen</button>
      </form>
      <ul className="list">
        {decks?.map((d) => {
          const own = cards?.filter((c) => c.deckId === d.id) ?? []
          const due = own.filter((c) => c.due <= now).length
          return (
            <li key={d.id} onClick={() => setOpenId(d.id)}>
              <strong>{d.name}</strong> <span className="muted">{d.subject}</span>
              <span className="pill">{due} fällig · {own.length} Karten</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function DeckDetail({ deck, onBack }: { deck: Deck; onBack: () => void }) {
  const [learning, setLearning] = useState(false)
  const cards = useLiveQuery(() => db.cards.where('deckId').equals(deck.id).toArray(), [deck.id])
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')

  if (learning) return <Review deckId={deck.id} onDone={() => setLearning(false)} />

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!front.trim() || !back.trim()) return
    await db.cards.add({ id: uid(), deckId: deck.id, front: front.trim(), back: back.trim(), createdAt: Date.now(), ...newSrsState() })
    setFront('')
    setBack('')
  }

  async function remove() {
    if (!confirm(`Stapel "${deck.name}" mit allen Karten löschen?`)) return
    await db.cards.where('deckId').equals(deck.id).delete()
    await db.decks.delete(deck.id)
    onBack()
  }

  return (
    <section>
      <button className="link" onClick={onBack}>← Alle Stapel</button>
      <h1>{deck.name}</h1>
      <div className="row">
        <button className="primary" onClick={() => setLearning(true)}>Lernen</button>
        <button className="danger" onClick={remove}>Stapel löschen</button>
      </div>
      <form className="stack" onSubmit={add}>
        <textarea placeholder="Vorderseite (Frage)" value={front} onChange={(e) => setFront(e.target.value)} />
        <textarea placeholder="Rückseite (Antwort)" value={back} onChange={(e) => setBack(e.target.value)} />
        <button className="primary">Karte hinzufügen</button>
      </form>
      <ul className="list">
        {cards?.map((c) => (
          <li key={c.id}>
            <strong>{c.front}</strong>
            <span className="muted"> – {c.back}</span>
            <button className="link" onClick={() => db.cards.delete(c.id)}>Löschen</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

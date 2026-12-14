import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db'
import type { Tab } from '../App'
import Review from './Review'

export default function Today({ go }: { go: (t: Tab) => void }) {
  const [learning, setLearning] = useState(false)
  const due = useLiveQuery(() => db.cards.where('due').belowOrEqual(Date.now()).count(), [learning])
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().limit(5).toArray())

  if (learning) return <Review onDone={() => setLearning(false)} />

  return (
    <section>
      <h1>Heute</h1>
      <div className="card-box">
        <p className="big">{due ?? '…'}</p>
        <p>Karteikarten fällig</p>
        <button className="primary" disabled={!due} onClick={() => setLearning(true)}>
          Alle lernen
        </button>
      </div>
      <h2>Zuletzt bearbeitet</h2>
      {notes?.length ? (
        <ul className="list">
          {notes.map((n) => (
            <li key={n.id} onClick={() => go('notes')}>
              <strong>{n.title || 'Ohne Titel'}</strong> <span className="muted">{n.subject}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Noch keine Notizen.</p>
      )}
    </section>
  )
}

import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '../db'
import type { Tab } from '../App'
import { loadEvents, type CalEvent } from '../calendar'
import { isoDate } from '../util'
import { TodoList } from './Todos'
import Review from './Review'

const dateFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const timeFmt = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' })

function greeting() {
  const h = new Date().getHours()
  return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'
}

export default function Today({ go }: { go: (t: Tab) => void }) {
  const [learning, setLearning] = useState(false)
  const [events, setEvents] = useState<CalEvent[] | null>(null)
  const today = isoDate()
  const due = useLiveQuery(() => db.cards.where('due').belowOrEqual(Date.now()).count(), [learning])
  const todos = useLiveQuery(() => db.todos.filter((t) => !t.done && !!t.due && t.due <= today).toArray(), [today])
  const openTodos = useLiveQuery(() => db.todos.filter((t) => !t.done).count())
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().limit(4).toArray())

  useEffect(() => {
    loadEvents(1).then(setEvents).catch(() => setEvents(null))
  }, [])

  if (learning) return <Review onDone={() => setLearning(false)} />

  return (
    <section>
      <h1>{greeting()}</h1>
      <p className="subtitle">{dateFmt.format(new Date())}</p>

      <div className="tiles">
        <div className={`tile ${due ? 'action' : ''}`} onClick={() => due && setLearning(true)}>
          <div className="value">{due ?? '–'}</div>
          <div className="label">{due ? 'Karten fällig · jetzt lernen' : 'Karten fällig'}</div>
        </div>
        <div className="tile action" onClick={() => go('todos')}>
          <div className="value">{openTodos ?? '–'}</div>
          <div className="label">offene Aufgaben</div>
        </div>
      </div>

      {events && (
        <>
          <h2>Termine heute</h2>
          {events.length ? (
            <ul className="list">
              {events.map((e, i) => (
                <li key={i} className="event">
                  <span className="time">{e.allDay ? 'ganztags' : timeFmt.format(e.start)}</span>
                  <span className="bar" />
                  <div className="grow">
                    <span className="title">{e.title}</span>
                    {e.location && <span className="meta">{e.location}</span>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Keine Termine.</p>
          )}
        </>
      )}

      <h2>Heute fällig</h2>
      {todos?.length ? <TodoList todos={todos} /> : <p className="empty">Nichts fällig.</p>}

      <h2>Zuletzt bearbeitet</h2>
      {notes?.length ? (
        <ul className="list">
          {notes.map((n) => (
            <li key={n.id} className="click" onClick={() => go('notes')}>
              <div className="grow">
                <span className="title">{n.title || 'Ohne Titel'}</span>
                {n.subject && <span className="meta">{n.subject}</span>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Noch keine Notizen.</p>
      )}
    </section>
  )
}

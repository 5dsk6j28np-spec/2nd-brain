import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db, uid } from '../db'
import type { Go } from '../App'
import { loadEvents, type CalEvent } from '../calendar'
import { computeStats } from '../stats'
import { notePreview, TEMPLATES } from '../templates'
import { addDays, isoDate, relativeDay } from '../util'
import { daysUntil } from './Exams'
import Bars from '../components/Bars'
import { TodoList } from './Todos'
import Review from './Review'

const dateFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const timeFmt = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' })
const wdFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short' })

function greeting() {
  const h = new Date().getHours()
  return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'
}

export default function Today({ go }: { go: Go }) {
  const [learning, setLearning] = useState(false)
  const [events, setEvents] = useState<CalEvent[] | null>(null)
  const [quick, setQuick] = useState('')
  const today = isoDate()
  const now = Date.now()

  const cards = useLiveQuery(() => db.cards.toArray(), [learning])
  const decks = useLiveQuery(() => db.decks.toArray())
  const todos = useLiveQuery(() => db.todos.toArray())
  const reviews = useLiveQuery(() => db.reviews.where('at').above(now - 40 * 86400000).toArray(), [learning])
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().limit(4).toArray())
  const exams = useLiveQuery(() => db.exams.where('date').aboveOrEqual(isoDate()).sortBy('date'))

  useEffect(() => {
    loadEvents(7).then(setEvents).catch(() => setEvents(null))
  }, [])

  const stats = useMemo(() => (reviews && cards ? computeStats(reviews, cards) : null), [reviews, cards])
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today])

  if (learning) return <Review onDone={() => setLearning(false)} />

  const due = cards?.filter((c) => c.due <= now) ?? []
  const open = todos?.filter((t) => !t.done) ?? []
  const overdue = open.filter((t) => t.due && t.due < today)
  const dueTodos = open.filter((t) => t.due && t.due <= today).sort((a, b) => a.due!.localeCompare(b.due!))
  const todayEvents = events?.filter((e) => isoDate(e.start) === today || (e.allDay && e.start.getTime() <= now && e.end.getTime() > now)) ?? []
  const deckRows = (decks ?? [])
    .map((d) => ({ deck: d, due: due.filter((c) => c.deckId === d.id).length, total: cards?.filter((c) => c.deckId === d.id).length ?? 0 }))
    .sort((a, b) => b.due - a.due)
    .slice(0, 5)

  async function addQuick(e: React.FormEvent) {
    e.preventDefault()
    if (!quick.trim()) return
    await db.todos.add({ id: uid(), title: quick.trim(), subject: '', due: today, done: false, createdAt: Date.now() })
    setQuick('')
  }

  return (
    <section className="dash">
      <header className="dash-head">
        <div>
          <h1>{greeting()}</h1>
          <p className="subtitle">{dateFmt.format(new Date())}</p>
        </div>
        <form className="quick" onSubmit={addQuick}>
          <input placeholder="Schnell eine Aufgabe für heute …" value={quick} onChange={(e) => setQuick(e.target.value)} />
        </form>
      </header>

      <div className="kpis">
        <div className={`tile ${due.length ? 'action accent' : ''}`} onClick={() => due.length && setLearning(true)}>
          <div className="value">{cards ? due.length : '–'}</div>
          <div className="label">{due.length ? 'Karten fällig · jetzt lernen →' : 'Karten fällig'}</div>
        </div>
        <div className="tile action" onClick={() => go('todos')}>
          <div className="value">{todos ? open.length : '–'}</div>
          <div className="label">{overdue.length ? `offene Aufgaben · ${overdue.length} überfällig` : 'offene Aufgaben'}</div>
        </div>
        <div className="tile action" onClick={() => go('profile')}>
          <div className="value">{stats?.streak ?? '–'}</div>
          <div className="label">Tage Lernserie</div>
        </div>
        <div className="tile action" onClick={() => go('profile')}>
          <div className="value">{stats?.retention == null ? '–' : `${Math.round(stats.retention * 100)} %`}</div>
          <div className="label">richtig · {stats?.today ?? 0} heute gelernt</div>
        </div>
      </div>

      <div className="grid">
        <div className="panel span-8">
          <div className="panel-head"><h3>Diese Woche</h3></div>
          <div className="week">
            {week.map((d) => {
              const dayEvents = events?.filter((e) => isoDate(e.start) === d || (e.allDay && isoDate(e.start) <= d && isoDate(e.end.getTime() - 1) >= d)) ?? []
              const dayTodos = open.filter((t) => t.due === d || (d === today && t.due && t.due < today))
              const [y, m, dd] = d.split('-').map(Number)
              return (
                <div key={d} className={`wk-day ${d === today ? 'today' : ''}`}>
                  <div className="wk-head"><span>{wdFmt.format(new Date(y, m - 1, dd))}</span><strong>{dd}</strong></div>
                  {dayEvents.map((e, i) => (
                    <div key={i} className="wk-item ev" title={e.title}>{e.allDay ? '' : timeFmt.format(e.start) + ' '}{e.title}</div>
                  ))}
                  {dayTodos.map((t) => (
                    <div key={t.id} className={`wk-item td ${t.due! < today ? 'late' : ''}`} title={t.title} onClick={() => go('todos')}>{t.title}</div>
                  ))}
                </div>
              )
            })}
          </div>
        </div>

        <div className="panel span-4">
          <div className="panel-head">
            <h3>Lernen</h3>
            <button className="ghost small" onClick={() => go('decks')}>Alle Stapel</button>
          </div>
          {deckRows.length ? (
            <ul className="mini-list">
              {deckRows.map(({ deck, due, total }) => (
                <li key={deck.id} onClick={() => go('decks', deck.id)}>
                  <div className="grow"><span className="title">{deck.name}</span><span className="meta">{total} Karten</span></div>
                  {due > 0 ? <span className="tag">{due} fällig</span> : <span className="meta">✓</span>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Noch keine Stapel.</p>
          )}
          {stats && <div style={{ marginTop: 16 }}><Bars data={stats.perDay} height={90} /></div>}
        </div>

        <div className="panel span-4">
          <div className="panel-head"><h3>Aufgaben heute</h3><button className="ghost small" onClick={() => go('todos')}>Alle</button></div>
          {dueTodos.length ? <TodoList todos={dueTodos} compact /> : <p className="empty">Nichts fällig. Schön!</p>}
        </div>

        <div className="panel span-4">
          <div className="panel-head"><h3>Termine heute</h3></div>
          {events === null ? (
            <p className="empty">Verbinde deinen Apple Kalender unter Statistik, dann erscheinen hier deine Termine.</p>
          ) : todayEvents.length ? (
            <ul className="mini-list">
              {todayEvents.map((e, i) => (
                <li key={i} className="event">
                  <span className="time">{e.allDay ? 'ganztags' : timeFmt.format(e.start)}</span>
                  <span className="bar" />
                  <div className="grow"><span className="title">{e.title}</span>{e.location && <span className="meta">{e.location}</span>}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Keine Termine heute.</p>
          )}
        </div>

        <div className="panel span-4">
          <div className="panel-head"><h3>Nächste Klausuren</h3><button className="ghost small" onClick={() => go('todos', 'exams')}>Alle</button></div>
          {exams?.length ? (
            <ul className="mini-list">
              {exams.slice(0, 4).map((x) => {
                const d = daysUntil(x.date)
                return (
                  <li key={x.id} onClick={() => go('todos', 'exams')}>
                    <div className={`count-badge ${d <= 3 ? 'soon' : ''}`}><strong>{d}</strong><span>{d === 1 ? 'Tag' : 'Tage'}</span></div>
                    <div className="grow"><span className="title">{x.subject}</span><span className="meta">{x.title} · {relativeDay(x.date)}</span></div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="empty">Keine Klausuren eingetragen.</p>
          )}
        </div>

        <div className="panel span-4">
          <div className="panel-head"><h3>Bald fällig</h3></div>
          {(() => {
            const soon = open.filter((t) => t.due && t.due > today && t.due <= addDays(today, 14)).sort((a, b) => a.due!.localeCompare(b.due!)).slice(0, 6)
            return soon.length ? (
              <ul className="mini-list">
                {soon.map((t) => (
                  <li key={t.id} onClick={() => go('todos')}>
                    <div className="grow"><span className="title">{t.title}</span>{t.subject && <span className="meta">{t.subject}</span>}</div>
                    <span className="tag">{relativeDay(t.due!)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">In den nächsten zwei Wochen ist nichts geplant.</p>
            )
          })()}
        </div>

        <div className="span-8">
          <div className="panel-head" style={{ marginTop: 8 }}><h3>Zuletzt bearbeitet</h3><button className="ghost small" onClick={() => go('notes')}>Alle Notizen</button></div>
          {notes?.length ? (
            <div className="note-grid">
              {notes.map((n) => (
                <article key={n.id} className="note-card" onClick={() => go('notes', n.id)}>
                  <span className="tag">{TEMPLATES.find((t) => t.id === n.template)?.label}</span>
                  <h4>{n.title || 'Ohne Titel'}</h4>
                  <p>{notePreview(n) || 'Leer'}</p>
                  <span className="meta">{[n.subject, new Date(n.updatedAt).toLocaleDateString('de-DE')].filter(Boolean).join(' · ')}</span>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty">Noch keine Notizen.</p>
          )}
        </div>
      </div>
    </section>
  )
}

import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, uid, type Exam } from '../db'
import { IconTrash } from '../icons'
import { addDays, isoDate, relativeDay } from '../util'

/** Lern-Aufgaben vor einer Klausur: so viele Tage vorher. */
export const PREP_DAYS = [7, 3, 1]

export function daysUntil(iso: string, today = isoDate()): number {
  const [y1, m1, d1] = today.split('-').map(Number)
  const [y2, m2, d2] = iso.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

export function countdownLabel(days: number) {
  if (days === 0) return 'heute'
  if (days === 1) return 'morgen'
  if (days < 0) return `vor ${-days} ${days === -1 ? 'Tag' : 'Tagen'}`
  return `in ${days} Tagen`
}

export default function Exams() {
  const exams = useLiveQuery(() => db.exams.orderBy('date').toArray())
  const [form, setForm] = useState({ subject: '', title: '', date: '', time: '', room: '', topics: '' })
  const [prep, setPrep] = useState(true)
  const today = isoDate()

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!form.subject.trim() || !form.date) return
    const exam: Exam = { id: uid(), ...form, subject: form.subject.trim(), title: form.title.trim() || 'Klausur', createdAt: Date.now() }
    await db.exams.add(exam)
    if (prep) {
      const tasks = PREP_DAYS.map((n) => ({ n, due: addDays(form.date, -n) })).filter((t) => t.due >= today)
      await db.todos.bulkAdd(
        tasks.map(({ n, due }) => ({
          id: uid(),
          title: n === 1 ? `${exam.subject}: Letzte Wiederholung vor der ${exam.title}` : `${exam.subject}: Für ${exam.title} lernen (noch ${n} Tage)`,
          subject: exam.subject,
          due,
          done: false,
          createdAt: Date.now(),
        })),
      )
    }
    setForm({ subject: '', title: '', date: '', time: '', room: '', topics: '' })
  }

  const upcoming = (exams ?? []).filter((x) => x.date >= today)
  const past = (exams ?? []).filter((x) => x.date < today).reverse()
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })

  return (
    <div className="two-col">
      <div>
        {upcoming.length ? (
          <div className="exam-grid">
            {upcoming.map((x) => {
              const d = daysUntil(x.date, today)
              return (
                <article key={x.id} className={`exam-card ${d <= 3 ? 'soon' : ''}`}>
                  <div className="exam-count"><span className="value">{d}</span><span className="label">{d === 1 ? 'Tag' : 'Tage'}</span></div>
                  <div className="grow">
                    <span className="meta">{x.subject}</span>
                    <h4>{x.title}</h4>
                    <span className="meta">{relativeDay(x.date)}{x.time ? `, ${x.time} Uhr` : ''}{x.room ? ` · ${x.room}` : ''}</span>
                    {x.topics && <p className="topics">{x.topics}</p>}
                  </div>
                  <button className="ghost" onClick={() => db.exams.delete(x.id)} aria-label="Löschen"><IconTrash /></button>
                </article>
              )
            })}
          </div>
        ) : (
          <p className="empty">Keine anstehenden Klausuren. Trag rechts die nächste ein.</p>
        )}
        {past.length > 0 && (
          <>
            <h2>Vergangen</h2>
            <ul className="list">
              {past.map((x) => (
                <li key={x.id}>
                  <div className="grow"><span className="title">{x.subject}: {x.title}</span><span className="meta">{new Date(x.date).toLocaleDateString('de-DE')}</span></div>
                  <button className="ghost" onClick={() => db.exams.delete(x.id)} aria-label="Löschen"><IconTrash /></button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <aside className="side">
        <form className="panel stack" onSubmit={add}>
          <div className="panel-head"><h3>Neue Klausur</h3></div>
          <input placeholder="Fach, z. B. Biologie" value={form.subject} onChange={set('subject')} />
          <input placeholder="Titel, z. B. 2. Klausur Q1" value={form.title} onChange={set('title')} />
          <div className="row" style={{ margin: 0 }}>
            <input type="date" value={form.date} onChange={set('date')} aria-label="Datum" />
            <input type="time" value={form.time} onChange={set('time')} aria-label="Uhrzeit" style={{ maxWidth: 130 }} />
          </div>
          <input placeholder="Raum (optional)" value={form.room} onChange={set('room')} />
          <textarea placeholder="Themen, z. B. Genetik, Proteinbiosynthese" value={form.topics} onChange={set('topics')} />
          <label className="check"><input type="checkbox" checked={prep} onChange={(e) => setPrep(e.target.checked)} /> Lern-Aufgaben 7, 3 und 1 Tag vorher anlegen</label>
          <div><button className="primary" disabled={!form.subject.trim() || !form.date}>Eintragen</button></div>
        </form>
      </aside>
    </div>
  )
}

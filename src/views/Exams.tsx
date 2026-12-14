import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, uid, type Exam } from '../db'
import { IconTrash } from '../icons'
import { addDays, isoDate, relativeDay } from '../util'
import { parseTopics, planStudy } from '../plan'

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

  const todos = useLiveQuery(() => db.todos.filter((t) => !!t.examId).toArray())

  /** Legt den Lernplan (oder ohne Themen: Erinnerungen 7/3/1 Tage vorher) als Aufgaben an. */
  async function createPlan(exam: Exam) {
    const topics = parseTopics(exam.topics)
    const items = topics.length
      ? planStudy(topics, today, exam.date).map((p) => ({ due: p.due, title: `${exam.subject}: ${p.title}` }))
      : PREP_DAYS.map((n) => ({ due: addDays(exam.date, -n), title: n === 1 ? `${exam.subject}: Letzte Wiederholung vor der ${exam.title}` : `${exam.subject}: Für ${exam.title} lernen (noch ${n} Tage)` })).filter((t) => t.due >= today)
    await db.todos.bulkAdd(items.map((i) => ({ id: uid(), ...i, subject: exam.subject, examId: exam.id, done: false, createdAt: Date.now() })))
  }

  async function replan(exam: Exam) {
    const open = (todos ?? []).filter((t) => t.examId === exam.id && !t.done)
    await db.todos.bulkDelete(open.map((t) => t.id))
    await createPlan(exam)
  }

  async function removeExam(exam: Exam) {
    const open = (todos ?? []).filter((t) => t.examId === exam.id && !t.done)
    if (!confirm(`Klausur „${exam.subject}: ${exam.title}“ löschen?${open.length ? ` Die ${open.length} offenen Lernplan-Aufgaben werden ebenfalls gelöscht.` : ''}`)) return
    await db.todos.bulkDelete(open.map((t) => t.id))
    await db.exams.delete(exam.id)
  }

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!form.subject.trim() || !form.date) return
    const exam: Exam = { id: uid(), ...form, subject: form.subject.trim(), title: form.title.trim() || 'Klausur', createdAt: Date.now() }
    await db.exams.add(exam)
    if (prep) await createPlan(exam)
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
                    <PlanView exam={x} todos={(todos ?? []).filter((t) => t.examId === x.id)} onReplan={() => replan(x)} />
                  </div>
                  <button className="ghost" onClick={() => removeExam(x)} aria-label="Löschen"><IconTrash /></button>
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
                  <button className="ghost" onClick={() => removeExam(x)} aria-label="Löschen"><IconTrash /></button>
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
          <textarea placeholder="Themen, durch Komma oder Zeile getrennt, z. B. Genetik, Proteinbiosynthese, Meiose" value={form.topics} onChange={set('topics')} />
          <label className="check"><input type="checkbox" checked={prep} onChange={(e) => setPrep(e.target.checked)} /> {parseTopics(form.topics).length ? `Lernplan erstellen: ${parseTopics(form.topics).length} Themen auf die Tage bis zur Klausur verteilen` : 'Lern-Erinnerungen 7, 3 und 1 Tag vorher (mit Themen: Lernplan)'}</label>
          <div><button className="primary" disabled={!form.subject.trim() || !form.date}>Eintragen</button></div>
        </form>
      </aside>
    </div>
  )
}

function PlanView({ exam, todos, onReplan }: { exam: Exam; todos: import('../db').Todo[]; onReplan: () => void }) {
  const [open, setOpen] = useState(false)
  if (!todos.length) return <div><button className="ghost small" style={{ padding: '4px 0' }} onClick={onReplan}>+ Lernplan erstellen</button></div>
  const done = todos.filter((t) => t.done).length
  const sorted = [...todos].sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''))
  return (
    <div className="plan">
      <button className="ghost small plan-toggle" onClick={() => setOpen(!open)}>
        Lernplan · {done}/{todos.length} erledigt {open ? '▴' : '▾'}
      </button>
      <div className="plan-bar"><div style={{ width: `${(done / todos.length) * 100}%` }} /></div>
      {open && (
        <>
          <ul className="plan-list">
            {sorted.map((t) => (
              <li key={t.id}>
                <input type="checkbox" checked={t.done} onChange={() => db.todos.update(t.id, { done: !t.done })} aria-label="Erledigt" />
                <span className="meta">{t.due ? relativeDay(t.due) : ''}</span>
                <span style={t.done ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>{t.title.replace(`${exam.subject}: `, '')}</span>
              </li>
            ))}
          </ul>
          <button className="ghost small" style={{ padding: '4px 0' }} onClick={onReplan}>Offene Aufgaben ab heute neu verteilen</button>
        </>
      )}
    </div>
  )
}

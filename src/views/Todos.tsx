import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, uid, type Todo } from '../db'
import { IconTrash } from '../icons'
import { isoDate, relativeDay } from '../util'
import MonthCalendar from '../components/MonthCalendar'

export default function Todos() {
  const todos = useLiveQuery(() => db.todos.toArray())
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [subject, setSubject] = useState('')
  const [showDone, setShowDone] = useState(false)
  const [picked, setPicked] = useState<string>()

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    await db.todos.add({ id: uid(), title: title.trim(), subject: subject.trim(), due: due || undefined, done: false, createdAt: Date.now() })
    setTitle('')
  }

  const today = isoDate()
  const open = (todos ?? []).filter((t) => !t.done).sort(byDue)
  const done = (todos ?? []).filter((t) => t.done).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  const groups: [string, Todo[]][] = [
    ['Überfällig', open.filter((t) => t.due && t.due < today)],
    ['Heute', open.filter((t) => t.due === today)],
    ['Demnächst', open.filter((t) => t.due && t.due > today)],
    ['Ohne Datum', open.filter((t) => !t.due)],
  ]

  const marks = new Map<string, number>()
  open.forEach((t) => t.due && marks.set(t.due, (marks.get(t.due) ?? 0) + 1))
  const bySubject = new Map<string, number>()
  open.forEach((t) => bySubject.set(t.subject || 'Ohne Fach', (bySubject.get(t.subject || 'Ohne Fach') ?? 0) + 1))
  const pickedTodos = picked ? (todos ?? []).filter((t) => t.due === picked) : []

  return (
    <div className="two-col">
      <div>
      <form className="panel stack" onSubmit={add}>
        <input placeholder="Neue Aufgabe, z. B. Mathe-Hausaufgabe S. 42" value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="row" style={{ margin: 0 }}>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Fällig am" />
          <input placeholder="Fach (optional)" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <button className="primary">Hinzufügen</button>
        </div>
      </form>

      {groups.map(([label, list]) =>
        list.length ? (
          <div key={label}>
            <h2>{label}</h2>
            <TodoList todos={list} />
          </div>
        ) : null,
      )}

      {done.length > 0 && (
        <>
          <h2>
            <button className="ghost" style={{ padding: 0, font: 'inherit', letterSpacing: 'inherit' }} onClick={() => setShowDone(!showDone)}>
              Erledigt ({done.length}) {showDone ? '▴' : '▾'}
            </button>
          </h2>
          {showDone && <TodoList todos={done} />}
        </>
      )}
      {!open.length && !done.length && <p className="empty" style={{ marginTop: 24 }}>Noch keine Aufgaben. Leg oben deine erste an.</p>}
      </div>

      <aside className="side">
        <div className="panel">
          <MonthCalendar
            marks={marks}
            selected={picked}
            onSelect={(d) => {
              setPicked(d === picked ? undefined : d)
              setDue(d)
            }}
          />
          {picked && (
            <div style={{ marginTop: 12 }}>
              <p className="meta" style={{ margin: '0 0 8px' }}>{relativeDay(picked)}: {pickedTodos.length ? `${pickedTodos.length} Aufgaben` : 'nichts geplant'}</p>
              {pickedTodos.length > 0 && <TodoList todos={pickedTodos} compact />}
            </div>
          )}
        </div>
        {bySubject.size > 0 && (
          <div className="panel">
            <div className="panel-head"><h3>Nach Fach</h3></div>
            <ul className="mini-list">
              {[...bySubject].sort((a, b) => b[1] - a[1]).map(([s, n]) => (
                <li key={s}><div className="grow"><span className="title">{s}</span></div><span className="meta">{n}</span></li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  )
}

function byDue(a: Todo, b: Todo) {
  return (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.createdAt - b.createdAt
}

export function TodoList({ todos, compact }: { todos: Todo[]; compact?: boolean }) {
  const today = isoDate()
  return (
    <ul className={compact ? 'mini-list' : 'list'}>
      {todos.map((t) => (
        <li key={t.id}>
          <input type="checkbox" checked={t.done} onChange={() => db.todos.update(t.id, { done: !t.done })} aria-label="Erledigt" />
          <div className="grow">
            <span className="title" style={t.done ? { textDecoration: 'line-through', color: 'var(--muted)' } : undefined}>{t.title}</span>
            {t.subject && <span className="meta">{t.subject}</span>}
          </div>
          {t.due && <span className={`tag ${!t.done && t.due < today ? 'overdue' : ''}`}>{relativeDay(t.due)}</span>}
          {!compact && <button className="ghost" onClick={() => db.todos.delete(t.id)} aria-label="Löschen"><IconTrash /></button>}
        </li>
      ))}
    </ul>
  )
}

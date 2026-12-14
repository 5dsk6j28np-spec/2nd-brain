import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db'
import { isoDate } from '../util'
import Todos from './Todos'
import Exams from './Exams'

export default function Planner({ initial = 'todos' }: { initial?: 'todos' | 'exams' }) {
  const [view, setView] = useState(initial)
  const today = isoDate()
  const open = useLiveQuery(() => db.todos.filter((t) => !t.done).count())
  const exams = useLiveQuery(() => db.exams.where('date').aboveOrEqual(today).count(), [today])
  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Planer</h1>
          <p className="subtitle">{open ?? 0} offene Aufgaben · {exams ?? 0} anstehende Klausuren</p>
        </div>
        <div className="segmented">
          <button className={view === 'todos' ? 'on' : ''} onClick={() => setView('todos')}>Aufgaben</button>
          <button className={view === 'exams' ? 'on' : ''} onClick={() => setView('exams')}>Klausuren</button>
        </div>
      </div>
      {view === 'todos' ? <Todos /> : <Exams />}
    </section>
  )
}

import { useState } from 'react'
import { isoDate } from '../util'

const monthFmt = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' })
const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

/** Monatsübersicht; markiert Tage mit Einträgen und meldet Klicks. */
export default function MonthCalendar({ marks, selected, onSelect }: { marks: Map<string, number>; selected?: string; onSelect?: (iso: string) => void }) {
  const [offset, setOffset] = useState(0)
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  const startPad = (first.getDay() + 6) % 7
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const today = isoDate()
  const cells = [...Array(startPad).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => isoDate(new Date(first.getFullYear(), first.getMonth(), i + 1)))]

  return (
    <div className="month">
      <div className="month-head">
        <button className="ghost" onClick={() => setOffset(offset - 1)} aria-label="Vorheriger Monat">‹</button>
        <span>{monthFmt.format(first)}</span>
        <button className="ghost" onClick={() => setOffset(offset + 1)} aria-label="Nächster Monat">›</button>
      </div>
      <div className="month-grid">
        {WEEKDAYS.map((w) => <span key={w} className="wd">{w}</span>)}
        {cells.map((iso, i) =>
          iso ? (
            <button
              key={iso}
              className={`d ${iso === today ? 'today' : ''} ${iso === selected ? 'sel' : ''}`}
              onClick={() => onSelect?.(iso)}
            >
              {Number(iso.slice(8))}
              {marks.get(iso) ? <i /> : null}
            </button>
          ) : (
            <span key={`p${i}`} />
          ),
        )}
      </div>
    </div>
  )
}

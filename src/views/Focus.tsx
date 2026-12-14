import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, uid } from '../db'
import { isoDate } from '../util'

const KEY = 'focus.active'
const DURATIONS = [15, 25, 50, 90]
const timeFmt = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' })

interface Active {
  subject: string
  minutes: number
  startedAt: number
}

function loadActive(): Active | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

function chime() {
  try {
    const ctx = new AudioContext()
    ;[660, 880].forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.25)
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.25 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.25 + 0.6)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + i * 0.25)
      o.stop(ctx.currentTime + i * 0.25 + 0.7)
    })
  } catch {
    /* ohne Ton */
  }
}

/** Punkt und Richtung auf der Flugroute (quadratische Kurve M40 170 Q300 -70 560 170), t von 0 bis 1. */
function arcPoint(t: number) {
  const [p0, c, p1] = [[40, 170], [300, -70], [560, 170]]
  const x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t ** 2 * p1[0]
  const y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t ** 2 * p1[1]
  const dx = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0])
  const dy = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1])
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI }
}

export default function Focus() {
  const [active, setActive] = useState<Active | null>(loadActive)
  const [now, setNow] = useState(Date.now())
  const [subject, setSubject] = useState('')
  const [minutes, setMinutes] = useState(25)
  const [landed, setLanded] = useState<Active | null>(null)
  const sessions = useLiveQuery(() => db.focus.orderBy('startedAt').reverse().toArray())
  const subjects = useLiveQuery(async () => {
    const all = [...(await db.decks.toArray()).map((d) => d.subject), ...(await db.exams.toArray()).map((x) => x.subject), ...(await db.focus.toArray()).map((f) => f.subject)]
    return [...new Set(all.filter(Boolean))].sort()
  })

  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [active])

  const end = active ? active.startedAt + active.minutes * 60000 : 0
  const remaining = active ? Math.max(0, end - now) : 0

  useEffect(() => {
    if (active && remaining === 0) {
      db.focus.add({ id: uid(), subject: active.subject, minutes: active.minutes, startedAt: active.startedAt, completed: true })
      localStorage.removeItem(KEY)
      setLanded(active)
      setActive(null)
      chime()
    }
  }, [active, remaining])

  function start() {
    const a = { subject: subject.trim() || 'Freies Lernen', minutes, startedAt: Date.now() }
    localStorage.setItem(KEY, JSON.stringify(a))
    setNow(Date.now())
    setLanded(null)
    setActive(a)
  }

  async function abort() {
    if (!active) return
    const done = Math.floor((Date.now() - active.startedAt) / 60000)
    if (done >= 1) await db.focus.add({ id: uid(), subject: active.subject, minutes: done, startedAt: active.startedAt, completed: false })
    localStorage.removeItem(KEY)
    setActive(null)
  }

  const progress = active ? 1 - remaining / (active.minutes * 60000) : landed ? 1 : 0
  const plane = arcPoint(progress)
  const mm = String(Math.floor(remaining / 60000)).padStart(2, '0')
  const ss = String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')

  const today = isoDate()
  const todayMin = (sessions ?? []).filter((s) => isoDate(s.startedAt) === today).reduce((a, s) => a + s.minutes, 0)
  const weekMin = (sessions ?? []).filter((s) => s.startedAt > Date.now() - 7 * 86400000).reduce((a, s) => a + s.minutes, 0)
  const perSubject = new Map<string, number>()
  ;(sessions ?? []).filter((s) => s.startedAt > Date.now() - 30 * 86400000).forEach((s) => perSubject.set(s.subject, (perSubject.get(s.subject) ?? 0) + s.minutes))
  const maxSubject = Math.max(1, ...perSubject.values())
  const hm = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`)

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Fokus</h1>
          <p className="subtitle">Wähle ein Ziel, starte und bleib dran, bis du gelandet bist.</p>
        </div>
      </div>

      <div className="two-col">
        <div className="panel flight">
          <div className="route-labels">
            <div><span className="meta">Abflug</span><strong>{active || landed ? timeFmt.format((active ?? landed)!.startedAt) : '––:––'}</strong></div>
            <div style={{ textAlign: 'right' }}><span className="meta">Ankunft</span><strong>{active ? timeFmt.format(end) : landed ? timeFmt.format(landed.startedAt + landed.minutes * 60000) : '––:––'}</strong></div>
          </div>
          <svg viewBox="0 0 600 200" className="route" aria-hidden="true">
            <path d="M40 170 Q300 -70 560 170" fill="none" stroke="var(--line)" strokeWidth="2" strokeDasharray="2 8" strokeLinecap="round" />
            <circle cx="40" cy="170" r="6" fill="var(--ink)" />
            <circle cx="560" cy="170" r="6" fill="none" stroke="var(--ink)" strokeWidth="2" />
            <g transform={`translate(${plane.x} ${plane.y}) rotate(${plane.angle})`}>
              <path d="M14 0 L-6 -3 L-12 -12 L-16 -12 L-11 -3 L-18 -2 L-21 -7 L-24 -7 L-21 0 L-24 7 L-21 7 L-18 2 L-11 3 L-16 12 L-12 12 L-6 3 Z" fill="var(--accent)" />
            </g>
          </svg>
          <div className="destination">
            <span className="meta">{active || landed ? 'Ziel' : 'Wohin geht die Reise?'}</span>
            <strong>{(active ?? landed)?.subject ?? (subject || '…')}</strong>
          </div>

          {active ? (
            <>
              <div className="clock">{mm}:{ss}</div>
              <div style={{ textAlign: 'center' }}><button onClick={abort}>Flug abbrechen</button></div>
            </>
          ) : landed ? (
            <>
              <div className="clock small-clock">Gelandet · {landed.minutes} min Fokus</div>
              <div style={{ textAlign: 'center' }}><button className="primary" onClick={() => setLanded(null)}>Neuer Flug</button></div>
            </>
          ) : (
            <div className="stack" style={{ maxWidth: 420, margin: '8px auto 0' }}>
              <input list="focus-subjects" placeholder="Fach oder Thema, z. B. Mathe – Analysis" value={subject} onChange={(e) => setSubject(e.target.value)} />
              <datalist id="focus-subjects">{subjects?.map((s) => <option key={s} value={s} />)}</datalist>
              <div className="segmented full">
                {DURATIONS.map((d) => (
                  <button key={d} className={minutes === d ? 'on' : ''} onClick={() => setMinutes(d)}>{d} min</button>
                ))}
              </div>
              <button className="primary" onClick={start}>Abflug</button>
            </div>
          )}
        </div>

        <aside className="side">
          <div className="tiles two">
            <div className="tile"><div className="value">{hm(todayMin)}</div><div className="label">heute</div></div>
            <div className="tile"><div className="value">{hm(weekMin)}</div><div className="label">letzte 7 Tage</div></div>
          </div>
          <div className="panel">
            <div className="panel-head"><h3>Lernzeit pro Fach (30 Tage)</h3></div>
            {perSubject.size ? (
              <div className="hbars">
                {[...perSubject].sort((a, b) => b[1] - a[1]).map(([s, m]) => (
                  <div key={s} className="hbar">
                    <span className="hbar-label">{s}</span>
                    <div className="hbar-track"><div style={{ width: `${(m / maxSubject) * 100}%` }} /></div>
                    <span className="meta">{hm(m)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty">Noch keine Flüge.</p>
            )}
          </div>
          <div className="panel">
            <div className="panel-head"><h3>Flugbuch</h3></div>
            {sessions?.length ? (
              <ul className="mini-list">
                {sessions.slice(0, 8).map((s) => (
                  <li key={s.id}>
                    <div className="grow"><span className="title">{s.subject}</span><span className="meta">{new Date(s.startedAt).toLocaleDateString('de-DE')} · {timeFmt.format(s.startedAt)}</span></div>
                    <span className={`tag ${s.completed ? '' : 'overdue'}`}>{s.minutes} min{s.completed ? '' : ' · abgebrochen'}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">Hier erscheinen deine Lerneinheiten.</p>
            )}
          </div>
        </aside>
      </div>
    </section>
  )
}

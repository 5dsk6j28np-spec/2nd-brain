import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { db } from '../db'
import { computeStats } from '../stats'
import { feedUrl, getCalendarSettings, setIcalUrl, type CalendarSettings } from '../calendar'
import { describeSyncError } from '../sync'
import Account from './Account'

const dayFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'narrow' })
const longFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })

export default function Profile() {
  const [session, setSession] = useState<Session | null>(null)
  return (
    <section>
      <h1>Statistik</h1>
      <p className="subtitle">Dein Lernfortschritt</p>
      <Stats />
      {session && <Calendar />}
      <Account onSession={setSession} />
    </section>
  )
}

function Stats() {
  const reviews = useLiveQuery(() => db.reviews.toArray())
  const cards = useLiveQuery(() => db.cards.toArray())
  if (!reviews || !cards) return null
  const s = computeStats(reviews, cards)
  const max = Math.max(1, ...s.perDay.map((d) => d.count))
  const total = cards.length || 1
  const parts = [
    { key: 'new', label: 'Neu', value: s.cards.new, color: 'var(--line)' },
    { key: 'learning', label: 'Lernend', value: s.cards.learning, color: 'var(--hard)' },
    { key: 'mature', label: 'Gefestigt', value: s.cards.mature, color: 'var(--accent)' },
  ]

  return (
    <>
      <div className="tiles">
        <div className="tile"><div className="value">{s.today}</div><div className="label">heute wiederholt</div></div>
        <div className="tile"><div className="value">{s.streak}</div><div className="label">{s.streak === 1 ? 'Tag in Folge' : 'Tage in Folge'}</div></div>
        <div className="tile"><div className="value">{s.retention === null ? '–' : `${Math.round(s.retention * 100)} %`}</div><div className="label">richtig (30 Tage)</div></div>
      </div>

      <h2>Letzte 14 Tage</h2>
      <div className="panel">
        <div className="chart" role="img" aria-label="Wiederholungen pro Tag">
          {s.perDay.map((d) => {
            const [y, m, day] = d.day.split('-').map(Number)
            const date = new Date(y, m - 1, day)
            return (
              <div className="col" key={d.day}>
                <span className="tip">{longFmt.format(date)}: {d.count}</span>
                <div className={`bar ${d.count ? '' : 'zero'}`} style={{ height: `${(d.count / max) * 100}%` }} />
                <span className="day">{dayFmt.format(date)}</span>
              </div>
            )
          })}
        </div>
      </div>

      <h2>Karten ({cards.length})</h2>
      <div className="panel">
        <div className="split">
          {parts.map((p) => p.value > 0 && <div key={p.key} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />)}
        </div>
        <div className="legend">
          {parts.map((p) => <span key={p.key} style={{ ['--c' as string]: p.color }}>{p.label} {p.value}</span>)}
        </div>
      </div>
    </>
  )
}

function Calendar() {
  const [settings, setSettings] = useState<CalendarSettings | null>(null)
  const [url, setUrl] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    getCalendarSettings()
      .then((s) => {
        setSettings(s)
        setUrl(s?.ical_url ?? '')
      })
      .catch((e) => setMsg(describeSyncError(e)))
  }, [])

  async function save() {
    try {
      await setIcalUrl(url.trim() || null)
      setMsg(url.trim() ? 'Gespeichert. Die Termine erscheinen unter „Heute“.' : 'Kalender entfernt.')
    } catch (e) {
      setMsg(describeSyncError(e))
    }
  }

  return (
    <>
      <h2>Apple Kalender</h2>
      <div className="panel stack">
        {settings ? (
          <>
            <div>
              <strong>Termine in der App anzeigen</strong>
              <p className="muted small">Im Kalender auf dem Mac: Rechtsklick auf den Kalender → „Kalender teilen“ → „Öffentlicher Kalender“, dann den Link hier einfügen.</p>
            </div>
            <div className="row" style={{ margin: 0 }}>
              <input placeholder="webcal://p…-caldav.icloud.com/published/…" value={url} onChange={(e) => setUrl(e.target.value)} />
              <button className="primary" onClick={save}>Speichern</button>
            </div>
            <div style={{ marginTop: 12 }}>
              <strong>Aufgaben im Apple Kalender</strong>
              <p className="muted small">Tippe auf iPhone, iPad oder Mac auf „Abonnieren“. Aufgaben mit Datum erscheinen dann als ganztägige Termine und werden etwa stündlich aktualisiert.</p>
            </div>
            <div className="row" style={{ margin: 0 }}>
              <a href={feedUrl(settings.feed_token)}><button>Abonnieren</button></a>
              <button className="ghost" onClick={() => navigator.clipboard.writeText(feedUrl(settings.feed_token)).then(() => setMsg('Link kopiert.'))}>Link kopieren</button>
            </div>
          </>
        ) : (
          !msg && <p className="muted small">Lädt …</p>
        )}
        {msg && <p className="muted small">{msg}</p>}
      </div>
    </>
  )
}

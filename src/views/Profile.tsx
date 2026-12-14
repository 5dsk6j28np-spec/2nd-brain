import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { db } from '../db'
import { computeStats } from '../stats'
import { feedUrl, getCalendarSettings, setIcalUrl, type CalendarSettings } from '../calendar'
import { describeSyncError } from '../sync'
import Account from './Account'
import Bars from '../components/Bars'

export default function Profile() {
  const [session, setSession] = useState<Session | null>(null)
  return (
    <section>
      <h1>Statistik</h1>
      <p className="subtitle">Dein Lernfortschritt und Einstellungen</p>
      <Stats />
      <div className="grid" style={{ marginTop: 8 }}>
        <div className="span-6"><Account onSession={setSession} /></div>
        {session && <div className="span-6"><Calendar /></div>}
      </div>
    </section>
  )
}

function Stats() {
  const reviews = useLiveQuery(() => db.reviews.toArray())
  const cards = useLiveQuery(() => db.cards.toArray())
  const decks = useLiveQuery(() => db.decks.toArray())
  const focus = useLiveQuery(() => db.focus.toArray())
  if (!reviews || !cards || !decks || !focus) return null
  const s = computeStats(reviews, cards, 30)
  const total = cards.length || 1
  const parts = [
    { key: 'new', label: 'Neu', value: s.cards.new, color: 'var(--line)' },
    { key: 'learning', label: 'Lernend', value: s.cards.learning, color: 'var(--hard)' },
    { key: 'mature', label: 'Gefestigt', value: s.cards.mature, color: 'var(--accent)' },
  ]
  const week = focus.filter((f) => f.startedAt > Date.now() - 7 * 86400000).reduce((a, f) => a + f.minutes, 0)
  const now = Date.now()

  return (
    <>
      <div className="kpis">
        <div className="tile"><div className="value">{s.today}</div><div className="label">heute wiederholt</div></div>
        <div className="tile"><div className="value">{s.streak}</div><div className="label">{s.streak === 1 ? 'Tag in Folge' : 'Tage in Folge'}</div></div>
        <div className="tile"><div className="value">{s.retention === null ? '–' : `${Math.round(s.retention * 100)} %`}</div><div className="label">richtig (30 Tage)</div></div>
        <div className="tile"><div className="value">{week >= 60 ? `${Math.floor(week / 60)}h ${week % 60}` : week}<span className="unit">{week >= 60 ? '' : ' min'}</span></div><div className="label">Fokuszeit (7 Tage)</div></div>
      </div>

      <div className="grid">
        <div className="panel span-8">
          <div className="panel-head"><h3>Wiederholungen, letzte 30 Tage</h3></div>
          <Bars data={s.perDay} height={180} />
        </div>
        <div className="panel span-4">
          <div className="panel-head"><h3>Karten ({cards.length})</h3></div>
          <div className="big-number">{Math.round((s.cards.mature / total) * 100)} %<span className="meta"> gefestigt</span></div>
          <div className="split">
            {parts.map((p) => p.value > 0 && <div key={p.key} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />)}
          </div>
          <div className="legend">
            {parts.map((p) => <span key={p.key} style={{ ['--c' as string]: p.color }}>{p.label} {p.value}</span>)}
          </div>
        </div>
        {decks.length > 0 && (
          <div className="panel span-12">
            <div className="panel-head"><h3>Stapel</h3></div>
            <table className="table">
              <thead><tr><th>Stapel</th><th>Fach</th><th className="num">Karten</th><th className="num">Fällig</th><th className="num">Gefestigt</th></tr></thead>
              <tbody>
                {decks.map((d) => {
                  const own = cards.filter((c) => c.deckId === d.id)
                  const mature = own.filter((c) => c.interval >= 21).length
                  return (
                    <tr key={d.id}>
                      <td>{d.name}</td><td className="muted">{d.subject}</td><td className="num">{own.length}</td>
                      <td className="num">{own.filter((c) => c.due <= now).length}</td>
                      <td className="num">{own.length ? Math.round((mature / own.length) * 100) : 0} %</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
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

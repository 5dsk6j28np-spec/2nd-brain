import ICAL from 'ical.js'
import { supabase } from './supabase'

export interface CalEvent {
  title: string
  start: Date
  end: Date
  allDay: boolean
  location?: string
}

const FUNCTION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/calendar`
const CACHE = 'calendar.ics'

export interface CalendarSettings {
  feed_token: string
  ical_url: string | null
}

/** Liest (und legt beim ersten Mal an) die Kalendereinstellungen des angemeldeten Nutzers. */
export async function getCalendarSettings(): Promise<CalendarSettings | null> {
  if (!supabase) return null
  const { data: session } = await supabase.auth.getSession()
  if (!session.session) return null
  const { data, error } = await supabase.from('calendar_settings').select('feed_token, ical_url').maybeSingle()
  if (error) throw error
  if (data) return data
  const created = await supabase.from('calendar_settings').insert({}).select('feed_token, ical_url').single()
  if (created.error) throw created.error
  return created.data
}

export async function setIcalUrl(url: string | null) {
  if (!supabase) return
  const { data: session } = await supabase.auth.getSession()
  const { error } = await supabase.from('calendar_settings').update({ ical_url: url }).eq('user_id', session.session!.user.id)
  if (error) throw error
  localStorage.removeItem(CACHE)
}

/** Adresse, die der Apple Kalender abonnieren kann. */
export function feedUrl(token: string) {
  return `${FUNCTION_URL}?feed=${token}`.replace(/^https:/, 'webcal:')
}

/** Holt den iCloud-Kalender über die Supabase-Funktion; offline gilt die letzte Kopie. */
async function fetchIcs(): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  if (!data.session) return null
  try {
    const res = await fetch(FUNCTION_URL, {
      headers: { Authorization: `Bearer ${data.session.access_token}`, apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
    })
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`Kalender: ${res.status}`)
    const text = await res.text()
    localStorage.setItem(CACHE, text)
    return text
  } catch (e) {
    const cached = localStorage.getItem(CACHE)
    if (cached) return cached
    throw e
  }
}

/** Termine von heute 0 Uhr bis `days` Tage später; null, wenn kein Kalender verbunden ist. */
export async function loadEvents(days = 1): Promise<CalEvent[] | null> {
  const text = await fetchIcs()
  return text ? eventsInRange(text, days) : null
}

export function eventsInRange(text: string, days: number, now = new Date()): CalEvent[] {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days)
  const comp = new ICAL.Component(ICAL.parse(text))
  const out: CalEvent[] = []

  for (const ve of comp.getAllSubcomponents('vevent')) {
    const ev = new ICAL.Event(ve)
    if (ev.isRecurrenceException()) continue
    const push = (start: ICAL.Time, end: ICAL.Time, item: ICAL.Event) => {
      const s = start.toJSDate()
      const e = end.toJSDate()
      if (e > from && s < to) out.push({ title: item.summary, start: s, end: e, allDay: start.isDate, location: item.location || undefined })
    }
    if (ev.isRecurring()) {
      const it = ev.iterator()
      for (let next = it.next(), n = 0; next && n < 5000; next = it.next(), n++) {
        if (next.toJSDate() >= to) break
        const d = ev.getOccurrenceDetails(next)
        push(d.startDate, d.endDate, d.item)
      }
    } else {
      push(ev.startDate, ev.endDate, ev)
    }
  }
  return out.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.getTime() - b.start.getTime())
}

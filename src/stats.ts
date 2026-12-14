import type { Card, ReviewLog } from './db'
import { addDays, isoDate } from './util'

export interface Stats {
  today: number
  streak: number
  /** Anteil richtiger Antworten der letzten 30 Tage (0–1), null ohne Daten. */
  retention: number | null
  /** Wiederholungen pro Tag, älteste zuerst. */
  perDay: { day: string; count: number }[]
  cards: { new: number; learning: number; mature: number }
}

export function computeStats(reviews: ReviewLog[], cards: Card[], days = 14, now = Date.now()): Stats {
  const today = isoDate(now)
  const byDay = new Map<string, number>()
  for (const r of reviews) {
    const d = isoDate(r.at)
    byDay.set(d, (byDay.get(d) ?? 0) + 1)
  }

  // Serie: Tage in Folge mit mindestens einer Wiederholung. Heute zählt mit, muss aber noch nicht erledigt sein.
  let streak = 0
  let day = byDay.has(today) ? today : addDays(today, -1)
  while (byDay.has(day)) {
    streak++
    day = addDays(day, -1)
  }

  const since = now - 30 * 24 * 60 * 60 * 1000
  const recent = reviews.filter((r) => r.at >= since)
  const retention = recent.length ? recent.filter((r) => r.rating !== 'again').length / recent.length : null

  const perDay = Array.from({ length: days }, (_, i) => {
    const d = addDays(today, i - days + 1)
    return { day: d, count: byDay.get(d) ?? 0 }
  })

  const counts = { new: 0, learning: 0, mature: 0 }
  for (const c of cards) {
    if (c.reps === 0 && c.interval === 0) counts.new++
    else if (c.interval >= 21) counts.mature++
    else counts.learning++
  }

  return { today: byDay.get(today) ?? 0, streak, retention, perDay, cards: counts }
}

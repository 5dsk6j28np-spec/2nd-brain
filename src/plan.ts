import { addDays } from './util'

export interface PlanItem {
  due: string
  title: string
}

/** Themen aus Freitext: getrennt durch Zeilen, Kommas oder Semikolons. */
export function parseTopics(text: string): string[] {
  return text.split(/[\n,;]+/).map((t) => t.trim()).filter(Boolean)
}

/**
 * Verteilt die Themen gleichmäßig auf die Tage vor der Klausur (höchstens 14 Tage).
 * Der letzte Tag vor der Klausur ist für die Gesamtwiederholung reserviert.
 */
export function planStudy(topics: string[], today: string, exam: string, maxDays = 14): PlanItem[] {
  const start = [today, addDays(exam, -maxDays)].sort()[1]
  const days: string[] = []
  for (let d = start; d < exam; d = addDays(d, 1)) days.push(d)
  if (!days.length) return []
  const last = days[days.length - 1]
  const rest = days.slice(0, -1)
  if (!topics.length) return [{ due: last, title: 'Gesamtwiederholung' }]
  if (!rest.length) return [{ due: last, title: `Wiederholen: ${topics.join(', ')}` }]

  const items: PlanItem[] = []
  if (topics.length <= rest.length) {
    topics.forEach((t, i) => items.push({ due: rest[Math.floor((i * rest.length) / topics.length)], title: t }))
  } else {
    // Mehr Themen als Tage: Themen in Gruppen zusammenfassen.
    rest.forEach((day, i) => {
      const from = Math.floor((i * topics.length) / rest.length)
      const to = Math.floor(((i + 1) * topics.length) / rest.length)
      items.push({ due: day, title: topics.slice(from, to).join(', ') })
    })
  }
  items.push({ due: last, title: 'Gesamtwiederholung' })
  return items
}

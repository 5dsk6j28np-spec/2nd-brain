// Wiederholungsplan nach dem SM-2-Verfahren, auf dem auch Anki aufbaut.
export type Rating = 'again' | 'hard' | 'good' | 'easy'

export interface SrsState {
  /** Abstand bis zur nächsten Wiederholung in Tagen (0 = neu/gerade falsch). */
  interval: number
  /** Leichtigkeitsfaktor, startet bei 2.5, minimal 1.3. */
  ease: number
  /** Anzahl richtiger Wiederholungen in Folge. */
  reps: number
  /** Zeitpunkt der nächsten Fälligkeit (ms seit 1970). */
  due: number
}

const DAY = 24 * 60 * 60 * 1000
const MIN_EASE = 1.3

export function newSrsState(now = Date.now()): SrsState {
  return { interval: 0, ease: 2.5, reps: 0, due: now }
}

export function review(state: SrsState, rating: Rating, now = Date.now()): SrsState {
  let { interval, ease, reps } = state

  if (rating === 'again') {
    // Falsch: Karte kommt in 10 Minuten wieder, Fortschritt wird zurückgesetzt.
    return { interval: 0, ease: Math.max(MIN_EASE, ease - 0.2), reps: 0, due: now + 10 * 60 * 1000 }
  }

  if (rating === 'hard') ease = Math.max(MIN_EASE, ease - 0.15)
  if (rating === 'easy') ease = ease + 0.15

  if (reps === 0) {
    interval = rating === 'easy' ? 4 : 1
  } else if (reps === 1) {
    interval = rating === 'hard' ? 3 : rating === 'easy' ? 8 : 6
  } else {
    const factor = rating === 'hard' ? 1.2 : rating === 'easy' ? ease * 1.3 : ease
    interval = Math.max(interval + 1, Math.round(interval * factor))
  }

  return { interval, ease, reps: reps + 1, due: now + interval * DAY }
}

/** Kurze Vorschau, wann die Karte bei dieser Bewertung wiederkommt. */
export function previewLabel(state: SrsState, rating: Rating): string {
  const next = review(state, rating, 0)
  if (next.interval === 0) return '10 Min'
  return next.interval === 1 ? '1 Tag' : `${next.interval} Tage`
}

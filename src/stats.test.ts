import { describe, expect, it } from 'vitest'
import { computeStats } from './stats'
import type { ReviewLog } from './db'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()
const log = (t: number, rating: ReviewLog['rating'] = 'good'): ReviewLog => ({ id: String(t) + rating, cardId: 'c', rating, at: t })

describe('computeStats', () => {
  const now = at(2026, 12, 14, 18)

  it('zählt die Serie über Tage in Folge', () => {
    const s = computeStats([log(at(2026, 12, 12)), log(at(2026, 12, 13)), log(at(2026, 12, 14))], [], 14, now)
    expect(s.streak).toBe(3)
    expect(s.today).toBe(1)
  })

  it('Serie bleibt bestehen, wenn heute noch nicht gelernt wurde', () => {
    const s = computeStats([log(at(2026, 12, 12)), log(at(2026, 12, 13))], [], 14, now)
    expect(s.streak).toBe(2)
  })

  it('berechnet die Trefferquote', () => {
    const s = computeStats([log(at(2026, 12, 14), 'again'), log(at(2026, 12, 14, 13)), log(at(2026, 12, 14, 14)), log(at(2026, 12, 14, 15))], [], 14, now)
    expect(s.retention).toBe(0.75)
    expect(s.perDay.at(-1)).toEqual({ day: '2026-12-14', count: 4 })
    expect(s.perDay).toHaveLength(14)
  })
})

import { describe, expect, it } from 'vitest'
import { countdownLabel, daysUntil } from './views/Exams'

describe('Klausuren-Countdown', () => {
  it('zählt Tage über Monatsgrenzen', () => {
    expect(daysUntil('2027-01-05', '2026-12-14')).toBe(22)
    expect(daysUntil('2026-12-14', '2026-12-14')).toBe(0)
  })
  it('beschriftet', () => {
    expect(countdownLabel(0)).toBe('heute')
    expect(countdownLabel(1)).toBe('morgen')
    expect(countdownLabel(5)).toBe('in 5 Tagen')
  })
})

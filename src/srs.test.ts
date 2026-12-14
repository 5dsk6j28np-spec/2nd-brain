import { describe, expect, it } from 'vitest'
import { newSrsState, review } from './srs'

const DAY = 24 * 60 * 60 * 1000

describe('review', () => {
  it('neue Karte mit "gut" kommt morgen wieder', () => {
    const s = review(newSrsState(0), 'good', 0)
    expect(s.interval).toBe(1)
    expect(s.due).toBe(DAY)
  })

  it('Abstände wachsen bei "gut"', () => {
    let s = newSrsState(0)
    const intervals: number[] = []
    for (let i = 0; i < 4; i++) {
      s = review(s, 'good', 0)
      intervals.push(s.interval)
    }
    expect(intervals).toEqual([1, 6, 15, 38])
  })

  it('"nochmal" setzt zurück und senkt die Leichtigkeit', () => {
    let s = review(review(newSrsState(0), 'good', 0), 'good', 0)
    s = review(s, 'again', 0)
    expect(s.reps).toBe(0)
    expect(s.interval).toBe(0)
    expect(s.ease).toBeCloseTo(2.3)
  })

  it('Leichtigkeit fällt nie unter 1.3', () => {
    let s = newSrsState(0)
    for (let i = 0; i < 20; i++) s = review(s, 'again', 0)
    expect(s.ease).toBe(1.3)
  })
})

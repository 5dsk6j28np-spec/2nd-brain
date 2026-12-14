import { describe, expect, it } from 'vitest'
import { parseTopics, planStudy } from './plan'

describe('planStudy', () => {
  it('verteilt wenige Themen gleichmäßig und reserviert den letzten Tag', () => {
    const p = planStudy(['Genetik', 'Zellbiologie'], '2026-12-14', '2026-12-21')
    expect(p).toEqual([
      { due: '2026-12-14', title: 'Genetik' },
      { due: '2026-12-17', title: 'Zellbiologie' },
      { due: '2026-12-20', title: 'Gesamtwiederholung' },
    ])
  })
  it('fasst Themen zusammen, wenn es mehr Themen als Tage gibt', () => {
    const p = planStudy(['A', 'B', 'C', 'D', 'E'], '2026-12-14', '2026-12-17')
    expect(p.map((x) => x.title)).toEqual(['A, B', 'C, D, E', 'Gesamtwiederholung'])
  })
  it('beginnt höchstens 14 Tage vorher und plant nichts für vergangene Klausuren', () => {
    expect(planStudy(['A'], '2026-12-01', '2027-02-01')[0].due).toBe('2027-01-18')
    expect(planStudy(['A'], '2026-12-14', '2026-12-14')).toEqual([])
  })
  it('liest Themen aus Freitext', () => {
    expect(parseTopics('Genetik, Proteinbiosynthese\nMeiose;')).toEqual(['Genetik', 'Proteinbiosynthese', 'Meiose'])
  })
})

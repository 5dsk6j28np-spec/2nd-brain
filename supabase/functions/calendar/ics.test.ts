import { describe, expect, it } from 'vitest'
import { buildIcs } from './index'

describe('buildIcs', () => {
  it('macht aus offenen Aufgaben mit Datum ganztägige Termine', () => {
    const ics = buildIcs(
      [
        { id: 'a', data: { title: 'Bio lernen, Kapitel 3; dann Pause', subject: 'Bio', due: '2026-12-31' } },
        { id: 'b', data: { title: 'erledigt', due: '2026-12-15', done: true } },
        { id: 'c', data: { title: 'ohne Datum' } },
      ],
      new Date('2026-12-14T10:00:00Z'),
    )
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101')
    expect(ics).toContain('SUMMARY:Bio lernen\\, Kapitel 3\; dann Pause')
    expect(ics).toContain('DTSTAMP:20261214T100000Z')
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
  })
})

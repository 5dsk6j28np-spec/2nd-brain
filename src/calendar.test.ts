import { describe, expect, it } from 'vitest'
import { eventsInRange } from './calendar'

const ics = [
  'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:test',
  'BEGIN:VEVENT', 'UID:1', 'DTSTAMP:20261201T000000Z', 'DTSTART:20261214T080000', 'DTEND:20261214T093000', 'SUMMARY:Mathe', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:2', 'DTSTAMP:20261201T000000Z', 'DTSTART:20261207T140000', 'DTEND:20261207T150000', 'RRULE:FREQ=WEEKLY', 'SUMMARY:Klavier', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:3', 'DTSTAMP:20261201T000000Z', 'DTSTART;VALUE=DATE:20261214', 'DTEND;VALUE=DATE:20261215', 'SUMMARY:Geburtstag', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:4', 'DTSTAMP:20261201T000000Z', 'DTSTART:20261215T080000', 'DTEND:20261215T090000', 'SUMMARY:Morgen', 'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n')

describe('eventsInRange', () => {
  it('findet heutige Termine inkl. Wiederholungen, ganztägige zuerst', () => {
    const ev = eventsInRange(ics, 1, new Date(2026, 11, 14, 7))
    expect(ev.map((e) => e.title)).toEqual(['Geburtstag', 'Mathe', 'Klavier'])
    expect(ev[0].allDay).toBe(true)
  })
})

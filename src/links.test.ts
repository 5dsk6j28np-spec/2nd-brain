import { describe, expect, it } from 'vitest'
import { backlinks, extractLinks } from './links'
import type { Note } from './db'

const note = (id: string, title: string, text: string): Note => ({ id, title, subject: '', template: 'free', content: { text }, createdAt: 0, updatedAt: 0 })

describe('Verknüpfte Notizen', () => {
  it('findet [[Verweise]] ohne Doppelte', () => {
    expect(extractLinks('Siehe [[Genetik]] und [[ Meiose ]], nochmal [[genetik]]. [[]] zählt nicht')).toEqual(['Genetik', 'Meiose'])
  })
  it('findet Rückverweise unabhängig von Groß-/Kleinschreibung', () => {
    const a = note('a', 'Genetik', '')
    const b = note('b', 'Meiose', 'Grundlagen in [[genetik]]')
    const c = note('c', 'Mitose', 'nichts')
    expect(backlinks([a, b, c], a).map((n) => n.id)).toEqual(['b'])
  })
})

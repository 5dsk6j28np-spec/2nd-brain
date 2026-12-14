import { describe, expect, it } from 'vitest'
import { pairsFromText } from './ocr'

describe('pairsFromText', () => {
  it('erkennt typische Lernzettel-Zeilen', () => {
    const text = 'Mitose – Zellteilung\nthe cell = die Zelle\nDNA: Träger der Erbinformation\nWas ist ein Gen? :: Abschnitt der DNA\nÜberschrift ohne Trenner\n'
    expect(pairsFromText(text)).toEqual([
      { front: 'Mitose', back: 'Zellteilung' },
      { front: 'the cell', back: 'die Zelle' },
      { front: 'DNA', back: 'Träger der Erbinformation' },
      { front: 'Was ist ein Gen?', back: 'Abschnitt der DNA' },
    ])
  })
})

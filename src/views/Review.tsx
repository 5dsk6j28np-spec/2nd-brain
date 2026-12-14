import { useEffect, useState } from 'react'
import { db, type Card } from '../db'
import { previewLabel, review, type Rating } from '../srs'

const BUTTONS: { rating: Rating; label: string }[] = [
  { rating: 'again', label: 'Nochmal' },
  { rating: 'hard', label: 'Schwer' },
  { rating: 'good', label: 'Gut' },
  { rating: 'easy', label: 'Einfach' },
]

/** Lernsitzung: alle fälligen Karten, optional nur aus einem Stapel. */
export default function Review({ deckId, onDone }: { deckId?: string; onDone: () => void }) {
  const [card, setCard] = useState<Card | null | undefined>(undefined)
  const [shown, setShown] = useState(false)

  async function next() {
    const now = Date.now()
    const due = await db.cards.where('due').belowOrEqual(now).sortBy('due')
    setCard(due.find((c) => !deckId || c.deckId === deckId) ?? null)
    setShown(false)
  }

  useEffect(() => {
    next()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckId])

  async function rate(r: Rating) {
    if (!card) return
    await db.cards.update(card.id, review(card, r))
    next()
  }

  if (card === undefined) return <p>Lädt …</p>
  if (card === null)
    return (
      <section className="card-box">
        <p className="big">🎉</p>
        <p>Für heute alles gelernt.</p>
        <button onClick={onDone}>Zurück</button>
      </section>
    )

  return (
    <section>
      <button className="link" onClick={onDone}>← Beenden</button>
      <div className="flashcard" onClick={() => setShown(true)}>
        <div className="front">{card.front}</div>
        {shown ? <div className="back">{card.back}</div> : <p className="muted">Tippen zum Aufdecken</p>}
      </div>
      {shown && (
        <div className="ratings">
          {BUTTONS.map((b) => (
            <button key={b.rating} className={b.rating} onClick={() => rate(b.rating)}>
              {b.label}
              <small>{previewLabel(card, b.rating)}</small>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

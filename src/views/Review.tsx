import { useEffect, useState } from 'react'
import { db, uid, type Card } from '../db'
import { IconBack } from '../icons'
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
  const [done, setDone] = useState(0)
  const [total, setTotal] = useState(0)

  async function next() {
    const due = (await db.cards.where('due').belowOrEqual(Date.now()).sortBy('due')).filter((c) => !deckId || c.deckId === deckId)
    setTotal((t) => Math.max(t, due.length))
    setCard(due[0] ?? null)
    setShown(false)
  }

  useEffect(() => {
    next()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckId])

  async function rate(r: Rating) {
    if (!card) return
    await db.transaction('rw', db.cards, db.reviews, async () => {
      await db.cards.update(card.id, review(card, r))
      await db.reviews.add({ id: uid(), cardId: card.id, rating: r, at: Date.now() })
    })
    if (r !== 'again') setDone((d) => d + 1)
    next()
  }

  if (card === undefined) return <p className="muted">Lädt …</p>

  return (
    <section>
      <button className="ghost back" onClick={onDone}><IconBack /> Beenden</button>
      {card === null ? (
        <div className="flashcard" style={{ cursor: 'default' }}>
          <div className="front">Geschafft.</div>
          <div className="back">{done ? `${done} Karten gelernt. ` : ''}Für jetzt ist nichts mehr fällig.</div>
          <button onClick={onDone}>Zurück</button>
        </div>
      ) : (
        <>
          <div className="progress"><div style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
          <div className="flashcard" onClick={() => setShown(true)}>
            {card.frontImage && <img src={card.frontImage} alt="" />}
            <div className="front">{card.front}</div>
            {shown ? (
              <>
                <div className="divider" />
                {card.backImage && <img src={card.backImage} alt="" />}
                <div className="back">{card.back}</div>
              </>
            ) : (
              <p className="muted small">Tippen zum Aufdecken</p>
            )}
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
        </>
      )}
    </section>
  )
}

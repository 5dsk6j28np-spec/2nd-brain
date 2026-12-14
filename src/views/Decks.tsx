import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, uid, type Deck } from '../db'
import { IconBack, IconImage, IconTrash } from '../icons'
import { newSrsState } from '../srs'
import { imageToDataUrl } from '../util'
import Review from './Review'
import PhotoCards from '../components/PhotoCards'

export default function Decks({ initialId }: { initialId?: string }) {
  const [openId, setOpenId] = useState<string | null>(initialId ?? null)
  const decks = useLiveQuery(() => db.decks.orderBy('createdAt').toArray())
  const cards = useLiveQuery(() => db.cards.toArray())
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')

  const open = decks?.find((d) => d.id === openId)
  if (open) return <DeckDetail deck={open} onBack={() => setOpenId(null)} />

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    await db.decks.add({ id: uid(), name: name.trim(), subject: subject.trim(), createdAt: Date.now() })
    setName('')
  }

  const now = Date.now()
  const totalDue = cards?.filter((c) => c.due <= now).length ?? 0
  return (
    <section>
      <h1>Karten</h1>
      <p className="subtitle">{totalDue ? `${totalDue} Karten fällig` : 'Heute ist nichts mehr fällig.'}</p>
      <form className="row" onSubmit={add}>
        <input placeholder="Neuer Stapel, z. B. Genetik" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Fach" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <button className="primary">Anlegen</button>
      </form>
      {decks?.length ? (
        <div className="deck-grid">
          {decks.map((d) => {
            const own = cards?.filter((c) => c.deckId === d.id) ?? []
            const due = own.filter((c) => c.due <= now).length
            const mature = own.filter((c) => c.interval >= 21).length
            const learning = own.filter((c) => c.reps > 0 && c.interval < 21).length
            return (
              <article key={d.id} className="deck-card" onClick={() => setOpenId(d.id)}>
                <div className="deck-top">
                  <span className="meta">{d.subject || 'Ohne Fach'}</span>
                  {due > 0 && <span className="tag">{due} fällig</span>}
                </div>
                <h4>{d.name}</h4>
                <div className="split thin">
                  {own.length > 0 && (
                    <>
                      <div style={{ width: `${(mature / own.length) * 100}%`, background: 'var(--accent)' }} />
                      <div style={{ width: `${(learning / own.length) * 100}%`, background: 'var(--hard)' }} />
                    </>
                  )}
                </div>
                <span className="meta">{own.length} Karten · {own.length ? Math.round((mature / own.length) * 100) : 0} % gefestigt</span>
              </article>
            )
          })}
        </div>
      ) : (
        <p className="empty">Noch keine Stapel. Leg oben einen an oder erstelle Karten aus einer Notiz.</p>
      )}
    </section>
  )
}

function ImagePicker({ value, onChange, label }: { value?: string; onChange: (v?: string) => void; label: string }) {
  return (
    <div className="image-field">
      {value && <img src={value} alt="" />}
      <label className="file">
        <button type="button" className="icon"><IconImage /> {value ? 'Ändern' : label}</button>
        <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && onChange(await imageToDataUrl(e.target.files[0]))} />
      </label>
      {value && <button type="button" className="ghost" onClick={() => onChange(undefined)}>Entfernen</button>}
    </div>
  )
}

function DeckDetail({ deck, onBack }: { deck: Deck; onBack: () => void }) {
  const [learning, setLearning] = useState(false)
  const cards = useLiveQuery(() => db.cards.where('deckId').equals(deck.id).toArray(), [deck.id])
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [frontImage, setFrontImage] = useState<string>()
  const [backImage, setBackImage] = useState<string>()
  const [photo, setPhoto] = useState(false)
  const [notice, setNotice] = useState('')

  if (learning) return <Review deckId={deck.id} onDone={() => setLearning(false)} />

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!(front.trim() || frontImage) || !(back.trim() || backImage)) return
    await db.cards.add({ id: uid(), deckId: deck.id, front: front.trim(), back: back.trim(), frontImage, backImage, createdAt: Date.now(), ...newSrsState() })
    setFront('')
    setBack('')
    setFrontImage(undefined)
    setBackImage(undefined)
  }

  async function remove() {
    if (!confirm(`Stapel „${deck.name}“ mit allen Karten löschen?`)) return
    await db.cards.where('deckId').equals(deck.id).delete()
    await db.decks.delete(deck.id)
    onBack()
  }

  const due = cards?.filter((c) => c.due <= Date.now()).length ?? 0
  return (
    <section>
      <button className="ghost back" onClick={onBack}><IconBack /> Stapel</button>
      <h1>{deck.name}</h1>
      <p className="subtitle">{[deck.subject, `${cards?.length ?? 0} Karten`, `${due} fällig`].filter(Boolean).join(' · ')}</p>
      <div className="row">
        <button className="primary" disabled={!due} onClick={() => setLearning(true)}>Lernen</button>
        <button onClick={() => setPhoto(!photo)}>📷 Karten aus Foto</button>
        <button className="ghost danger" onClick={remove}>Stapel löschen</button>
      </div>
      {notice && <p className="muted small">{notice}</p>}
      {photo && <PhotoCards deckId={deck.id} onDone={(m) => { setPhoto(false); setNotice(m) }} />}

      <div className="two-col even">
      <div>
      <h2>Neue Karte</h2>
      <form className="panel stack sticky" onSubmit={add}>
        <textarea placeholder="Vorderseite" value={front} onChange={(e) => setFront(e.target.value)} />
        <ImagePicker value={frontImage} onChange={setFrontImage} label="Bild vorne" />
        <textarea placeholder="Rückseite" value={back} onChange={(e) => setBack(e.target.value)} />
        <ImagePicker value={backImage} onChange={setBackImage} label="Bild hinten" />
        <div><button className="primary">Karte hinzufügen</button></div>
      </form>
      </div>
      <div>

      <h2>Karten</h2>
      {cards?.length ? (
        <ul className="list">
          {cards.map((c) => (
            <li key={c.id}>
              {(c.frontImage || c.backImage) && <img className="thumb" src={c.frontImage || c.backImage} alt="" />}
              <div className="grow">
                <span className="title">{c.front || 'Bild'}</span>
                <span className="meta">{c.back}</span>
              </div>
              <button className="ghost" onClick={() => db.cards.delete(c.id)} aria-label="Löschen"><IconTrash /></button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Noch keine Karten.</p>
      )}
      </div>
      </div>
    </section>
  )
}

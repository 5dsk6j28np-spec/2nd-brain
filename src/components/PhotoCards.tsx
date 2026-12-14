import { useEffect, useRef, useState } from 'react'
import { db, uid } from '../db'
import { newSrsState } from '../srs'
import { pairsFromText, recognize } from '../ocr'

interface Rect {
  x: number
  y: number
  w: number
  h: number
}

async function loadImage(file: File, max = 1400): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return c
}

/** Bild mit verdeckten Bereichen: `hide` wird gefüllt, `mark` (Antwort) wird umrandet. */
function occlusion(src: HTMLCanvasElement, rects: Rect[], target: number, reveal: boolean): string {
  const c = document.createElement('canvas')
  const scale = Math.min(1, 1000 / Math.max(src.width, src.height))
  c.width = Math.round(src.width * scale)
  c.height = Math.round(src.height * scale)
  const ctx = c.getContext('2d')!
  ctx.drawImage(src, 0, 0, c.width, c.height)
  rects.forEach((r, i) => {
    const [x, y, w, h] = [r.x * c.width, r.y * c.height, r.w * c.width, r.h * c.height]
    if (i === target && reveal) {
      ctx.strokeStyle = '#b4534b'
      ctx.lineWidth = Math.max(3, c.width / 250)
      ctx.strokeRect(x, y, w, h)
      return
    }
    ctx.fillStyle = i === target ? '#b4534b' : '#8a9b82'
    ctx.fillRect(x, y, w, h)
    if (i === target) {
      ctx.fillStyle = '#fff'
      ctx.font = `bold ${Math.max(14, Math.min(h * 0.7, 48))}px system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('?', x + w / 2, y + h / 2)
    }
  })
  return c.toDataURL('image/jpeg', 0.8)
}

/** Karteikarten aus einem Foto: Bereiche verdecken (wie Anki „Image Occlusion“) oder Text erkennen. */
export default function PhotoCards({ deckId, onDone }: { deckId: string; onDone: (msg: string) => void }) {
  const [img, setImg] = useState<HTMLCanvasElement | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<'occlusion' | 'ocr'>('occlusion')
  const [rects, setRects] = useState<Rect[]>([])
  const [draft, setDraft] = useState<Rect | null>(null)
  const [hint, setHint] = useState('Was ist verdeckt?')
  const [text, setText] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const preview = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (img && preview.current) preview.current.src = img.toDataURL('image/jpeg', 0.85)
  }, [img])

  async function pick(f: File | undefined) {
    if (!f) return
    setFile(f)
    setRects([])
    setText('')
    setImg(await loadImage(f))
  }

  const rel = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) }
  }
  function down(e: React.PointerEvent) {
    e.preventDefault()
    box.current!.setPointerCapture(e.pointerId)
    start.current = rel(e)
  }
  function move(e: React.PointerEvent) {
    if (!start.current) return
    const p = rel(e)
    const s = start.current
    setDraft({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) })
  }
  function up() {
    if (draft && draft.w > 0.01 && draft.h > 0.01) setRects([...rects, draft])
    setDraft(null)
    start.current = null
  }

  async function runOcr() {
    if (!file) return
    setError('')
    setProgress(0)
    try {
      setText((await recognize(file, setProgress)).trim())
    } catch (e) {
      setError(`Texterkennung fehlgeschlagen: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setProgress(null)
    }
  }

  async function create() {
    const now = Date.now()
    if (mode === 'occlusion' && img) {
      const cards = rects.map((_, i) => ({
        id: uid(), deckId, front: hint.trim(), back: '', createdAt: now + i,
        frontImage: occlusion(img, rects, i, false), backImage: occlusion(img, rects, i, true), ...newSrsState(),
      }))
      await db.cards.bulkAdd(cards)
      onDone(`${cards.length} Karten aus dem Foto erstellt.`)
    } else {
      const pairs = pairsFromText(text)
      await db.cards.bulkAdd(pairs.map((p, i) => ({ id: uid(), deckId, ...p, createdAt: now + i, ...newSrsState() })))
      onDone(`${pairs.length} Karten aus dem Text erstellt.`)
    }
  }

  const pairs = mode === 'ocr' ? pairsFromText(text) : []
  const count = mode === 'occlusion' ? rects.length : pairs.length

  return (
    <div className="panel stack photo-cards">
      <div className="panel-head">
        <h3>Karten aus Foto</h3>
        <div className="segmented">
          <button className={mode === 'occlusion' ? 'on' : ''} onClick={() => setMode('occlusion')}>Bereiche verdecken</button>
          <button className={mode === 'ocr' ? 'on' : ''} onClick={() => setMode('ocr')}>Text erkennen</button>
        </div>
      </div>
      <label className="file">
        <button type="button">{img ? 'Anderes Foto wählen' : 'Foto aufnehmen oder wählen'}</button>
        <input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />
      </label>

      {img && mode === 'occlusion' && (
        <>
          <p className="meta">Zieh Rechtecke über Begriffe, die abgefragt werden sollen. Jedes Rechteck wird eine Karte.</p>
          <div ref={box} className="occl" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <img ref={preview} alt="Lernzettel" draggable={false} />
            {[...rects, ...(draft ? [draft] : [])].map((r, i) => (
              <div key={i} className={`occl-rect ${i >= rects.length ? 'draft' : ''}`} style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}>
                {i < rects.length && <button onPointerDown={(e) => e.stopPropagation()} onClick={() => setRects(rects.filter((_, j) => j !== i))} aria-label="Entfernen">✕</button>}
              </div>
            ))}
          </div>
          <input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Frage auf der Vorderseite" />
        </>
      )}

      {img && mode === 'ocr' && (
        <>
          <div className="row" style={{ margin: 0 }}>
            <button onClick={runOcr} disabled={progress !== null}>{progress !== null ? `Erkenne Text … ${Math.round(progress * 100)} %` : 'Text erkennen'}</button>
            <span className="meta">Läuft auf deinem Gerät. Beim ersten Mal werden ca. 5 MB geladen.</span>
          </div>
          {error && <p className="muted small">{error}</p>}
          <textarea
            className="ocr-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'Erkannter Text erscheint hier. Eine Karte pro Zeile, z. B.\nMitose – Zellteilung\nthe cell = die Zelle\nWas ist DNA? :: Träger der Erbinformation'}
          />
          {pairs.length > 0 && (
            <ul className="mini-list">
              {pairs.slice(0, 6).map((p, i) => <li key={i}><div className="grow"><span className="title">{p.front}</span><span className="meta">{p.back}</span></div></li>)}
              {pairs.length > 6 && <li className="meta">… und {pairs.length - 6} weitere</li>}
            </ul>
          )}
        </>
      )}

      <div className="row" style={{ margin: 0 }}>
        <button className="primary" disabled={!count} onClick={create}>{count ? `${count} Karten erstellen` : 'Karten erstellen'}</button>
        <button className="ghost" onClick={() => onDone('')}>Abbrechen</button>
      </div>
    </div>
  )
}

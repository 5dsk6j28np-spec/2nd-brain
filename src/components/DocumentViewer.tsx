import { useEffect, useState } from 'react'
import type { Attachment, DocContent, Stroke } from '../db'
import { addFiles, formatSize, getFile, removeFiles } from '../files'
import { describeSyncError } from '../sync'
import InkLayer, { MARKER_COLORS, PEN_COLORS, type InkTool } from './InkLayer'

type PdfJs = typeof import('pdfjs-dist')
let pdfjsPromise: Promise<PdfJs> | null = null

/** pdf.js erst laden, wenn wirklich ein PDF angezeigt wird. */
function loadPdfJs(): Promise<PdfJs> {
  pdfjsPromise ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default
    return pdfjs
  })
  return pdfjsPromise
}

/** Rendert alle Seiten eines PDFs zu Bildern (Breite 1400 px, scharf auch auf Retina). */
async function renderPdf(blob: Blob): Promise<string[]> {
  const pdfjs = await loadPdfJs()
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
  const urls: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const viewport = page.getViewport({ scale: 1400 / page.getViewport({ scale: 1 }).width })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise
    const png = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'))
    urls.push(URL.createObjectURL(png))
  }
  return urls
}

interface InkProps {
  tool: InkTool
  drawing: boolean
  onInk: (a: Attachment, page: number, strokes: Stroke[]) => void
}

function AttachmentView({ a, ink }: { a: Attachment; ink: InkProps }) {
  const [blob, setBlob] = useState<Blob | null | undefined>(undefined)
  const [pages, setPages] = useState<string[]>()
  const [error, setError] = useState('')

  useEffect(() => {
    let urls: string[] = []
    let cancelled = false
    getFile(a.id).then(async (b) => {
      if (cancelled) return
      setBlob(b)
      if (!b) return
      try {
        urls = a.kind === 'pdf' ? await renderPdf(b) : [URL.createObjectURL(b)]
        if (!cancelled) setPages(urls)
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e))
      }
    })
    return () => {
      cancelled = true
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [a.id, a.kind])

  return (
    <section className="doc-file" id={`file-${a.id}`}>
      <div className="doc-file-head">
        <strong>{a.name}</strong>
        <span className="meta">{a.kind === 'pdf' ? `PDF${pages ? ` · ${pages.length} ${pages.length === 1 ? "Seite" : "Seiten"}` : ''}` : 'Foto'} · {formatSize(a.size)}</span>
        {blob && <a className="ghost small" href={URL.createObjectURL(blob)} download={a.name}>Herunterladen</a>}
      </div>
      {blob === undefined && <p className="empty">Lädt …</p>}
      {blob === null && <p className="empty">Datei ist auf diesem Gerät nicht vorhanden. Melde dich an, damit sie aus dem Sync geladen wird.</p>}
      {blob && !pages && !error && <p className="empty">Seiten werden vorbereitet …</p>}
      {error && <p className="empty">Datei konnte nicht angezeigt werden: {error}</p>}
      {pages && (
        <div className="pages">
          {pages.map((url, i) => (
            <div key={i} className="page-wrap">
              <img className="page" src={url} alt={`${a.name}, Seite ${i + 1}`} draggable={false} />
              <InkLayer strokes={a.ink?.[i] ?? []} onChange={(s) => ink.onInk(a, i, s)} tool={ink.tool} active={ink.drawing} />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/** Dokument aus mehreren PDFs und Fotos, Seite für Seite, mit Handschrift und Markierungen. */
export default function DocumentViewer({ content, onChange }: { content: DocContent; onChange: (c: DocContent) => void }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [drawing, setDrawing] = useState(false)
  const [tool, setTool] = useState<InkTool>({ mode: 'pen', color: PEN_COLORS[0], penOnly: false })
  const [history, setHistory] = useState<{ id: string; page: number; before: Stroke[] }[]>([])
  const list = content.attachments

  async function add(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    setMsg('')
    try {
      const added = await addFiles(files)
      onChange({ attachments: [...list, ...added] })
    } catch (e) {
      setMsg(describeSyncError(e))
    } finally {
      setBusy(false)
    }
  }

  function setInk(id: string, page: number, strokes: Stroke[]) {
    onChange({ attachments: list.map((x) => (x.id === id ? { ...x, ink: { ...x.ink, [page]: strokes } } : x)) })
  }

  function onInk(a: Attachment, page: number, strokes: Stroke[]) {
    setHistory((h) => [...h.slice(-50), { id: a.id, page, before: a.ink?.[page] ?? [] }])
    setInk(a.id, page, strokes)
  }

  function undo() {
    const last = history.at(-1)
    if (!last) return
    setHistory(history.slice(0, -1))
    setInk(last.id, last.page, last.before)
  }

  function move(i: number, d: -1 | 1) {
    const next = [...list]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    onChange({ attachments: next })
  }

  async function remove(a: Attachment) {
    if (!confirm(`„${a.name}“ aus dem Dokument entfernen?`)) return
    onChange({ attachments: list.filter((x) => x.id !== a.id) })
    removeFiles([a.id]).catch(() => {})
  }

  const colors = tool.mode === 'marker' ? MARKER_COLORS : PEN_COLORS
  const setMode = (mode: InkTool['mode']) =>
    setTool((t) => ({ ...t, mode, color: mode === 'marker' ? (MARKER_COLORS.includes(t.color) ? t.color : MARKER_COLORS[0]) : mode === 'pen' ? (PEN_COLORS.includes(t.color) ? t.color : PEN_COLORS[0]) : t.color }))

  return (
    <div className="doc">
      <div className="doc-bar">
        <label className="file">
          <button type="button" className="primary" disabled={busy}>{busy ? 'Wird hinzugefügt …' : '+ PDF oder Fotos'}</button>
          <input type="file" accept="application/pdf,image/*" multiple onChange={(e) => add(e.target.files).then(() => (e.target.value = ''))} />
        </label>
        {list.length > 0 && (
          <button className={drawing ? 'on-solid' : ''} onClick={() => setDrawing(!drawing)}>{drawing ? 'Fertig' : '✎ Schreiben & markieren'}</button>
        )}
        {list.length > 0 && !drawing && <span className="meta">{list.length} {list.length === 1 ? 'Datei' : 'Dateien'}</span>}
      </div>

      {drawing && (
        <div className="ink-bar">
          <div className="segmented">
            <button className={tool.mode === 'pen' ? 'on' : ''} onClick={() => setMode('pen')}>Stift</button>
            <button className={tool.mode === 'marker' ? 'on' : ''} onClick={() => setMode('marker')}>Marker</button>
            <button className={tool.mode === 'eraser' ? 'on' : ''} onClick={() => setMode('eraser')}>Radierer</button>
          </div>
          {tool.mode !== 'eraser' && (
            <div className="swatches">
              {colors.map((c) => (
                <button key={c} className={tool.color === c ? 'on' : ''} style={{ background: c }} onClick={() => setTool({ ...tool, color: c })} aria-label={`Farbe ${c}`} />
              ))}
            </div>
          )}
          <button className="ghost small" disabled={!history.length} onClick={undo}>↶ Rückgängig</button>
          <label className="check small"><input type="checkbox" checked={tool.penOnly} onChange={(e) => setTool({ ...tool, penOnly: e.target.checked })} /> Nur Apple Pencil (Finger scrollt)</label>
        </div>
      )}
      {msg && <p className="muted small">{msg}</p>}

      {list.length > 1 && !drawing && (
        <ol className="doc-order">
          {list.map((a, i) => (
            <li key={a.id}>
              <a href={`#file-${a.id}`}>{a.name}</a>
              <span className="grow" />
              <button className="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Nach oben">↑</button>
              <button className="ghost" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label="Nach unten">↓</button>
              <button className="ghost danger" onClick={() => remove(a)} aria-label="Entfernen">✕</button>
            </li>
          ))}
        </ol>
      )}

      {list.length ? (
        list.map((a) => <AttachmentView key={a.id} a={a} ink={{ tool, drawing, onInk }} />)
      ) : (
        <div className="doc-empty">
          <p>Füge Arbeitsblätter als PDF oder Fotos hinzu. Auf dem iPhone kannst du dabei auch direkt die Kamera nutzen.</p>
        </div>
      )}
      {list.length === 1 && !drawing && (
        <div style={{ marginTop: 8 }}><button className="ghost danger small" onClick={() => remove(list[0])}>Datei entfernen</button></div>
      )}
    </div>
  )
}

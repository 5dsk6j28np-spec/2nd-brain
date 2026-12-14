import { useEffect, useRef, useState } from 'react'
import type { Attachment, DocContent } from '../db'
import { addFiles, formatSize, getFile, removeFiles } from '../files'
import { describeSyncError } from '../sync'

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

/** Alle Seiten eines PDFs untereinander als Bilder. */
function PdfPages({ blob, onPages }: { blob: Blob; onPages: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const el = box.current!
    el.innerHTML = ''
    ;(async () => {
      try {
        const pdfjs = await loadPdfJs()
        const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
        onPages(doc.numPages)
        const width = el.clientWidth || 800
        for (let i = 1; i <= doc.numPages && !cancelled; i++) {
          const page = await doc.getPage(i)
          const base = page.getViewport({ scale: 1 })
          const scale = (width / base.width) * Math.min(window.devicePixelRatio || 1, 2)
          const viewport = page.getViewport({ scale })
          const canvas = document.createElement('canvas')
          canvas.width = viewport.width
          canvas.height = viewport.height
          canvas.className = 'page'
          canvas.setAttribute('aria-label', `Seite ${i}`)
          el.appendChild(canvas)
          await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [blob, onPages])

  return (
    <>
      <div ref={box} className="pages" />
      {error && <p className="empty">PDF konnte nicht angezeigt werden: {error}</p>}
    </>
  )
}

function AttachmentView({ a }: { a: Attachment }) {
  const [blob, setBlob] = useState<Blob | null | undefined>(undefined)
  const [url, setUrl] = useState<string>()
  const [pages, setPages] = useState<number>()

  useEffect(() => {
    let u: string | undefined
    getFile(a.id).then((b) => {
      setBlob(b)
      if (b && a.kind === 'image') setUrl((u = URL.createObjectURL(b)))
    })
    return () => {
      if (u) URL.revokeObjectURL(u)
    }
  }, [a.id, a.kind])

  return (
    <section className="doc-file" id={`file-${a.id}`}>
      <div className="doc-file-head">
        <strong>{a.name}</strong>
        <span className="meta">{a.kind === 'pdf' ? `PDF${pages ? ` · ${pages} Seiten` : ''}` : 'Foto'} · {formatSize(a.size)}</span>
        {blob && <a className="ghost small" href={URL.createObjectURL(blob)} download={a.name}>Herunterladen</a>}
      </div>
      {blob === undefined && <p className="empty">Lädt …</p>}
      {blob === null && <p className="empty">Datei ist auf diesem Gerät nicht vorhanden. Melde dich an, damit sie aus dem Sync geladen wird.</p>}
      {blob && a.kind === 'pdf' && <PdfPages blob={blob} onPages={setPages} />}
      {url && <img className="page" src={url} alt={a.name} />}
    </section>
  )
}

/** Dokument aus mehreren PDFs und Fotos, Seite für Seite. */
export default function DocumentViewer({ content, onChange }: { content: DocContent; onChange: (c: DocContent) => void }) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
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

  return (
    <div className="doc">
      <div className="doc-bar">
        <label className="file">
          <button type="button" className="primary" disabled={busy}>{busy ? 'Wird hinzugefügt …' : '+ PDF oder Fotos'}</button>
          <input type="file" accept="application/pdf,image/*" multiple onChange={(e) => add(e.target.files).then(() => (e.target.value = ''))} />
        </label>
        {list.length > 0 && <span className="meta">{list.length} {list.length === 1 ? 'Datei' : 'Dateien'}</span>}
      </div>
      {msg && <p className="muted small">{msg}</p>}

      {list.length > 1 && (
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
        list.map((a) => <AttachmentView key={a.id} a={a} />)
      ) : (
        <div className="doc-empty">
          <p>Füge Arbeitsblätter als PDF oder Fotos hinzu. Auf dem iPhone kannst du dabei auch direkt die Kamera nutzen.</p>
        </div>
      )}
      {list.length === 1 && (
        <div style={{ marginTop: 8 }}><button className="ghost danger small" onClick={() => remove(list[0])}>Datei entfernen</button></div>
      )}
    </div>
  )
}

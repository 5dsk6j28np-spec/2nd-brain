import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db, uid, type Folder, type CornellContent, type DocContent, type FreeContent, type Note, type NoteTemplate, type PairsContent } from '../db'
import { newSrsState } from '../srs'
import { TEMPLATES, cardsFromNote, emptyContent, notePreview } from '../templates'
import { IconBack, IconFolder } from '../icons'
import DocumentViewer from '../components/DocumentViewer'
import { removeFiles } from '../files'
import { backlinks, extractLinks, findByTitle, noteText } from '../links'

export default function Notes({ initialId }: { initialId?: string }) {
  const isFolder = initialId?.startsWith('folder:')
  const [openId, setOpenId] = useState<string | null>(isFolder ? null : initialId ?? null)
  const [folderId, setFolderId] = useState<string | null>(isFolder ? initialId!.slice(7) : null)
  const notes = useLiveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray())
  const folders = useLiveQuery(() => db.folders.orderBy('updatedAt').toArray())
  const [filter, setFilter] = useState<string | null>(null)

  const open = notes?.find((n) => n.id === openId)
  if (open) return <NoteEditor key={open.id} note={open} notes={notes ?? []} folders={folders ?? []} onOpen={setOpenId} onBack={() => setOpenId(null)} />

  async function create(template: NoteTemplate) {
    const now = Date.now()
    const id = uid()
    await db.notes.add({ id, title: '', subject: '', template, content: emptyContent(template), folderId: folderId ?? undefined, createdAt: now, updatedAt: now })
    setOpenId(id)
  }

  async function newFolder(parentId?: string) {
    const name = prompt(parentId ? 'Name des Unterordners' : 'Name des Ordners, z. B. Bio Q1')?.trim()
    if (!name) return
    const id = uid()
    await db.folders.add({ id, name, parentId, createdAt: Date.now() })
    setFolderId(id)
  }

  async function renameFolder(id: string, old: string) {
    const name = prompt('Neuer Name', old)?.trim()
    if (name) await db.folders.update(id, { name })
  }

  async function deleteFolder(id: string, name: string) {
    if (!confirm(`Ordner „${name}“ löschen? Die Notizen darin bleiben erhalten.`)) return
    const children = (folders ?? []).filter((f) => f.parentId === id)
    await db.transaction('rw', db.notes, db.folders, async () => {
      const ids = [id, ...children.map((c) => c.id)]
      for (const n of (notes ?? []).filter((n) => n.folderId && ids.includes(n.folderId))) await db.notes.update(n.id, { folderId: undefined })
      await db.folders.bulkDelete(ids)
    })
    setFolderId(null)
  }

  const all = folders ?? []
  const current = all.find((f) => f.id === folderId)
  const inFolder = (n: Note) => {
    if (!folderId) return true
    const sub = all.filter((f) => f.parentId === folderId).map((f) => f.id)
    return n.folderId === folderId || (!!n.folderId && sub.includes(n.folderId))
  }
  const scoped = (notes ?? []).filter(inFolder)
  const subjects = [...new Set(scoped.map((n) => n.subject || 'Ohne Fach'))].sort()
  const shown = scoped.filter((n) => !filter || (n.subject || 'Ohne Fach') === filter)
  const count = (id: string) => (notes ?? []).filter((n) => n.folderId === id || all.some((f) => f.parentId === id && f.id === n.folderId)).length
  const top = all.filter((f) => !f.parentId).sort((a, b) => a.name.localeCompare(b.name, 'de'))

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>{current ? current.name : 'Notizen'}</h1>
          <p className="subtitle">
            {current?.parentId && <>{all.find((f) => f.id === current.parentId)?.name} / </>}
            {scoped.length} Notizen{subjects.length ? ` in ${subjects.length} ${subjects.length === 1 ? 'Fach' : 'Fächern'}` : ''}
          </p>
        </div>
        {current && (
          <div className="row" style={{ margin: 0 }}>
            {!current.parentId && <button className="ghost small" onClick={() => newFolder(current.id)}>+ Unterordner</button>}
            <button className="ghost small" onClick={() => renameFolder(current.id, current.name)}>Umbenennen</button>
            <button className="ghost small danger" onClick={() => deleteFolder(current.id, current.name)}>Löschen</button>
          </div>
        )}
      </div>

      <div className="notes-layout">
        <aside className="folders">
          <button className={`folder ${!folderId ? 'on' : ''}`} onClick={() => setFolderId(null)}>
            <IconFolder /> <span className="grow">Alle Notizen</span> <span className="meta">{notes?.length ?? 0}</span>
          </button>
          {top.map((f) => (
            <div key={f.id}>
              <button className={`folder ${folderId === f.id ? 'on' : ''}`} onClick={() => setFolderId(f.id)}>
                <IconFolder /> <span className="grow">{f.name}</span> <span className="meta">{count(f.id)}</span>
              </button>
              {all.filter((c) => c.parentId === f.id).sort((a, b) => a.name.localeCompare(b.name, 'de')).map((c) => (
                <button key={c.id} className={`folder sub ${folderId === c.id ? 'on' : ''}`} onClick={() => setFolderId(c.id)}>
                  <span className="grow">{c.name}</span> <span className="meta">{count(c.id)}</span>
                </button>
              ))}
            </div>
          ))}
          <button className="folder add" onClick={() => newFolder()}>+ Neuer Ordner</button>
        </aside>

        <div>
          <div className="templates">
            {TEMPLATES.map((t) => (
              <button key={t.id} onClick={() => create(t.id)}>
                <strong>+ {t.label}</strong>
                <small>{t.hint}</small>
              </button>
            ))}
          </div>
          {subjects.length > 1 && (
            <div className="chips">
              <button className={!filter ? 'on' : ''} onClick={() => setFilter(null)}>Alle</button>
              {subjects.map((s) => (
                <button key={s} className={filter === s ? 'on' : ''} onClick={() => setFilter(s)}>{s}</button>
              ))}
            </div>
          )}
          {shown.length ? (
            <div className="note-grid" style={{ marginTop: 20 }}>
              {shown.map((n) => (
                <article key={n.id} className="note-card" onClick={() => setOpenId(n.id)}>
                  <span className="tag">{TEMPLATES.find((t) => t.id === n.template)?.label}{n.attachments?.length ? ` · 📎 ${n.attachments.length}` : ''}</span>
                  <h4>{n.title || 'Ohne Titel'}</h4>
                  <p>{notePreview(n) || 'Leer'}</p>
                  <span className="meta">{[n.subject, all.find((f) => f.id === n.folderId)?.name, new Date(n.updatedAt).toLocaleDateString('de-DE')].filter(Boolean).join(' · ')}</span>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty" style={{ marginTop: 20 }}>{current ? 'Dieser Ordner ist noch leer. Neue Notizen landen automatisch hier.' : 'Noch keine Notizen.'}</p>
          )}
        </div>
      </div>
    </section>
  )
}

function NoteEditor({ note: initial, notes, folders, onOpen, onBack }: { note: Note; notes: Note[]; folders: Folder[]; onOpen: (id: string) => void; onBack: () => void }) {
  // Lokaler Entwurf, damit beim Tippen der Cursor nicht springt; jede Änderung wird sofort gespeichert.
  const [note, setNote] = useState(initial)
  const decks = useLiveQuery(() => db.decks.toArray())
  const [deckId, setDeckId] = useState('')
  const [msg, setMsg] = useState('')
  const isDoc = note.template === 'document'
  const attachments = note.attachments ?? []
  const [showFiles, setShowFiles] = useState(attachments.length > 0)

  const save = (patch: Partial<Note>) => {
    const next = { ...note, ...patch, updatedAt: Date.now() }
    setNote(next)
    db.notes.put(next)
  }
  const setContent = (content: Note['content']) => save({ content })

  async function toCards() {
    const items = cardsFromNote(note)
    if (!items.length) return setMsg('Keine Karten gefunden.')
    let target = deckId
    if (!target) {
      target = uid()
      await db.decks.add({ id: target, name: note.title || 'Ohne Titel', subject: note.subject, createdAt: Date.now() })
      setDeckId(target)
    }
    const existing = new Set((await db.cards.where('noteId').equals(note.id).toArray()).map((c) => c.front))
    const fresh = items.filter((i) => !existing.has(i.front))
    await db.cards.bulkAdd(
      fresh.map((i) => ({ id: uid(), deckId: target, noteId: note.id, createdAt: Date.now(), ...i, ...newSrsState() })),
    )
    setMsg(`${fresh.length} neue Karteikarten erstellt.`)
  }

  /** Hängt [[Titel]] an den Fließtext (Freitext) bzw. an die Notizen-Spalte (Cornell) an. */
  function insertLink(title: string) {
    const link = `[[${title}]]`
    if (note.template === 'free') {
      const c = note.content as FreeContent
      setContent({ text: c.text + (c.text && !c.text.endsWith('\n') ? ' ' : '') + link })
    } else if (note.template === 'cornell') {
      const c = note.content as CornellContent
      setContent({ ...c, notes: c.notes + (c.notes && !c.notes.endsWith('\n') ? ' ' : '') + link })
    }
  }

  async function remove() {
    if (!confirm('Notiz löschen?')) return
    await db.notes.delete(note.id)
    const ids = [...attachments, ...(isDoc ? (note.content as DocContent).attachments : [])].map((a) => a.id)
    removeFiles(ids).catch(() => {})
    onBack()
  }

  return (
    <section>
      <button className="ghost back" onClick={onBack}><IconBack /> Notizen</button>
      <input className="title-input" placeholder="Titel" value={note.title} onChange={(e) => save({ title: e.target.value })} />
      <div className="row" style={{ margin: 0 }}>
        <input className="subject-input" placeholder="Fach hinzufügen" value={note.subject} onChange={(e) => save({ subject: e.target.value })} />
        <select className="folder-select" value={note.folderId ?? ''} onChange={(e) => save({ folderId: e.target.value || undefined })} aria-label="Ordner">
          <option value="">Kein Ordner</option>
          {folders.map((f) => (
            <option key={f.id} value={f.id}>{f.parentId ? `${folders.find((p) => p.id === f.parentId)?.name} / ` : ''}{f.name}</option>
          ))}
        </select>
        {!isDoc && (
          <button className={`ghost small ${showFiles ? 'on' : ''}`} onClick={() => setShowFiles(!showFiles)}>
            📎 Anhänge{attachments.length ? ` (${attachments.length})` : ''}
          </button>
        )}
      </div>

      <div className={showFiles && !isDoc ? 'write-split' : ''}>
      <div className="write-main">
      {note.template === 'cornell' && <CornellEditor c={note.content as CornellContent} set={setContent} />}
      {(note.template === 'vocab' || note.template === 'definitions') && (
        <PairsEditor
          c={note.content as PairsContent}
          set={setContent}
          labels={note.template === 'vocab' ? ['Wort', 'Übersetzung'] : ['Begriff / Formel', 'Erklärung']}
        />
      )}
      {note.template === 'document' && <DocumentViewer content={note.content as DocContent} onChange={setContent} />}
      {note.template === 'free' && (
        <textarea className="free" value={(note.content as FreeContent).text} onChange={(e) => setContent({ text: e.target.value })} />
      )}
      </div>
      {showFiles && !isDoc && (
        <aside className="write-side">
          <DocumentViewer content={{ attachments }} onChange={(c) => save({ attachments: c.attachments })} />
        </aside>
      )}
      </div>

      {note.template !== 'document' && <Links note={note} notes={notes} onOpen={onOpen} onInsert={insertLink} />}

      <div className="row">
        {note.template !== 'free' && note.template !== 'document' && (
          <>
            <select value={deckId} onChange={(e) => setDeckId(e.target.value)}>
              <option value="">Neuer Stapel aus Titel</option>
              {decks?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <button className="primary" onClick={toCards}>Karteikarten erstellen</button>
          </>
        )}
        <button className="ghost danger" onClick={remove}>Notiz löschen</button>
      </div>
      {msg && <p className="muted small">{msg}</p>}
    </section>
  )
}

function CornellEditor({ c, set }: { c: CornellContent; set: (c: CornellContent) => void }) {
  return (
    <div className="cornell">
      <label className="cues">
        Stichworte / Fragen
        <textarea
          placeholder={'Eine Frage pro Zeile.\nMit "::" direkt eine Antwort:\nWas ist DNA? :: Träger der Erbinformation'}
          value={c.cues}
          onChange={(e) => set({ ...c, cues: e.target.value })}
        />
      </label>
      <label className="notes">
        Notizen
        <textarea value={c.notes} onChange={(e) => set({ ...c, notes: e.target.value })} />
      </label>
      <label className="summary">
        Zusammenfassung
        <textarea value={c.summary} onChange={(e) => set({ ...c, summary: e.target.value })} />
      </label>
    </div>
  )
}

function PairsEditor({ c, set, labels }: { c: PairsContent; set: (c: PairsContent) => void; labels: [string, string] }) {
  const update = (i: number, key: 'left' | 'right', v: string) =>
    set({ pairs: c.pairs.map((p, j) => (j === i ? { ...p, [key]: v } : p)) })
  return (
    <table className="pairs">
      <thead>
        <tr><th>{labels[0]}</th><th>{labels[1]}</th><th /></tr>
      </thead>
      <tbody>
        {c.pairs.map((p, i) => (
          <tr key={i}>
            <td><input value={p.left} onChange={(e) => update(i, 'left', e.target.value)} /></td>
            <td><input value={p.right} onChange={(e) => update(i, 'right', e.target.value)} /></td>
            <td><button className="ghost" onClick={() => set({ pairs: c.pairs.filter((_, j) => j !== i) })} aria-label="Zeile löschen">✕</button></td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr><td colSpan={3}><button className="ghost" onClick={() => set({ pairs: [...c.pairs, { left: '', right: '' }] })}>+ Zeile</button></td></tr>
      </tfoot>
    </table>
  )
}

function Links({ note, notes, onOpen, onInsert }: { note: Note; notes: Note[]; onOpen: (id: string) => void; onInsert: (title: string) => void }) {
  const out = extractLinks(noteText(note))
  const back = backlinks(notes, note)
  const canInsert = note.template === 'free' || note.template === 'cornell'
  const others = notes.filter((n) => n.id !== note.id && n.title.trim()).sort((a, b) => a.title.localeCompare(b.title, 'de'))

  async function openOrCreate(title: string) {
    const found = findByTitle(notes, title)
    if (found) return onOpen(found.id)
    const id = uid()
    const now = Date.now()
    await db.notes.add({ id, title, subject: note.subject, folderId: note.folderId, template: 'free', content: { text: `Siehe auch [[${note.title}]]` }, createdAt: now, updatedAt: now })
    onOpen(id)
  }

  return (
    <div className="links panel">
      <div className="links-col">
        <h3>Verweist auf</h3>
        {out.length ? (
          <div className="link-chips">
            {out.map((t) => {
              const exists = !!findByTitle(notes, t)
              return (
                <button key={t} className={exists ? '' : 'missing'} onClick={() => openOrCreate(t)} title={exists ? 'Öffnen' : 'Notiz anlegen'}>
                  {exists ? '→' : '+'} {t}
                </button>
              )
            })}
          </div>
        ) : (
          <p className="meta">Schreib [[Titel einer Notiz]] in den Text, um zu verlinken.</p>
        )}
        {canInsert && others.length > 0 && (
          <select value="" onChange={(e) => e.target.value && onInsert(e.target.value)} aria-label="Notiz verlinken">
            <option value="">+ Notiz verlinken …</option>
            {others.map((n) => <option key={n.id} value={n.title}>{n.title}</option>)}
          </select>
        )}
      </div>
      <div className="links-col">
        <h3>Erwähnt in</h3>
        {back.length ? (
          <div className="link-chips">
            {back.map((n) => <button key={n.id} onClick={() => onOpen(n.id)}>← {n.title}</button>)}
          </div>
        ) : (
          <p className="meta">{note.title.trim() ? 'Noch keine andere Notiz verweist hierher.' : 'Gib der Notiz einen Titel, damit andere auf sie verweisen können.'}</p>
        )}
      </div>
    </div>
  )
}

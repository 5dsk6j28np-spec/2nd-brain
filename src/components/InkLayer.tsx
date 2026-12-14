import { useEffect, useRef } from 'react'
import type { Stroke } from '../db'

export interface InkTool {
  mode: 'pen' | 'marker' | 'eraser'
  color: string
  /** Nur Apple Pencil/Stift zeichnet, Finger scrollt weiter. */
  penOnly: boolean
}

export const PEN_COLORS = ['#1a1a1a', '#2f5fa8', '#b4534b', '#4f7a4a']
export const MARKER_COLORS = ['#f5d547', '#9fd98f', '#f2a5c0', '#8fc4f0']

function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, w: number) {
  if (!s.points.length) return
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = s.color
  if (s.tool === 'marker') {
    ctx.globalAlpha = 0.35
    ctx.globalCompositeOperation = 'multiply'
    ctx.lineWidth = s.width * w
    ctx.beginPath()
    s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * w) : ctx.moveTo(x * w, y * w)))
    if (s.points.length === 1) ctx.lineTo(s.points[0][0] * w + 0.1, s.points[0][1] * w)
    ctx.stroke()
  } else {
    // Stift: Breite folgt dem Druck des Apple Pencil.
    for (let i = 0; i < s.points.length; i++) {
      const [x, y, p] = s.points[i]
      const [px, py] = i ? s.points[i - 1] : [x - 0.0001, y]
      ctx.lineWidth = s.width * w * (0.45 + 0.9 * p)
      ctx.beginPath()
      ctx.moveTo(px * w, py * w)
      ctx.lineTo(x * w, y * w)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** Zeichenebene über einer Seite. Koordinaten sind relativ zur Seitenbreite gespeichert. */
export default function InkLayer({ strokes, onChange, tool, active }: { strokes: Stroke[]; onChange: (s: Stroke[]) => void; tool: InkTool; active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const current = useRef<Stroke | null>(null)
  const latest = useRef(strokes)
  latest.current = strokes

  function redraw() {
    const c = canvas.current
    if (!c) return
    const dpr = window.devicePixelRatio || 1
    const w = c.clientWidth
    const h = c.clientHeight
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    for (const s of latest.current) drawStroke(ctx, s, w)
    if (current.current) drawStroke(ctx, current.current, w)
  }

  useEffect(() => {
    redraw()
    const ro = new ResizeObserver(redraw)
    if (canvas.current) ro.observe(canvas.current)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokes])

  const pos = (e: React.PointerEvent): [number, number, number] => {
    const r = canvas.current!.getBoundingClientRect()
    const pressure = e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width, pressure]
  }
  const allowed = (e: React.PointerEvent) => active && (!tool.penOnly || e.pointerType !== 'touch')

  function erase(e: React.PointerEvent) {
    const [x, y] = pos(e)
    const radius = 0.015
    const kept = latest.current.filter((s) => !s.points.some(([px, py]) => Math.hypot(px - x, py - y) < radius + s.width / 2))
    if (kept.length !== latest.current.length) onChange(kept)
  }

  function down(e: React.PointerEvent) {
    if (!allowed(e)) return
    e.preventDefault()
    canvas.current!.setPointerCapture(e.pointerId)
    if (tool.mode === 'eraser') {
      current.current = { tool: 'pen', color: '', width: 0, points: [] }
      return erase(e)
    }
    current.current = { tool: tool.mode, color: tool.color, width: tool.mode === 'marker' ? 0.022 : 0.0025, points: [pos(e)] }
    redraw()
  }

  function move(e: React.PointerEvent) {
    if (!current.current || !allowed(e)) return
    e.preventDefault()
    if (tool.mode === 'eraser') return erase(e)
    const events = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? []
    const pts = events.length
      ? events.map((ev) => {
          const r = canvas.current!.getBoundingClientRect()
          return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.width, ev.pointerType === 'pen' ? ev.pressure || 0.5 : 0.5] as [number, number, number]
        })
      : [pos(e)]
    current.current.points.push(...pts)
    redraw()
  }

  function up() {
    const s = current.current
    current.current = null
    if (s && s.points.length && tool.mode !== 'eraser') onChange([...latest.current, s])
  }

  return (
    <canvas
      ref={canvas}
      className={`ink ${active ? 'on' : ''} ${active && tool.penOnly ? 'pen-only' : ''}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    />
  )
}

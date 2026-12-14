const dayFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'narrow' })
const longFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })

/** Säulen für Wiederholungen pro Tag (eine Reihe, Tooltip beim Überfahren). */
export default function Bars({ data, height = 140 }: { data: { day: string; count: number }[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  return (
    <div className="chart" style={{ height }} role="img" aria-label="Wiederholungen pro Tag">
      {data.map((d) => {
        const [y, m, day] = d.day.split('-').map(Number)
        const date = new Date(y, m - 1, day)
        return (
          <div className="col" key={d.day}>
            <span className="tip">{longFmt.format(date)}: {d.count}</span>
            <div className={`bar ${d.count ? '' : 'zero'}`} style={{ height: `${(d.count / max) * 100}%` }} />
            <span className="day">{dayFmt.format(date)}</span>
          </div>
        )
      })}
    </div>
  )
}

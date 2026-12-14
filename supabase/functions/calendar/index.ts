// Supabase Edge Function "calendar" (ohne JWT-Prüfung bereitstellen, sie prüft selbst).
//   GET ?feed=<token>  → ToDos als Kalender-Abo (.ics) für den Apple Kalender
//   GET (mit Login)    → lädt den hinterlegten iCloud-Kalender, damit die App die Termine zeigen kann
// Kommt ohne Zusatzpakete aus und nutzt nur die REST-Schnittstellen von Supabase.

export interface TodoData {
  title: string
  subject?: string
  due?: string
  done?: boolean
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
}

function esc(text: string) {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Baut einen iCalendar-Feed: jede offene Aufgabe mit Datum wird ein ganztägiger Termin. */
export function buildIcs(todos: { id: string; data: TodoData }[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//2nd Brain//Aufgaben//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:2nd Brain Aufgaben', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H']
  for (const { id, data } of todos) {
    if (!data.due || data.done) continue
    const [y, m, d] = data.due.split('-').map(Number)
    const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10).replace(/-/g, '')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${id}@2nd-brain`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${data.due.replace(/-/g, '')}`,
      `DTEND;VALUE=DATE:${next}`,
      `SUMMARY:${esc(data.title)}`,
      ...(data.subject ? [`DESCRIPTION:${esc(data.subject)}`] : []),
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const env = (globalThis as unknown as { Deno: { env: { get(k: string): string | undefined } } }).Deno.env
  const base = env.get('SUPABASE_URL')!
  const key = env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin: Record<string, string> = { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}) }
  const rest = (path: string) => fetch(`${base}/rest/v1/${path}`, { headers: admin }).then((r) => (r.ok ? r.json() : []))

  const feed = new URL(req.url).searchParams.get('feed')
  if (feed) {
    if (!/^[0-9a-f-]{36}$/i.test(feed)) return new Response('Not found', { status: 404 })
    const [settings] = await rest(`calendar_settings?select=user_id&feed_token=eq.${feed}`)
    if (!settings) return new Response('Not found', { status: 404 })
    const todos = await rest(`items?select=id,data&kind=eq.todos&deleted=eq.false&user_id=eq.${settings.user_id}`)
    return new Response(buildIcs(todos), { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } })
  }

  // Termine aus dem iCloud-Kalender: nur für angemeldete Nutzer und nur ihren eigenen hinterlegten Link.
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer /, '')
  if (!jwt) return new Response('Unauthorized', { status: 401, headers: cors })
  const userRes = await fetch(`${base}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${jwt}` } })
  if (!userRes.ok) return new Response('Unauthorized', { status: 401, headers: cors })
  const user = await userRes.json()
  const [settings] = await rest(`calendar_settings?select=ical_url&user_id=eq.${user.id}`)
  if (!settings?.ical_url) return new Response('Kein Kalender hinterlegt', { status: 404, headers: cors })
  const source = await fetch(settings.ical_url.replace(/^webcals?:\/\//i, 'https://'))
  if (!source.ok) return new Response(`Kalender nicht erreichbar (${source.status})`, { status: 502, headers: cors })
  return new Response(await source.text(), { headers: { ...cors, 'Content-Type': 'text/calendar; charset=utf-8' } })
}

const g = globalThis as unknown as { Deno?: { serve(h: (r: Request) => Promise<Response>): void } }
if (g.Deno) g.Deno.serve(handle)

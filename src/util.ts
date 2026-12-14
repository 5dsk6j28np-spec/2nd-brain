export const DAY = 24 * 60 * 60 * 1000

/** Lokales Datum als YYYY-MM-DD. */
export function isoDate(d: Date | number = new Date()): string {
  const x = new Date(d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return isoDate(new Date(y, m - 1, d + n))
}

const fmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })

/** "Heute", "Morgen", "Gestern" oder z. B. "Mo., 3. Feb.". */
export function relativeDay(iso: string, today = isoDate()): string {
  if (iso === today) return 'Heute'
  if (iso === addDays(today, 1)) return 'Morgen'
  if (iso === addDays(today, -1)) return 'Gestern'
  const [y, m, d] = iso.split('-').map(Number)
  return fmt.format(new Date(y, m - 1, d))
}

/** Verkleinert ein Bild auf max. 800 px und gibt es als JPEG-Data-URL zurück. */
export async function imageToDataUrl(file: File, max = 800): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.8)
}

/** Texterkennung mit Tesseract (läuft komplett im Browser, Deutsch). Wird erst bei Bedarf geladen. */
export async function recognize(image: Blob | string, onProgress?: (p: number) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js')
  const base = new URL(`${import.meta.env.BASE_URL}ocr/`, location.href).href
  const worker = await createWorker('deu', 1, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: base,
    gzip: true,
    logger: (m: { status: string; progress: number }) => m.status === 'recognizing text' && onProgress?.(m.progress),
  })
  try {
    const { data } = await worker.recognize(image)
    return data.text
  } finally {
    await worker.terminate()
  }
}

/**
 * Macht aus erkanntem Text Karteikarten. Erkannt werden Zeilen wie
 * "Frage :: Antwort", "Begriff – Erklärung", "Begriff - Erklärung", "Begriff: Erklärung" und "Wort = Übersetzung".
 */
export function pairsFromText(text: string): { front: string; back: string }[] {
  const out: { front: string; back: string }[] = []
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const m = line.match(/^(.+?)\s*(?:::|\s[–—-]\s|=|:)\s*(.+)$/)
    if (m && m[1].trim() && m[2].trim()) out.push({ front: m[1].trim(), back: m[2].trim() })
  }
  return out
}

import { describe, expect, it } from 'vitest'
import { describeSyncError } from './sync'

describe('describeSyncError', () => {
  it('zeigt bei fehlender Tabelle einen Tipp', () => {
    const msg = describeSyncError({ code: 'PGRST205', message: "Could not find the table 'public.items'" })
    expect(msg).toContain('migration-002.sql')
    expect(msg).toContain('PGRST205')
  })
  it('zeigt die Meldung normaler Objekte statt [object Object]', () => {
    expect(describeSyncError({ message: 'kaputt' })).toBe('kaputt')
  })
})

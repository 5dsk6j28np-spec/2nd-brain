import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../supabase'
import { describeSyncError, syncNow } from '../sync'

export default function Account({ onSession }: { onSession?: (s: Session | null) => void }) {
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!supabase) return
    const update = (s: Session | null) => {
      setSession(s)
      onSession?.(s)
    }
    supabase.auth.getSession().then(({ data }) => update(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => update(s))
    return () => data.subscription.unsubscribe()
  }, [onSession])

  if (!supabase)
    return (
      <section>
        <h2>Konto & Sync</h2>
        <p className="muted">
          Der Abgleich zwischen deinen Geräten ist noch nicht eingerichtet. Bis dahin bleiben die Daten auf diesem Gerät.
        </p>
      </section>
    )

  async function auth(mode: 'in' | 'up') {
    setMsg('')
    const res =
      mode === 'in'
        ? await supabase!.auth.signInWithPassword({ email, password })
        : await supabase!.auth.signUp({ email, password })
    if (res.error) return setMsg(res.error.message)
    if (mode === 'up' && !res.data.session) setMsg('Bitte bestätige die E-Mail und melde dich dann hier an.')
  }

  async function sync() {
    setMsg('Synchronisiere …')
    try {
      await syncNow()
      setMsg('Alles synchronisiert.')
    } catch (e) {
      setMsg(`Fehler: ${describeSyncError(e)}`)
    }
  }

  return (
    <section>
      <h2>Konto & Sync</h2>
      {session ? (
        <>
          <p className="muted">Angemeldet als <strong style={{ color: "var(--ink)" }}>{session.user.email}</strong>. Die App gleicht sich automatisch ab.</p>
          <div className="row">
            <button className="primary" onClick={sync}>Jetzt synchronisieren</button>
            <button onClick={() => supabase!.auth.signOut()}>Abmelden</button>
          </div>
        </>
      ) : (
        <form className="panel stack" onSubmit={(e) => { e.preventDefault(); auth('in') }}>
          <p className="muted">Melde dich auf jedem Gerät mit demselben Konto an, dann sind Notizen und Karten überall gleich.</p>
          <input type="email" placeholder="E-Mail" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input type="password" placeholder="Passwort" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="row">
            <button className="primary">Anmelden</button>
            <button type="button" onClick={() => auth('up')}>Konto erstellen</button>
          </div>
        </form>
      )}
      {msg && <p className="muted">{msg}</p>}
    </section>
  )
}

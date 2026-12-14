import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../supabase'
import { syncNow } from '../sync'

export default function Account() {
  const [session, setSession] = useState<Session | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase)
    return (
      <section>
        <h1>Sync</h1>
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
      setMsg(`Fehler: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <section>
      <h1>Sync</h1>
      {session ? (
        <>
          <p>Angemeldet als <strong>{session.user.email}</strong>. Die App gleicht sich automatisch ab.</p>
          <div className="row">
            <button className="primary" onClick={sync}>Jetzt synchronisieren</button>
            <button onClick={() => supabase!.auth.signOut()}>Abmelden</button>
          </div>
        </>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); auth('in') }}>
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

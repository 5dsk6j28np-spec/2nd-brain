import { useEffect, useState, type ReactNode } from 'react'
import { IconCards, IconFocus, IconNotes, IconProfile, IconSearch, IconToday, IconTodo } from './icons'
import Today from './views/Today'
import Planner from './views/Planner'
import Decks from './views/Decks'
import Notes from './views/Notes'
import Focus from './views/Focus'
import Profile from './views/Profile'
import Search from './components/Search'

export type Tab = 'today' | 'todos' | 'decks' | 'notes' | 'focus' | 'profile'
export type Go = (t: Tab, id?: string) => void

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'today', label: 'Heute', icon: <IconToday /> },
  { id: 'todos', label: 'Planer', icon: <IconTodo /> },
  { id: 'decks', label: 'Karten', icon: <IconCards /> },
  { id: 'notes', label: 'Notizen', icon: <IconNotes /> },
  { id: 'focus', label: 'Fokus', icon: <IconFocus /> },
  { id: 'profile', label: 'Statistik', icon: <IconProfile /> },
]

export default function App() {
  const [tab, setTabState] = useState<Tab>('today')
  const [target, setTarget] = useState<string | undefined>()
  const [searching, setSearching] = useState(false)
  const go: Go = (t, id) => {
    setTabState(t)
    setTarget(id)
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearching(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">2nd Brain</div>
        <button className="nav-item search-item" onClick={() => setSearching(true)}>
          <IconSearch /> Suchen <kbd>⌘K</kbd>
        </button>
        {TABS.map((t) => (
          <button key={t.id} className={`nav-item ${tab === t.id ? 'active' : ''}`} onClick={() => go(t.id)}>
            {t.icon}
            {t.label}
          </button>
        ))}
      </nav>
      <button className="search-fab" onClick={() => setSearching(true)} aria-label="Suchen"><IconSearch /></button>
      <main key={tab + (target ?? '')}>
        {tab === 'today' && <Today go={go} />}
        {tab === 'todos' && <Planner initial={target === 'exams' ? 'exams' : 'todos'} />}
        {tab === 'decks' && <Decks initialId={target} />}
        {tab === 'notes' && <Notes initialId={target} />}
        {tab === 'focus' && <Focus />}
        {tab === 'profile' && <Profile />}
      </main>
      {searching && <Search go={go} onClose={() => setSearching(false)} />}
    </div>
  )
}

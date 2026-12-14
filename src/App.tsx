import { useState, type ReactNode } from 'react'
import { IconCards, IconNotes, IconProfile, IconToday, IconTodo } from './icons'
import Today from './views/Today'
import Todos from './views/Todos'
import Decks from './views/Decks'
import Notes from './views/Notes'
import Profile from './views/Profile'

export type Tab = 'today' | 'todos' | 'decks' | 'notes' | 'profile'

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'today', label: 'Heute', icon: <IconToday /> },
  { id: 'todos', label: 'Aufgaben', icon: <IconTodo /> },
  { id: 'decks', label: 'Karten', icon: <IconCards /> },
  { id: 'notes', label: 'Notizen', icon: <IconNotes /> },
  { id: 'profile', label: 'Statistik', icon: <IconProfile /> },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('today')

  return (
    <div className="app">
      <nav className="sidebar">
        <div className="brand">2nd Brain</div>
        {TABS.map((t) => (
          <button key={t.id} className={`nav-item ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.icon}
            {t.label}
          </button>
        ))}
      </nav>
      <main key={tab}>
        {tab === 'today' && <Today go={setTab} />}
        {tab === 'todos' && <Todos />}
        {tab === 'decks' && <Decks />}
        {tab === 'notes' && <Notes />}
        {tab === 'profile' && <Profile />}
      </main>
    </div>
  )
}

import { useState } from 'react'
import Today from './views/Today'
import Decks from './views/Decks'
import Notes from './views/Notes'

export type Tab = 'today' | 'decks' | 'notes'

const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Heute' },
  { id: 'decks', label: 'Karteikarten' },
  { id: 'notes', label: 'Notizen' },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('today')

  return (
    <div className="app">
      <nav className="tabs">
        <span className="brand">2nd Brain</span>
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      <main>
        {tab === 'today' && <Today go={setTab} />}
        {tab === 'decks' && <Decks />}
        {tab === 'notes' && <Notes />}
      </main>
    </div>
  )
}

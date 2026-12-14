import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { describeSyncError, startAutoSync } from './sync'
import './styles.css'

registerSW({ immediate: true })
startAutoSync((e) => console.warn('Sync fehlgeschlagen:', describeSyncError(e)))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

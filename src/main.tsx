import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'

// Register service worker via vite-plugin-pwa (single source of truth)
registerSW({
  onNeedRefresh() {
    // New content available — could show UI prompt to user
  },
  onOfflineReady() {
    // App ready to work offline
  },
})

const root = document.getElementById('root')!
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Let the router and data requests start while the opening screen is visible.
const splash = document.querySelector<HTMLElement>('.splash')
if (splash) {
  // The WebP plays once for three seconds. Give slow downloads up to one
  // extra second without blocking access to the PIN form indefinitely.
  const logo = splash.querySelector('img')!
  const resource = performance.getEntriesByName(logo.currentSrc, 'resource')[0]
  const start = resource ? Math.min(resource.startTime + resource.duration, 1000) : 1000
  window.setTimeout(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    splash.style.opacity = '0'
    window.setTimeout(() => {
      splash.remove()
      root.inert = false
    }, reduced ? 0 : 240)
  }, Math.max(0, start + 3000 - performance.now()))
}

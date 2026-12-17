import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ui/styles.css'
import { App } from './App'
import { ROUTES, TWIN_NOTES } from './shell/routes'
import { STORAGE_KEY } from './state/store'

/**
 * Introspection hook. The smoke harness reads the REAL route registry from here rather
 * than keeping a second copy that could drift, and a human debugging the app can see the
 * same facts in the console.
 */
declare global {
  interface Window {
    __BOTVOX__?: {
      version: string
      storageKey: string
      routes: Array<{ id: string; ws: string; path: string; label: string; twin?: string }>
      twins: Array<{ a: string; b: string; subject: string }>
    }
  }
}

window.__BOTVOX__ = {
  version: '1.0.0',
  storageKey: STORAGE_KEY,
  routes: ROUTES.map((r) => ({ id: r.id, ws: r.ws, path: r.path, label: r.label, ...(r.twin ? { twin: r.twin } : {}) })),
  twins: TWIN_NOTES.map((t) => ({ a: t.a, b: t.b, subject: t.subject })),
}

const el = document.getElementById('root')
if (!el) throw new Error('#root is missing from index.html')

createRoot(el).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// The installable "app" target. The webapp works without it; this adds offline boot.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(new URL('./sw.js', document.baseURI).href).catch(() => {
      /* offline boot unavailable (e.g. opened from file://) — the app still runs */
    })
  })
}

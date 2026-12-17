import { useSyncExternalStore } from 'react'
import { DEFAULT_ROUTE, ROUTE_BY_PATH, type RouteDef } from './routes'
import type { Workspace } from '../state/types'

/**
 * Hash routing, deliberately: the build ships as a static bundle that must work from
 * `file://`, from a sub-path on GitHub Pages and from a service-worker cache with no
 * server rewrite rules. A history router would 404 in two of those three.
 *
 * Shape: #/commerce/orders?order=or_3
 */

const listeners = new Set<() => void>()
let current = read()

function read(): { path: string; query: URLSearchParams } {
  const raw = globalThis.location?.hash?.slice(1) ?? ''
  const [path = '', qs = ''] = raw.split('?')
  return { path: path || DEFAULT_ROUTE.commerce, query: new URLSearchParams(qs) }
}

function onHashChange() {
  current = read()
  for (const l of Array.from(listeners)) l()
}

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', onHashChange)
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

const snapshot = () => current

export function navigate(path: string, params?: Record<string, string>): void {
  const qs = params && Object.keys(params).length > 0 ? `?${new URLSearchParams(params).toString()}` : ''
  const next = `#${path}${qs}`
  if (globalThis.location && globalThis.location.hash !== next) {
    globalThis.location.hash = next
  } else {
    // Same hash: force a re-read so a repeat click still resets query params.
    onHashChange()
  }
}

export function href(path: string, params?: Record<string, string>): string {
  const qs = params && Object.keys(params).length > 0 ? `?${new URLSearchParams(params).toString()}` : ''
  return `#${path}${qs}`
}

export interface Location {
  path: string
  route: RouteDef
  ws: Workspace
  query: URLSearchParams
}

export function useLocation(): Location {
  const snap = useSyncExternalStore(subscribe, snapshot, snapshot)
  const route = ROUTE_BY_PATH.get(snap.path)
  if (route) return { path: snap.path, route, ws: route.ws, query: snap.query }
  // Unknown path: fall back to the commerce home rather than rendering nothing.
  const fallback = ROUTE_BY_PATH.get(DEFAULT_ROUTE.commerce)
  if (!fallback) throw new Error('route registry is missing the default commerce route')
  return { path: fallback.path, route: fallback, ws: fallback.ws, query: new URLSearchParams() }
}

/** Used by the workspace switcher: jump to the other half's home screen. */
export function goWorkspace(ws: Workspace): void {
  navigate(DEFAULT_ROUTE[ws])
}

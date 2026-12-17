import { useSyncExternalStore } from 'react'
import { buildSeed } from './seed'
import type { AppState } from './types'

const KEY = 'botvox.state.v1'
const SCHEMA = 1

const listeners = new Set<() => void>()
let state: AppState = load()

function load(): AppState {
  try {
    const raw = globalThis.localStorage?.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>
      // Only accept a snapshot of the current schema; anything else is rebuilt from seed
      // rather than half-migrated, because a half-migrated store is a silent-data bug.
      if (parsed && parsed.version === SCHEMA && Array.isArray(parsed.conversations)) {
        return parsed as AppState
      }
    }
  } catch {
    /* corrupt snapshot — fall through to a clean seed */
  }
  return buildSeed()
}

function persist(): void {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(state))
  } catch {
    /* quota or private mode — the app still works, it just will not survive reload */
  }
}

/**
 * Write the seed out immediately. Without this a fresh visit holds the world only in
 * memory until the first mutation, so a reload before any edit silently reseeds and any
 * reader of the snapshot (the smoke harness, the Data tab) sees nothing at all.
 */
persist()

export function getState(): AppState {
  return state
}

/** Currency and locale actually applied by the formatters. */
export function getFormat(): { locale: string; currency: string; symbol: string } {
  const currency = state.commerceSettings.currency
  const symbol = currency === 'VND' ? '\u20ab' : currency === 'USD' ? '$' : '\u20b1'
  return { locale: state.prefs.locale === 'vi' ? 'vi-VN' : 'en-PH', currency, symbol }
}

/**
 * Replace the state. `update` must return a NEW object (never mutate `prev`), because
 * `useSyncExternalStore` compares snapshots by reference to decide on a re-render.
 */
export function setState(update: (prev: AppState) => AppState): void {
  const next = update(state)
  if (next === state) return
  state = next
  persist()
  // Copy before iterating: a listener may unsubscribe during notification.
  for (const l of Array.from(listeners)) l()
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Whole-state hook. The snapshot is one stable object, so this is loop-safe. */
export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getState, getState)
}

/** Wipes the snapshot and rebuilds from seed. Used by Settings and by the smoke harness. */
export function resetState(): void {
  try {
    globalThis.localStorage?.removeItem(KEY)
  } catch { /* ignore */ }
  setState(() => buildSeed())
}

let counter = 0
export function uid(prefix: string): string {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}`
}

export const STORAGE_KEY = KEY

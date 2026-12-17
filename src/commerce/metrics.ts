import type { Conversation } from '../state/types'

/**
 * Median time from a customer's message to the next HUMAN reply, measured across every
 * thread that actually has such a pair. This used to be a hardcoded "4m 12s" under the
 * caption "derived from thread timestamps", which was a lie about provenance; it is now
 * computed, and `samples` is reported so the figure can be judged.
 */
export function medianFirstReply(conversations: Conversation[]): { seconds: number | null; samples: number } {
  const gaps: number[] = []
  for (const c of conversations) {
    for (let i = 0; i < c.messages.length - 1; i++) {
      const a = c.messages[i]
      const b = c.messages[i + 1]
      if (!a || !b) continue
      if (a.author !== 'customer' || b.author !== 'agent') continue
      const d = (Date.parse(b.at) - Date.parse(a.at)) / 1000
      if (Number.isFinite(d) && d >= 0) gaps.push(d)
      break // first reply only, per thread
    }
  }
  if (gaps.length === 0) return { seconds: null, samples: 0 }
  gaps.sort((x, y) => x - y)
  const mid = Math.floor(gaps.length / 2)
  const seconds = gaps.length % 2 === 0
    ? Math.round(((gaps[mid - 1] ?? 0) + (gaps[mid] ?? 0)) / 2)
    : Math.round(gaps[mid] ?? 0)
  return { seconds, samples: gaps.length }
}

export function duration(seconds: number | null): string {
  if (seconds === null) return '\u2014'
  if (seconds < 60) return `${seconds}s`
  const m = Math.floor(seconds / 60)
  if (m < 60) return `${m}m ${String(seconds % 60).padStart(2, '0')}s`
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

/**
 * Bot deflection: the share of threads whose replies came only from a flow, never from a
 * teammate. Derived from message authors, not assumed.
 */
export function botDeflection(conversations: Conversation[]): { deflected: number; total: number } {
  const answered = conversations.filter((c) => c.messages.some((m) => m.author !== 'customer'))
  const deflected = answered.filter((c) => c.messages.every((m) => m.author !== 'agent'))
  return { deflected: deflected.length, total: answered.length }
}

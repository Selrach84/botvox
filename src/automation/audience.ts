import type { Person, Segment } from '../state/types'

export const WINDOW_MS = 24 * 3_600_000

export const insideWindow = (lastBotInteractionAt: string | null): boolean =>
  lastBotInteractionAt !== null && Date.now() - Date.parse(lastBotInteractionAt) < WINDOW_MS

/**
 * How many subscribers a push would actually land on.
 *
 * The seeded segment rows carry a human-readable rule and a headline count. Reach is
 * computed from the real people list instead of trusting that count, and it always
 * excludes opted-out subscribers — the Subscribers screen promises exactly that
 * ("excluded from every push and sequence"), so the number has to honour it.
 */
export function subscriberReach(segment: Segment | undefined, people: Person[], labelIdByName: Map<string, string>): number {
  const eligible = people.filter((p) => p.automation.subscribed && !p.automation.optedOut)
  if (!segment) return 0
  switch (segment.id) {
    case 'sg_all_subs':
      return eligible.length
    case 'sg_quiz': {
      const id = labelIdByName.get('finished_quiz')
      return id ? eligible.filter((p) => p.automation.labelIds.includes(id)).length : 0
    }
    case 'sg_cart_abandon': {
      const id = labelIdByName.get('abandoned_cart')
      return id ? eligible.filter((p) => p.automation.labelIds.includes(id)).length : 0
    }
    case 'sg_in_window':
      return eligible.filter((p) => insideWindow(p.automation.lastBotInteractionAt)).length
    default:
      // A segment created after the seed has no resolver yet; fall back to its own count
      // but never report more than the eligible population.
      return Math.min(segment.count, eligible.length)
  }
}

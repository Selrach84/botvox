import type { AppState } from './types'

export type PermissionKey = 'inbox' | 'orders' | 'settings' | 'broadcast'

export const PERMISSION_LABEL: Record<PermissionKey, string> = {
  inbox: 'answer conversations',
  orders: 'create and move orders',
  settings: 'change commerce settings',
  broadcast: 'create and send marketing broadcasts',
}

/**
 * Does the role the app is currently behaving as hold this permission?
 *
 * The permission grid used to be decorative: it stored a matrix nothing ever read, under a
 * caption promising "Changes apply immediately". It now gates the real controls, and the
 * role it is evaluated against is `prefs.viewAsRole` so a single-account demo can still
 * show the gate working.
 */
export function can(s: AppState, key: PermissionKey): boolean {
  const role = s.prefs.viewAsRole
  return s.commerceSettings.permissions[role]?.[key] ?? false
}

export function blockedReason(s: AppState, key: PermissionKey): string {
  return `The ${s.prefs.viewAsRole} role cannot ${PERMISSION_LABEL[key]}. Change it in Commerce settings → Permissions.`
}

/** Is this channel inside the Commerce workspace's current scope? */
export const inScope = (channelId: string, scope: string): boolean => scope === 'all' || channelId === scope

/**
 * Round robin: the next agent in the rotation is the one currently carrying the fewest
 * open threads, which is deterministic, needs no stored pointer, and survives a reload.
 */
export function nextAssignee(s: AppState): string | null {
  const rota = s.commerceSettings.roundRobin.enabled
    ? s.agents.filter((a) => s.commerceSettings.roundRobin.agentIds.includes(a.id))
    : []
  if (rota.length === 0) return null
  const load = (id: string) => s.conversations.filter((c) => c.assigneeId === id && c.status !== 'resolved').length
  return [...rota].sort((a, b) => load(a.id) - load(b.id) || a.id.localeCompare(b.id))[0]?.id ?? null
}

/** Is the business open right now, per the bot's working-hours setting? */
export function insideWorkingHours(s: AppState, at: Date = new Date()): boolean {
  const wh = s.botSettings.workingHours
  if (!wh.enabled) return true
  if (!wh.days.includes(at.getDay())) return false
  const mins = at.getHours() * 60 + at.getMinutes()
  const parse = (v: string) => {
    const [h = '0', m = '0'] = v.split(':')
    return Number(h) * 60 + Number(m)
  }
  const from = parse(wh.from)
  const to = parse(wh.to)
  return from <= to ? mins >= from && mins < to : mins >= from || mins < to
}

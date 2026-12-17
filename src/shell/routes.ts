import type { IconName } from '../ui/icons'
import type { Workspace } from '../state/types'

/**
 * The single source of truth for the information architecture.
 *
 * The nav, the command palette, the breadcrumb and the smoke harness all read THIS array,
 * so a route cannot exist in one of them and be missing from another.
 *
 * `twin` is the anti-confusion wiring: when a capability exists under a similar name in two
 * places, each side names the other, and both screens render a note saying which is which.
 *
 * `TWIN_NOTES` below is the audited list of those pairs. It covers cross-workspace pairs
 * AND same-workspace pairs that read alike (two keyword engines, two schedulers), because
 * a user lost between Triggers and Comment rules is just as lost as one in the wrong half.
 * The smoke harness asserts a note on every screen named here.
 */
export interface RouteDef {
  id: string
  ws: Workspace
  path: string
  label: string
  group: string
  icon: IconName
  /** One line, shown in the command palette and as the page subtitle. */
  blurb: string
  /** Route id of the same-sounding feature in the other workspace. */
  twin?: string
  /** True for pages that own the full viewport and scroll internally. */
  flush?: boolean
}

export const WORKSPACES: Record<Workspace, { label: string; tagline: string; icon: IconName; lineage: string }> = {
  commerce: {
    label: 'Commerce',
    tagline: 'humans sell',
    icon: 'commerce',
    lineage: 'Pancake-style selling surface',
  },
  automation: {
    label: 'Automation',
    tagline: 'bots work',
    icon: 'automation',
    lineage: 'BotCake-style bot studio',
  },
}

export const ROUTES: RouteDef[] = [
  // ------------------------------------------------------------- COMMERCE
  {
    id: 'c.dashboard', ws: 'commerce', path: '/commerce/dashboard', label: 'Dashboard', group: 'Overview', icon: 'dashboard',
    blurb: 'Today\u2019s selling numbers: revenue, orders, reply speed and the live channel strip.',
    twin: 'a.overview',
  },
  {
    id: 'c.conversations', ws: 'commerce', path: '/commerce/conversations', label: 'Conversations', group: 'Sell', icon: 'inbox',
    blurb: 'The human inbox. One thread per customer across every connected channel.',
    twin: 'a.subscribers', flush: true,
  },
  {
    id: 'c.orders', ws: 'commerce', path: '/commerce/orders', label: 'Orders', group: 'Sell', icon: 'orders',
    blurb: 'Pancake-POS order pipeline: new, confirmed, packed, shipped, completed.',
  },
  {
    id: 'c.products', ws: 'commerce', path: '/commerce/products', label: 'Products', group: 'Sell', icon: 'product',
    blurb: 'The POS catalogue and live stock counts behind every order line.',
  },
  {
    id: 'c.customers', ws: 'commerce', path: '/commerce/customers', label: 'Customers', group: 'Sell', icon: 'customers',
    blurb: 'CRM records: spend, order history, tags and notes per person.',
    twin: 'a.subscribers',
  },
  {
    id: 'c.posts', ws: 'commerce', path: '/commerce/posts', label: 'Posts', group: 'Reach', icon: 'post',
    blurb: 'Published, scheduled and draft content across your pages.',
    twin: 'a.comments',
  },
  {
    id: 'c.broadcast', ws: 'commerce', path: '/commerce/broadcast', label: 'Marketing broadcast', group: 'Reach', icon: 'megaphone',
    blurb: 'A human-written promo sent to a CUSTOMER segment across channels.',
    twin: 'a.broadcast',
  },
  {
    id: 'c.statistics', ws: 'commerce', path: '/commerce/statistics', label: 'Statistics', group: 'Measure', icon: 'stats',
    blurb: 'Overview, connection, engagement, ad statistics, review and export.',
    twin: 'a.analytics',
  },
  {
    id: 'c.channels', ws: 'commerce', path: '/commerce/channels', label: 'Channels', group: 'Setup', icon: 'channels',
    blurb: 'Connected pages and accounts: Messenger, Instagram, WhatsApp, TikTok, Zalo.',
  },
  {
    id: 'c.callcenter', ws: 'commerce', path: '/commerce/call-center', label: 'Call center', group: 'Setup', icon: 'phone',
    blurb: 'Inbound and outbound call log tied to customer records.',
  },
  {
    id: 'c.settings', ws: 'commerce', path: '/commerce/settings', label: 'Commerce settings', group: 'Setup', icon: 'settings',
    blurb: 'General, tags, replying helper, display, round robin, permissions, AI assistant.',
    twin: 'a.settings',
  },

  // ----------------------------------------------------------- AUTOMATION
  {
    id: 'a.overview', ws: 'automation', path: '/automation/overview', label: 'Bot overview', group: 'Overview', icon: 'dashboard',
    blurb: 'What the bot did: subscribers gained, flows entered, automated replies sent.',
    twin: 'c.dashboard',
  },
  {
    id: 'a.flows', ws: 'automation', path: '/automation/flows', label: 'Flow builder', group: 'Build', icon: 'flow',
    blurb: 'The canvas. Drag nodes, wire quick replies to conditions, publish a flow.',
    flush: true,
  },
  {
    id: 'a.triggers', ws: 'automation', path: '/automation/triggers', label: 'Triggers', group: 'Build', icon: 'trigger',
    blurb: 'Keyword rules that drop a subscriber into a flow.',
  },
  {
    id: 'a.sequences', ws: 'automation', path: '/automation/sequences', label: 'Sequences', group: 'Build', icon: 'sequence',
    blurb: 'Timed drips: flow, wait, flow — enrolled once and run on a clock.',
  },
  {
    id: 'a.menu', ws: 'automation', path: '/automation/persistent-menu', label: 'Persistent menu', group: 'Build', icon: 'menu',
    blurb: 'The always-visible Messenger menu and what each entry opens.',
  },
  {
    id: 'a.broadcast', ws: 'automation', path: '/automation/broadcast', label: 'Bot broadcast', group: 'Send', icon: 'megaphone',
    blurb: 'A bot push that drops SUBSCRIBERS into a flow, bound by the 24-hour window.',
    twin: 'c.broadcast',
  },
  {
    id: 'a.comments', ws: 'automation', path: '/automation/comment-rules', label: 'Comment rules', group: 'Send', icon: 'comment',
    blurb: 'Keyword-to-reply automation on post comments, with auto-hide and private reply.',
    twin: 'c.posts',
  },
  {
    id: 'a.subscribers', ws: 'automation', path: '/automation/subscribers', label: 'Subscribers', group: 'Audience', icon: 'users',
    blurb: 'Everyone the bot has enrolled, with labels, custom fields and window state.',
    twin: 'c.customers',
  },
  {
    id: 'a.growth', ws: 'automation', path: '/automation/growth-tools', label: 'Growth tools', group: 'Audience', icon: 'growth',
    blurb: 'Ref links, m.me, checkbox plugin, website widget and the JSON entry point.',
  },
  {
    id: 'a.analytics', ws: 'automation', path: '/automation/analytics', label: 'Bot analytics', group: 'Measure', icon: 'analytics',
    blurb: 'Flow funnels, node drop-off and keyword hit rates.',
    twin: 'c.statistics',
  },
  {
    id: 'a.settings', ws: 'automation', path: '/automation/settings', label: 'Bot settings', group: 'Setup', icon: 'botsettings',
    blurb: 'Handover protocol, working hours, AI reply, welcome and default flows.',
    twin: 'c.settings',
  },
]

export const ROUTE_BY_ID = new Map(ROUTES.map((r) => [r.id, r]))
export const ROUTE_BY_PATH = new Map(ROUTES.map((r) => [r.path, r]))

export const DEFAULT_ROUTE: Record<Workspace, string> = {
  commerce: '/commerce/dashboard',
  automation: '/automation/overview',
}

export function routesFor(ws: Workspace): RouteDef[] {
  return ROUTES.filter((r) => r.ws === ws)
}

/** Nav groups in declaration order, without relying on object key ordering. */
export function groupsFor(ws: Workspace): Array<{ group: string; items: RouteDef[] }> {
  const out: Array<{ group: string; items: RouteDef[] }> = []
  for (const r of routesFor(ws)) {
    const last = out[out.length - 1]
    if (last && last.group === r.group) last.items.push(r)
    else out.push({ group: r.group, items: [r] })
  }
  return out
}

/**
 * The pairs that could confuse someone, with the sentence that separates them.
 * Rendered by the "What's the difference?" explainer and asserted by the smoke harness.
 */
export const TWIN_NOTES: Array<{ a: string; b: string; subject: string; aSays: string; bSays: string }> = [
  {
    a: 'c.broadcast', b: 'a.broadcast', subject: 'Broadcast',
    aSays: 'You write the message. It goes to a CUSTOMER segment on the channels you tick.',
    bSays: 'The bot sends a FLOW to SUBSCRIBERS, and Messenger\u2019s 24-hour window applies.',
  },
  {
    a: 'c.customers', b: 'a.subscribers', subject: 'People',
    aSays: 'Customers are CRM records: spend, orders, tags, notes.',
    bSays: 'Subscribers are bot records: labels, custom fields, opt-in and window state.',
  },
  {
    a: 'c.posts', b: 'a.comments', subject: 'Posts and their comments',
    aSays: 'Posts is where content lives \u2014 publish, schedule, read engagement.',
    bSays: 'Comment rules is where a post\u2019s comments get answered automatically.',
  },
  {
    a: 'c.statistics', b: 'a.analytics', subject: 'Reporting',
    aSays: 'Statistics measures the BUSINESS: revenue, response time, ad spend.',
    bSays: 'Bot analytics measures the BOT: flow funnels, node drop-off, keyword hits.',
  },
  {
    a: 'c.dashboard', b: 'a.overview', subject: 'Home screen',
    aSays: 'Dashboard answers "how is the shop doing today".',
    bSays: 'Bot overview answers "what did the automation do today".',
  },
  {
    a: 'c.settings', b: 'a.settings', subject: 'Settings',
    aSays: 'Commerce settings govern the TEAM: tags, routing, permissions, templates.',
    bSays: 'Bot settings govern the BOT: handover, hours, AI reply, default flows.',
  },
  {
    a: 'c.conversations', b: 'a.subscribers', subject: 'Who is talking',
    aSays: 'Conversations are live threads a teammate can answer right now.',
    bSays: 'Subscribers is the standing audience the bot may message later.',
  },
  // ---- same-workspace pairs that read alike ----
  {
    a: 'a.triggers', b: 'a.comments', subject: 'Keyword automation (two different engines)',
    aSays: 'Triggers fire on a keyword in a DIRECT MESSAGE and start a flow for that person.',
    bSays: 'Comment rules fire on a keyword in a POST COMMENT, and can reply publicly, reply privately and hide the comment.',
  },
  {
    a: 'a.sequences', b: 'a.broadcast', subject: 'Sending a flow: on a clock or right now',
    aSays: 'A sequence enrols someone once, then runs its steps on a delay for each person individually.',
    bSays: 'A bot broadcast fires once, to a whole segment, at a single moment.',
  },
  {
    a: 'c.posts', b: 'a.sequences', subject: 'Scheduling',
    aSays: 'A scheduled POST goes out at a wall-clock time, the same moment for everyone.',
    bSays: 'A sequence delay is measured per person from when they were enrolled, so no two people get it at the same time.',
  },
]

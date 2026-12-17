/**
 * BOTVOX domain model.
 *
 * The model is deliberately split three ways, and the split is the product:
 *
 *   shared/      entities BOTH workspaces legitimately touch (people, channels, pages)
 *   commerce/    Pancake-lineage entities — what HUMANS do: sell, reply, fulfil
 *   automation/  BotCake-lineage entities — what BOTS do: trigger, flow, blast
 *
 * Nothing in commerce/ may be renamed to look like automation/ or vice-versa, because the
 * one thing this app must never do is make the operator unsure which half they are in.
 */

export type Workspace = 'commerce' | 'automation'

/** Where a human conversation or a bot subscriber came from. */
export type ChannelKind = 'messenger' | 'instagram' | 'whatsapp' | 'tiktok' | 'zalo'

export type Theme = 'light' | 'dark'
export type Density = 'comfortable' | 'compact'
export type Locale = 'en' | 'vi'

// ---------------------------------------------------------------- shared

/** A connected page / account. Both workspaces read it; only Channels edits it. */
export interface ChannelAccount {
  id: string
  kind: ChannelKind
  name: string
  handle: string
  connected: boolean
  lastSyncAt: string
  followers: number
  /** Automation can only attach a bot to channels that support one. */
  botCapable: boolean
}

/**
 * THE BRIDGE ENTITY. One human being, two faces:
 *   - `commerce` is who they are to a seller (spend, orders, CRM tags)
 *   - `automation` is who they are to a bot (subscriber state, labels, custom fields)
 * BOTVOX always shows both faces together so nobody thinks they are two different records.
 */
export interface Person {
  id: string
  name: string
  avatarHue: number
  channelId: string
  phone: string
  email: string
  commerce: {
    tagIds: string[]
    firstSeenAt: string
    note: string
    /**
     * Order count and lifetime spend are deliberately NOT stored here. They are derived
     * from the order list by `customerStats` in src/commerce/money.ts, because a stored
     * copy drifts the moment an order is created, cancelled or deleted — and three screens
     * were showing three different answers for the same customer.
     */
  }
  automation: {
    /** False means they chat with humans but no bot ever enrolled them. */
    subscribed: boolean
    subscribedAt: string | null
    labelIds: string[]
    customFields: Record<string, string>
    lastBotInteractionAt: string | null
    /** Messenger's 24h standard-messaging window, computed from lastBotInteractionAt. */
    optedOut: boolean
  }
}

export interface Agent {
  id: string
  name: string
  role: 'owner' | 'admin' | 'agent' | 'viewer'
  online: boolean
  avatarHue: number
}

// ---------------------------------------------------------------- commerce

export interface ConversationTag {
  id: string
  name: string
  color: string
}

export type MessageAuthor = 'customer' | 'agent' | 'bot'

export interface Message {
  id: string
  author: MessageAuthor
  /** Which agent or which flow produced it — kept so the inbox can say who answered. */
  authorRef: string
  text: string
  at: string
}

export type ConversationStatus = 'open' | 'pending' | 'resolved' | 'spam'

export interface Conversation {
  id: string
  personId: string
  channelId: string
  messages: Message[]
  tagIds: string[]
  unread: number
  assigneeId: string | null
  status: ConversationStatus
  starred: boolean
  /**
   * The single most important field for the distinction: who is currently driving
   * this thread. 'bot' threads carry a banner that links into AUTOMATION.
   */
  drivenBy: 'human' | 'bot'
  /** Set when drivenBy === 'bot'; names the flow in the automation workspace. */
  activeFlowId: string | null
  lastAt: string
}

export type OrderStatus = 'new' | 'confirmed' | 'packed' | 'shipped' | 'completed' | 'cancelled'

export interface OrderItem {
  productId: string
  qty: number
  unitPrice: number
}

export interface Order {
  id: string
  code: string
  personId: string
  channelId: string
  items: OrderItem[]
  status: OrderStatus
  shippingFee: number
  discount: number
  note: string
  createdAt: string
  /** Which conversation it was sold in, so the inbox can deep-link to it. */
  conversationId: string | null
}

export interface Product {
  id: string
  sku: string
  name: string
  category: string
  price: number
  stock: number
  hue: number
  active: boolean
}

export type PostStatus = 'published' | 'scheduled' | 'draft'

export interface Post {
  id: string
  channelId: string
  text: string
  status: PostStatus
  at: string
  likes: number
  comments: number
  shares: number
  reach: number
}

export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'paused'

/**
 * COMMERCE broadcast. A marketing message a HUMAN composes and sends to CUSTOMERS
 * across channels. Sibling of, and NOT the same thing as, `BotBroadcast`.
 */
export interface MarketingBroadcast {
  id: string
  title: string
  channelKinds: ChannelKind[]
  segmentId: string
  body: string
  scheduledFor: string | null
  status: CampaignStatus
  audience: number
  delivered: number
  opened: number
  clicked: number
  createdAt: string
}

export interface CallLog {
  id: string
  personId: string
  direction: 'inbound' | 'outbound'
  durationSec: number
  at: string
  outcome: 'answered' | 'missed' | 'voicemail'
  agentId: string | null
}

export interface ReplyTemplate {
  id: string
  shortcut: string
  text: string
}

export interface CommerceSettings {
  businessName: string
  timezone: string
  currency: string
  autoAssign: boolean
  roundRobin: { enabled: boolean; agentIds: string[] }
  replyTemplates: ReplyTemplate[]
  permissions: Record<Agent['role'], { inbox: boolean; orders: boolean; settings: boolean; broadcast: boolean }>
  aiAssistant: { enabled: boolean; tone: 'friendly' | 'formal' | 'short'; autoSuggest: boolean }
}

// ---------------------------------------------------------------- automation

export type FlowNodeKind = 'trigger' | 'message' | 'quickReply' | 'condition' | 'action' | 'delay'

export interface FlowNode {
  id: string
  kind: FlowNodeKind
  title: string
  body: string
  x: number
  y: number
  /** quickReply buttons / condition branches / action target, depending on kind. */
  options: string[]
}

export interface FlowEdge {
  id: string
  from: string
  to: string
  /** Which option index of `from` this edge leaves by; null = the default exit. */
  viaOption: number | null
}

export type FlowStatus = 'live' | 'paused' | 'draft'

export interface Flow {
  id: string
  name: string
  status: FlowStatus
  channelId: string
  nodes: FlowNode[]
  edges: FlowEdge[]
  stats: { entered: number; completed: number }
}

export interface Trigger {
  id: string
  keyword: string
  matchType: 'exact' | 'contains' | 'regex'
  flowId: string
  enabled: boolean
  hits: number
}

export interface SequenceStep {
  id: string
  delayHours: number
  flowId: string
}

export interface Sequence {
  id: string
  name: string
  enabled: boolean
  steps: SequenceStep[]
  enrolled: number
}

/**
 * AUTOMATION broadcast. A BOT push that drops SUBSCRIBERS into a flow, bound by the
 * Messenger 24-hour window and a message tag. Sibling of, and NOT the same thing as,
 * `MarketingBroadcast`.
 */
export interface BotBroadcast {
  id: string
  title: string
  flowId: string
  segmentId: string
  messageTag: 'CONFIRMED_EVENT_UPDATE' | 'POST_PURCHASE_UPDATE' | 'ACCOUNT_UPDATE' | 'NONE'
  insideWindow24h: boolean
  scheduledFor: string | null
  status: CampaignStatus
  reach: number
  delivered: number
  opened: number
  clicked: number
  createdAt: string
}

export interface CommentRule {
  id: string
  postId: string
  keyword: string
  publicReply: string
  privateReplyFlowId: string | null
  autoHide: boolean
  autoLike: boolean
  enabled: boolean
  triggered: number
}

export type GrowthToolKind = 'refLink' | 'mme' | 'checkbox' | 'chatWidget' | 'jsonApi'

export interface GrowthTool {
  id: string
  kind: GrowthToolKind
  name: string
  flowId: string
  enabled: boolean
  clicks: number
  optIns: number
}

export interface MenuItem {
  id: string
  label: string
  type: 'flow' | 'url' | 'postback'
  target: string
  parentId: string | null
}

export interface BotLabel {
  id: string
  name: string
  color: string
}

export interface BotSettings {
  handover: { enabled: boolean; targetApp: string }
  workingHours: { enabled: boolean; from: string; to: string; days: number[] }
  aiReply: { enabled: boolean; persona: string; fallbackToHuman: boolean }
  welcomeMessageFlowId: string
  defaultReplyFlowId: string
  typingIndicator: boolean
  markSeen: boolean
}

// ---------------------------------------------------------------- segments

/** Audience segment. Shared shape, but each row declares which workspace owns it. */
export interface Segment {
  id: string
  name: string
  owner: Workspace
  description: string
  count: number
}

// ---------------------------------------------------------------- root

export interface Prefs {
  theme: Theme
  density: Density
  locale: Locale
  sidebarCollapsed: boolean
  /** Shown once; the explainer that teaches the two-workspace split. */
  seenDistinctionTour: boolean
  /**
   * Which role the app behaves as. The permission grid in Commerce settings used to be a
   * placebo — it wrote state nothing read. Switching this makes the grid govern the app
   * for real, which is also the only honest way to demonstrate it from a single account.
   */
  viewAsRole: Agent['role']
  /**
   * Channel scope for the Commerce workspace. 'all' means every connected channel; any
   * other value narrows the inbox, orders, posts and the dashboard to that one channel.
   */
  channelScope: string
}

export interface AppState {
  version: number
  prefs: Prefs
  // shared
  channels: ChannelAccount[]
  people: Person[]
  agents: Agent[]
  segments: Segment[]
  // commerce
  conversations: Conversation[]
  conversationTags: ConversationTag[]
  orders: Order[]
  products: Product[]
  posts: Post[]
  marketingBroadcasts: MarketingBroadcast[]
  calls: CallLog[]
  commerceSettings: CommerceSettings
  // automation
  flows: Flow[]
  triggers: Trigger[]
  sequences: Sequence[]
  botBroadcasts: BotBroadcast[]
  commentRules: CommentRule[]
  growthTools: GrowthTool[]
  menuItems: MenuItem[]
  botLabels: BotLabel[]
  botSettings: BotSettings
}

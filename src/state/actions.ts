import { nextAssignee } from './permissions'
import { setState, uid } from './store'
import type {
  AppState, BotBroadcast, BotSettings, CallLog, CommentRule, ConversationStatus, ConversationTag,
  Flow, FlowNode, FlowNodeKind, GrowthTool, MarketingBroadcast, MenuItem, Order, OrderStatus, Person,
  Post, Product, Prefs, Sequence, Trigger,
} from './types'

/**
 * Every mutation the UI can perform, in one place, split by workspace.
 *
 * Rule this file exists to enforce: a control in COMMERCE never calls an `automation.*`
 * action and vice-versa. The only functions allowed to touch both are under `bridge`,
 * and each of those is a crossing the UI labels out loud.
 */

const patch = (fn: (s: AppState) => Partial<AppState>) =>
  setState((s) => ({ ...s, ...fn(s) }))

const replace = <T extends { id: string }>(xs: T[], id: string, fn: (x: T) => T): T[] =>
  xs.map((x) => (x.id === id ? fn(x) : x))

// ---------------------------------------------------------------- shell

export const shell = {
  setPrefs: (p: Partial<Prefs>) => patch((s) => ({ prefs: { ...s.prefs, ...p } })),
  /** Narrow the whole Commerce workspace to one channel, or 'all' for every channel. */
  setChannelScope: (id: string) => patch((s) => ({ prefs: { ...s.prefs, channelScope: id } })),
  setViewAsRole: (role: AppState['prefs']['viewAsRole']) =>
    patch((s) => ({ prefs: { ...s.prefs, viewAsRole: role } })),
  toggleChannelConnected: (id: string) =>
    patch((s) => ({
      channels: replace(s.channels, id, (c) => ({
        ...c,
        connected: !c.connected,
        lastSyncAt: new Date().toISOString(),
      })),
    })),
  syncChannel: (id: string) =>
    patch((s) => ({
      channels: replace(s.channels, id, (c) => ({ ...c, lastSyncAt: new Date().toISOString() })),
    })),
}

// ---------------------------------------------------------------- commerce

export const commerce = {
  sendMessage: (conversationId: string, text: string, agentId: string) =>
    patch((s) => ({
      conversations: replace(s.conversations, conversationId, (c) => ({
        ...c,
        messages: [
          ...c.messages,
          { id: uid('msg'), author: 'agent' as const, authorRef: agentId, text, at: new Date().toISOString() },
        ],
        unread: 0,
        lastAt: new Date().toISOString(),
        // A human replying takes the thread off the bot. This is the handover, made real.
        drivenBy: 'human' as const,
        activeFlowId: null,
        // "Auto-assign on first customer message" and the round-robin rotation used to be
        // settings nothing read. An unassigned thread now picks up the next agent in the
        // rotation the moment a human answers it.
        assigneeId: c.assigneeId ?? (s.commerceSettings.autoAssign ? nextAssignee(s) : null),
      })),
    })),

  markRead: (conversationId: string) =>
    patch((s) => ({ conversations: replace(s.conversations, conversationId, (c) => ({ ...c, unread: 0 })) })),

  setConversationStatus: (conversationId: string, status: ConversationStatus) =>
    patch((s) => ({ conversations: replace(s.conversations, conversationId, (c) => ({ ...c, status })) })),

  toggleStar: (conversationId: string) =>
    patch((s) => ({ conversations: replace(s.conversations, conversationId, (c) => ({ ...c, starred: !c.starred })) })),

  assign: (conversationId: string, agentId: string | null) =>
    patch((s) => ({ conversations: replace(s.conversations, conversationId, (c) => ({ ...c, assigneeId: agentId })) })),

  toggleConversationTag: (conversationId: string, tagId: string) =>
    patch((s) => ({
      conversations: replace(s.conversations, conversationId, (c) => ({
        ...c,
        tagIds: c.tagIds.includes(tagId) ? c.tagIds.filter((t) => t !== tagId) : [...c.tagIds, tagId],
      })),
    })),

  addTag: (name: string, color: string) =>
    patch((s) => ({ conversationTags: [...s.conversationTags, { id: uid('tg'), name, color }] })),

  updateTag: (id: string, p: Partial<ConversationTag>) =>
    patch((s) => ({ conversationTags: replace(s.conversationTags, id, (t) => ({ ...t, ...p })) })),

  deleteTag: (id: string) =>
    patch((s) => ({
      conversationTags: s.conversationTags.filter((t) => t.id !== id),
      conversations: s.conversations.map((c) => ({ ...c, tagIds: c.tagIds.filter((t) => t !== id) })),
    })),

  /**
   * The POS pipeline. Forward moves are free; a backward move is only allowed one step,
   * and nothing may leave a terminal state. Enforced here, not in the component, so the
   * rule holds no matter which control calls it.
   */
  setOrderStatus: (orderId: string, status: OrderStatus) =>
    patch((s) => ({ orders: replace(s.orders, orderId, (o) => (canMoveOrder(o.status, status) ? { ...o, status } : o)) })),

  createOrder: (draft: { personId: string; channelId: string; items: Order['items']; shippingFee: number; discount: number; note: string }) =>
    patch((s) => ({
      orders: [
        {
          id: uid('or'),
          code: `#MT${4100 + s.orders.length * 3 + 3}`,
          status: 'new' as const,
          createdAt: new Date().toISOString(),
          conversationId: s.conversations.find((c) => c.personId === draft.personId)?.id ?? null,
          ...draft,
        },
        ...s.orders,
      ],
    })),

  updateOrder: (id: string, p: Partial<Order>) =>
    patch((s) => ({ orders: replace(s.orders, id, (o) => ({ ...o, ...p })) })),

  deleteOrder: (id: string) => patch((s) => ({ orders: s.orders.filter((o) => o.id !== id) })),

  createProduct: (p: Omit<Product, 'id'>) => patch((s) => ({ products: [{ id: uid('pd'), ...p }, ...s.products] })),
  updateProduct: (id: string, p: Partial<Product>) =>
    patch((s) => ({ products: replace(s.products, id, (x) => ({ ...x, ...p })) })),
  deleteProduct: (id: string) => patch((s) => ({ products: s.products.filter((x) => x.id !== id) })),
  adjustStock: (id: string, delta: number) =>
    patch((s) => ({ products: replace(s.products, id, (x) => ({ ...x, stock: Math.max(0, x.stock + delta) })) })),

  updatePersonNote: (id: string, note: string) =>
    patch((s) => ({
      people: replace(s.people, id, (p) => ({ ...p, commerce: { ...p.commerce, note } })),
    })),

  togglePersonTag: (id: string, tagId: string) =>
    patch((s) => ({
      people: replace(s.people, id, (p) => ({
        ...p,
        commerce: {
          ...p.commerce,
          tagIds: p.commerce.tagIds.includes(tagId)
            ? p.commerce.tagIds.filter((t) => t !== tagId)
            : [...p.commerce.tagIds, tagId],
        },
      })),
    })),

  createPost: (p: Omit<Post, 'id'>) => patch((s) => ({ posts: [{ id: uid('po'), ...p }, ...s.posts] })),
  updatePost: (id: string, p: Partial<Post>) => patch((s) => ({ posts: replace(s.posts, id, (x) => ({ ...x, ...p })) })),
  deletePost: (id: string) => patch((s) => ({ posts: s.posts.filter((x) => x.id !== id) })),
  publishPost: (id: string) =>
    patch((s) => ({ posts: replace(s.posts, id, (x) => ({ ...x, status: 'published' as const, at: new Date().toISOString() })) })),

  createMarketingBroadcast: (d: Omit<MarketingBroadcast, 'id' | 'createdAt' | 'delivered' | 'opened' | 'clicked'>): string => {
    const id = uid('mb')
    patch((s) => ({
      marketingBroadcasts: [
        { id, createdAt: new Date().toISOString(), delivered: 0, opened: 0, clicked: 0, ...d },
        ...s.marketingBroadcasts,
      ],
    }))
    return id
  },

  /** Mock send: moves to sent and fills plausible delivery numbers. No network happens. */
  sendMarketingBroadcast: (id: string) =>
    patch((s) => ({
      marketingBroadcasts: replace(s.marketingBroadcasts, id, (b) => {
        const delivered = Math.round(b.audience * 0.94)
        return { ...b, status: 'sent' as const, delivered, opened: Math.round(delivered * 0.7), clicked: Math.round(delivered * 0.28) }
      }),
    })),

  setMarketingStatus: (id: string, status: MarketingBroadcast['status']) =>
    patch((s) => ({ marketingBroadcasts: replace(s.marketingBroadcasts, id, (b) => ({ ...b, status })) })),

  deleteMarketingBroadcast: (id: string) =>
    patch((s) => ({ marketingBroadcasts: s.marketingBroadcasts.filter((b) => b.id !== id) })),

  /**
   * Every logged call used to be recorded as answered with zero duration, which inflated
   * the pick-up rate and dragged the average length to nothing. The caller states both now.
   */
  logCall: (
    personId: string,
    direction: 'inbound' | 'outbound',
    agentId: string,
    outcome: CallLog['outcome'] = 'answered',
    durationSec = 0,
  ) =>
    patch((s) => ({
      calls: [
        {
          id: uid('cl'), personId, direction,
          durationSec: outcome === 'answered' ? Math.max(0, Math.round(durationSec)) : 0,
          at: new Date().toISOString(),
          outcome,
          agentId: outcome === 'answered' ? agentId : null,
        },
        ...s.calls,
      ],
    })),

  endCall: (id: string, durationSec: number) =>
    patch((s) => ({ calls: replace(s.calls, id, (c) => ({ ...c, durationSec })) })),

  updateSettings: (p: Partial<AppState['commerceSettings']>) =>
    patch((s) => ({ commerceSettings: { ...s.commerceSettings, ...p } })),

  addReplyTemplate: (shortcut: string, text: string) =>
    patch((s) => ({
      commerceSettings: {
        ...s.commerceSettings,
        replyTemplates: [...s.commerceSettings.replyTemplates, { id: uid('rt'), shortcut, text }],
      },
    })),

  deleteReplyTemplate: (id: string) =>
    patch((s) => ({
      commerceSettings: {
        ...s.commerceSettings,
        replyTemplates: s.commerceSettings.replyTemplates.filter((t) => t.id !== id),
      },
    })),

  setPermission: (role: keyof AppState['commerceSettings']['permissions'], key: 'inbox' | 'orders' | 'settings' | 'broadcast', value: boolean) =>
    patch((s) => ({
      commerceSettings: {
        ...s.commerceSettings,
        permissions: {
          ...s.commerceSettings.permissions,
          [role]: { ...s.commerceSettings.permissions[role], [key]: value },
        },
      },
    })),
}

export const ORDER_FLOW: OrderStatus[] = ['new', 'confirmed', 'packed', 'shipped', 'completed']

/** Pipeline rule, exported so the smoke harness can assert it rather than trust it. */
export function canMoveOrder(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return false
  if (from === 'completed' || from === 'cancelled') return false
  if (to === 'cancelled') return true
  const a = ORDER_FLOW.indexOf(from)
  const b = ORDER_FLOW.indexOf(to)
  if (a < 0 || b < 0) return false
  return b > a || b === a - 1
}

// ---------------------------------------------------------------- automation

export const automation = {
  createFlow: (name: string, channelId: string) =>
    patch((s) => {
      const id = uid('fl')
      const flow: Flow = {
        id, name, status: 'draft', channelId,
        nodes: [{ id: `${id}_n1`, kind: 'trigger', title: 'New subscriber', body: 'Fires on first message', x: 40, y: 40, options: [] }],
        edges: [],
        stats: { entered: 0, completed: 0 },
      }
      return { flows: [flow, ...s.flows] }
    }),

  renameFlow: (id: string, name: string) => patch((s) => ({ flows: replace(s.flows, id, (f) => ({ ...f, name })) })),
  setFlowStatus: (id: string, status: Flow['status']) =>
    patch((s) => ({ flows: replace(s.flows, id, (f) => ({ ...f, status })) })),
  /**
   * Deleting a flow used to strip only its triggers, leaving sequences, growth tools,
   * pushes, menu entries and the bot's default flows pointing at an id that no longer
   * exists — including a Send button that would "push" a missing payload. Every reference
   * is now cleaned or re-pointed, and the UI warns before the delete.
   */
  deleteFlow: (id: string) =>
    patch((s) => {
      const remaining = s.flows.filter((f) => f.id !== id)
      const fallback = remaining.find((f) => f.status === 'live')?.id ?? remaining[0]?.id ?? ''
      return {
        flows: remaining,
        triggers: s.triggers.filter((t) => t.flowId !== id),
        sequences: s.sequences.map((q) => ({ ...q, steps: q.steps.filter((st) => st.flowId !== id) })),
        growthTools: s.growthTools.filter((g) => g.flowId !== id),
        botBroadcasts: s.botBroadcasts.filter((b) => b.flowId !== id),
        commentRules: s.commentRules.map((c) => (c.privateReplyFlowId === id ? { ...c, privateReplyFlowId: null } : c)),
        menuItems: s.menuItems.filter((m) => !(m.type === 'flow' && m.target === id)),
        botSettings: {
          ...s.botSettings,
          welcomeMessageFlowId: s.botSettings.welcomeMessageFlowId === id ? fallback : s.botSettings.welcomeMessageFlowId,
          defaultReplyFlowId: s.botSettings.defaultReplyFlowId === id ? fallback : s.botSettings.defaultReplyFlowId,
        },
      }
    }),
  duplicateFlow: (id: string) =>
    patch((s) => {
      const src = s.flows.find((f) => f.id === id)
      if (!src) return {}
      const nid = uid('fl')
      const map = new Map(src.nodes.map((n) => [n.id, `${nid}_${n.id.split('_').pop() ?? 'n'}`]))
      return {
        flows: [
          {
            ...src,
            id: nid,
            name: `${src.name} (copy)`,
            status: 'draft' as const,
            stats: { entered: 0, completed: 0 },
            nodes: src.nodes.map((n) => ({ ...n, id: map.get(n.id) ?? n.id })),
            edges: src.edges.map((e, i) => ({ ...e, id: `${nid}_e${i + 1}`, from: map.get(e.from) ?? e.from, to: map.get(e.to) ?? e.to })),
          },
          ...s.flows,
        ],
      }
    }),

  addNode: (flowId: string, kind: FlowNodeKind, x: number, y: number) =>
    patch((s) => ({
      flows: replace(s.flows, flowId, (f) => ({
        ...f,
        nodes: [
          ...f.nodes,
          {
            id: uid('nd'), kind, x, y,
            title: NODE_DEFAULT_TITLE[kind],
            body: '',
            options: kind === 'quickReply' ? ['Option 1', 'Option 2'] : kind === 'condition' ? ['Yes', 'No'] : kind === 'delay' ? ['1'] : [],
          },
        ],
      })),
    })),

  updateNode: (flowId: string, nodeId: string, p: Partial<FlowNode>) =>
    patch((s) => ({
      flows: replace(s.flows, flowId, (f) => ({ ...f, nodes: replace(f.nodes, nodeId, (n) => ({ ...n, ...p })) })),
    })),

  moveNode: (flowId: string, nodeId: string, x: number, y: number) =>
    patch((s) => ({
      flows: replace(s.flows, flowId, (f) => ({
        ...f,
        nodes: replace(f.nodes, nodeId, (n) => ({ ...n, x: Math.max(0, Math.round(x)), y: Math.max(0, Math.round(y)) })),
      })),
    })),

  deleteNode: (flowId: string, nodeId: string) =>
    patch((s) => ({
      flows: replace(s.flows, flowId, (f) => ({
        ...f,
        nodes: f.nodes.filter((n) => n.id !== nodeId),
        edges: f.edges.filter((e) => e.from !== nodeId && e.to !== nodeId),
      })),
    })),

  connectNodes: (flowId: string, from: string, to: string, viaOption: number | null) =>
    patch((s) => ({
      flows: replace(s.flows, flowId, (f) => {
        if (from === to) return f
        const exists = f.edges.some((e) => e.from === from && e.to === to && e.viaOption === viaOption)
        if (exists) return f
        return { ...f, edges: [...f.edges, { id: uid('ed'), from, to, viaOption }] }
      }),
    })),

  disconnect: (flowId: string, edgeId: string) =>
    patch((s) => ({ flows: replace(s.flows, flowId, (f) => ({ ...f, edges: f.edges.filter((e) => e.id !== edgeId) })) })),

  createTrigger: (t: Omit<Trigger, 'id' | 'hits'>) =>
    patch((s) => ({ triggers: [{ id: uid('tr'), hits: 0, ...t }, ...s.triggers] })),
  updateTrigger: (id: string, p: Partial<Trigger>) =>
    patch((s) => ({ triggers: replace(s.triggers, id, (t) => ({ ...t, ...p })) })),
  deleteTrigger: (id: string) => patch((s) => ({ triggers: s.triggers.filter((t) => t.id !== id) })),

  createSequence: (name: string) =>
    patch((s) => ({ sequences: [{ id: uid('sq'), name, enabled: false, steps: [], enrolled: 0 }, ...s.sequences] })),
  updateSequence: (id: string, p: Partial<Sequence>) =>
    patch((s) => ({ sequences: replace(s.sequences, id, (x) => ({ ...x, ...p })) })),
  deleteSequence: (id: string) => patch((s) => ({ sequences: s.sequences.filter((x) => x.id !== id) })),
  addSequenceStep: (id: string, flowId: string, delayHours: number) =>
    patch((s) => ({
      sequences: replace(s.sequences, id, (x) => ({ ...x, steps: [...x.steps, { id: uid('st'), flowId, delayHours }] })),
    })),
  removeSequenceStep: (id: string, stepId: string) =>
    patch((s) => ({ sequences: replace(s.sequences, id, (x) => ({ ...x, steps: x.steps.filter((st) => st.id !== stepId) })) })),

  createBotBroadcast: (d: Omit<BotBroadcast, 'id' | 'createdAt' | 'delivered' | 'opened' | 'clicked'>): string => {
    const id = uid('bb')
    patch((s) => ({
      botBroadcasts: [{ id, createdAt: new Date().toISOString(), delivered: 0, opened: 0, clicked: 0, ...d }, ...s.botBroadcasts],
    }))
    return id
  },

  sendBotBroadcast: (id: string) =>
    patch((s) => ({
      botBroadcasts: replace(s.botBroadcasts, id, (b) => {
        const delivered = Math.round(b.reach * 0.97)
        return { ...b, status: 'sent' as const, delivered, opened: Math.round(delivered * 0.82), clicked: Math.round(delivered * 0.4) }
      }),
    })),

  setBotBroadcastStatus: (id: string, status: BotBroadcast['status']) =>
    patch((s) => ({ botBroadcasts: replace(s.botBroadcasts, id, (b) => ({ ...b, status })) })),
  deleteBotBroadcast: (id: string) =>
    patch((s) => ({ botBroadcasts: s.botBroadcasts.filter((b) => b.id !== id) })),

  createCommentRule: (d: Omit<CommentRule, 'id' | 'triggered'>) =>
    patch((s) => ({ commentRules: [{ id: uid('cr'), triggered: 0, ...d }, ...s.commentRules] })),
  updateCommentRule: (id: string, p: Partial<CommentRule>) =>
    patch((s) => ({ commentRules: replace(s.commentRules, id, (c) => ({ ...c, ...p })) })),
  deleteCommentRule: (id: string) => patch((s) => ({ commentRules: s.commentRules.filter((c) => c.id !== id) })),

  updateGrowthTool: (id: string, p: Partial<GrowthTool>) =>
    patch((s) => ({ growthTools: replace(s.growthTools, id, (g) => ({ ...g, ...p })) })),
  createGrowthTool: (d: Omit<GrowthTool, 'id' | 'clicks' | 'optIns'>) =>
    patch((s) => ({ growthTools: [{ id: uid('gt'), clicks: 0, optIns: 0, ...d }, ...s.growthTools] })),
  deleteGrowthTool: (id: string) => patch((s) => ({ growthTools: s.growthTools.filter((g) => g.id !== id) })),

  addMenuItem: (d: Omit<MenuItem, 'id'>) => patch((s) => ({ menuItems: [...s.menuItems, { id: uid('mi'), ...d }] })),
  updateMenuItem: (id: string, p: Partial<MenuItem>) =>
    patch((s) => ({ menuItems: replace(s.menuItems, id, (m) => ({ ...m, ...p })) })),
  deleteMenuItem: (id: string) =>
    patch((s) => ({ menuItems: s.menuItems.filter((m) => m.id !== id && m.parentId !== id) })),

  addLabel: (name: string, color: string) => patch((s) => ({ botLabels: [...s.botLabels, { id: uid('lb'), name, color }] })),
  deleteLabel: (id: string) =>
    patch((s) => ({
      botLabels: s.botLabels.filter((l) => l.id !== id),
      people: s.people.map((p) => ({ ...p, automation: { ...p.automation, labelIds: p.automation.labelIds.filter((x) => x !== id) } })),
    })),

  togglePersonLabel: (personId: string, labelId: string) =>
    patch((s) => ({
      people: replace(s.people, personId, (p) => ({
        ...p,
        automation: {
          ...p.automation,
          labelIds: p.automation.labelIds.includes(labelId)
            ? p.automation.labelIds.filter((l) => l !== labelId)
            : [...p.automation.labelIds, labelId],
        },
      })),
    })),

  setSubscriberOptOut: (personId: string, optedOut: boolean) =>
    patch((s) => ({
      people: replace(s.people, personId, (p) => ({ ...p, automation: { ...p.automation, optedOut } })),
    })),

  setCustomField: (personId: string, key: string, value: string) =>
    patch((s) => ({
      people: replace(s.people, personId, (p) => ({
        ...p,
        automation: { ...p.automation, customFields: { ...p.automation.customFields, [key]: value } },
      })),
    })),

  updateBotSettings: (p: Partial<BotSettings>) => patch((s) => ({ botSettings: { ...s.botSettings, ...p } })),
}

export const NODE_DEFAULT_TITLE: Record<FlowNodeKind, string> = {
  trigger: 'Trigger',
  message: 'Send message',
  quickReply: 'Quick reply',
  condition: 'Condition',
  action: 'Action',
  delay: 'Delay',
}

// ---------------------------------------------------------------- bridge

/**
 * The only sanctioned crossings between the two workspaces. Each one is surfaced in the
 * UI with a label that says which half it is leaving and which half it is entering, so a
 * crossing is never silent.
 */
export const bridge = {
  /** AUTOMATION -> COMMERCE: a bot gives a live thread back to a human. */
  handoverToHuman: (conversationId: string, agentId: string) =>
    patch((s) => ({
      conversations: replace(s.conversations, conversationId, (c) => ({
        ...c,
        drivenBy: 'human' as const,
        activeFlowId: null,
        assigneeId: agentId,
        status: 'open' as const,
        messages: [
          ...c.messages,
          { id: uid('msg'), author: 'bot' as const, authorRef: c.activeFlowId ?? 'handover', text: 'Handing this conversation to a teammate now.', at: new Date().toISOString() },
        ],
        lastAt: new Date().toISOString(),
      })),
    })),

  /** COMMERCE -> AUTOMATION: a human puts a thread back under a flow. */
  handBackToBot: (conversationId: string, flowId: string) =>
    patch((s) => ({
      conversations: replace(s.conversations, conversationId, (c) => ({
        ...c,
        drivenBy: 'bot' as const,
        activeFlowId: flowId,
        assigneeId: null,
        lastAt: new Date().toISOString(),
      })),
    })),

  /** Enrol a commerce customer as a bot subscriber. */
  enrolSubscriber: (personId: string) =>
    patch((s) => ({
      people: replace(s.people, personId, (p: Person) => ({
        ...p,
        automation: {
          ...p.automation,
          subscribed: true,
          subscribedAt: p.automation.subscribedAt ?? new Date().toISOString(),
          lastBotInteractionAt: new Date().toISOString(),
          optedOut: false,
        },
      })),
    })),
}

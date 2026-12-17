import type {
  AppState, Agent, BotBroadcast, BotLabel, CallLog, ChannelAccount, ChannelKind, CommentRule, Conversation,
  ConversationTag, Flow, FlowEdge, FlowNode, GrowthTool, MarketingBroadcast, MenuItem, Message,
  Order, Person, Post, Product, Segment, Sequence, Trigger,
} from './types'

/** Deterministic PRNG so every reload, screenshot and smoke run sees the same world. */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 0x100000000
  }
}
const r = rng(0x80750)
const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)] as T
const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))

const DAY = 86_400_000
/**
 * The seeded world is relative to the moment it is built, not a pinned date: the charts
 * bucket against the real clock, so a fixed NOW would flatten every 7/14/30/90-day series
 * to zero as soon as the machine's date moved past it.
 */
const NOW = Date.now()
const ago = (ms: number) => new Date(NOW - ms).toISOString()
const ahead = (ms: number) => new Date(NOW + ms).toISOString()

const FIRST = ['Maria', 'Juan', 'Angelo', 'Kristine', 'Rommel', 'Jasmine', 'Carlo', 'Divine', 'Paolo', 'Hazel',
  'Nestor', 'Trisha', 'Jomar', 'Chinie', 'Ramon', 'Bea', 'Dennis', 'Lara', 'Emman', 'Precious',
  'Rico', 'Shaira', 'Vincent', 'Mitch', 'Arnel', 'Khaye', 'Dexter', 'Joy', 'Marvin', 'Rose',
  'Elmer', 'Camille', 'Noel', 'Grace', 'Jerome', 'Pia', 'Allan', 'Nicole', 'Ruel', 'Cherry',
  'Edwin', 'Liza', 'Francis', 'Jenny', 'Oliver', 'Marga']
const LAST = ['Santos', 'Reyes', 'Cruz', 'Bautista', 'Ocampo', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Aquino',
  'Villanueva', 'Ramos', 'Castillo', 'Domingo', 'Rivera', 'Salazar', 'Navarro', 'Panganiban']

const CHANNELS: ChannelAccount[] = [
  { id: 'ch_fb', kind: 'messenger', name: 'Manila Thrift Co.', handle: '@manilathrift', connected: true, lastSyncAt: ago(4 * 60_000), followers: 48_320, botCapable: true },
  { id: 'ch_ig', kind: 'instagram', name: 'Manila Thrift IG', handle: '@manila.thrift', connected: true, lastSyncAt: ago(11 * 60_000), followers: 21_904, botCapable: true },
  { id: 'ch_wa', kind: 'whatsapp', name: 'Thrift Support', handle: '+63 917 555 0142', connected: true, lastSyncAt: ago(27 * 60_000), followers: 6_412, botCapable: true },
  { id: 'ch_tt', kind: 'tiktok', name: 'manilathrift', handle: '@manilathrift', connected: true, lastSyncAt: ago(2 * 3_600_000), followers: 93_771, botCapable: false },
  { id: 'ch_zl', kind: 'zalo', name: 'Manila Thrift OA', handle: 'manilathrift', connected: false, lastSyncAt: ago(9 * DAY), followers: 0, botCapable: true },
]

const AGENTS: Agent[] = [
  { id: 'ag_1', name: 'Charles D. Segovia', role: 'owner', online: true, avatarHue: 265 },
  { id: 'ag_2', name: 'Mara Lopez', role: 'admin', online: true, avatarHue: 170 },
  { id: 'ag_3', name: 'Ken Villamor', role: 'agent', online: true, avatarHue: 24 },
  { id: 'ag_4', name: 'Jas Herrera', role: 'agent', online: false, avatarHue: 330 },
  { id: 'ag_5', name: 'Ibra Dizon', role: 'viewer', online: false, avatarHue: 200 },
]

const TAGS: ConversationTag[] = [
  { id: 'tg_hot', name: 'Hot lead', color: '#ef4444' },
  { id: 'tg_paid', name: 'Paid', color: '#22c55e' },
  { id: 'tg_ship', name: 'To ship', color: '#3b82f6' },
  { id: 'tg_ask', name: 'Asking price', color: '#f59e0b' },
  { id: 'tg_vip', name: 'VIP', color: '#a855f7' },
  { id: 'tg_ret', name: 'Return', color: '#64748b' },
]

const LABELS: BotLabel[] = [
  { id: 'lb_new', name: 'new_subscriber', color: '#7c5cff' },
  { id: 'lb_quiz', name: 'finished_quiz', color: '#06b6d4' },
  { id: 'lb_cart', name: 'abandoned_cart', color: '#f97316' },
  { id: 'lb_vip', name: 'vip_club', color: '#e11d48' },
  { id: 'lb_opt', name: 'promo_optin', color: '#16a34a' },
]

const PRODUCT_NAMES: Array<[string, string, number]> = [
  ['Vintage Levi 501 Denim', 'Denim', 1890], ['Carhartt Chore Coat', 'Outerwear', 3250],
  ['Nike Windrunner 90s', 'Outerwear', 2450], ['Champion Reverse Weave Hoodie', 'Knitwear', 1750],
  ['Ralph Lauren Oxford Shirt', 'Shirts', 1150], ['Harris Tweed Blazer', 'Tailoring', 2890],
  ['Dickies 874 Work Pant', 'Trousers', 980], ['Patagonia Synchilla Fleece', 'Outerwear', 3480],
  ['Band Tee — 1994 Tour', 'Tees', 1290], ['Adidas Firebird Track Top', 'Outerwear', 1680],
  ['Pendleton Wool Shirt', 'Shirts', 2190], ['Burberry Trench (Repaired)', 'Outerwear', 6900],
  ['Doc Martens 1460 — UK8', 'Footwear', 4200], ['New Balance 991 Made in UK', 'Footwear', 5600],
  ['Hermes Silk Scarf', 'Accessories', 7800], ['Coach Leather Satchel', 'Bags', 4350],
  ['Seiko 5 Automatic', 'Watches', 5200], ['Casio F-91W', 'Watches', 690],
  ['Uniqlo x Lemaire Shirt', 'Shirts', 1480], ['Stussy World Tour Tee', 'Tees', 2250],
  ['North Face Nuptse 700', 'Outerwear', 5900], ['Lacoste Pique Polo', 'Shirts', 1090],
  ['Vans Old Skool — US9', 'Footwear', 1950], ['Filson Mackinaw Cruiser', 'Outerwear', 8400],
]

const CUSTOMER_LINES = [
  'Hi po, available pa ba ito?', 'How much for this one?', 'Pwede ba COD sa Cebu?',
  'Do you have size M left?', 'Interested po, reserve ko muna',
  'Nakita ko sa TikTok, meron pa?', 'Last price na ba yan?', 'Shipping fee to Davao?',
  'Gusto ko po yung blue', 'Pa-check naman ng measurements', 'Sana meron pa ng small',
  'Kailan dumating yung bago?', 'Payment via GCash ok?', 'Bakit hindi pa dumating order ko?',
  'Thank you! Received na', 'Can I return this? Mali size',
]
const AGENT_LINES = [
  'Yes po, available pa! Want me to reserve it?', 'That one is PHP 1,890 plus shipping.',
  'COD is available nationwide via J&T po.', 'Size M is the last one, reserved for 24h.',
  'Noted po, I made an order draft for you.', 'Shipping to Davao is PHP 180.',
  'Sending measurements now po.', 'GCash works — I will send the number.',
  'Checked tracking: out for delivery today po.', 'Sure po, 7-day return on sizing.',
]
const BOT_LINES = [
  'Hi! Thanks for messaging Manila Thrift. What are you looking for today?',
  'Here are the sizes still in stock for that item.',
  'Tap a size below and I will reserve it for 24 hours.',
  'You are on the list! We will ping you when restock lands.',
  'I have handed you to a human teammate — someone replies within 10 minutes.',
]

// ------------------------------------------------------------------ build

function buildPeople(): Person[] {
  const out: Person[] = []
  for (let i = 0; i < 46; i++) {
    const name = `${FIRST[i % FIRST.length]} ${pick(LAST)}`
    const channelId = pick(CHANNELS.filter((c) => c.connected)).id
    const subscribed = r() > 0.28
    const lastBot = subscribed ? ago(int(1, 400) * 3_600_000) : null
    out.push({
      id: `pr_${i + 1}`,
      name,
      avatarHue: int(0, 359),
      channelId,
      phone: `+63 9${int(10, 99)} ${int(100, 999)} ${int(1000, 9999)}`,
      email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@mail.com`,
      commerce: {
        tagIds: r() > 0.5 ? [pick(TAGS).id] : [],
        firstSeenAt: ago(int(10, 520) * DAY),
        note: '',
      },
      automation: {
        subscribed,
        subscribedAt: subscribed ? ago(int(2, 300) * DAY) : null,
        labelIds: subscribed ? Array.from(new Set([pick(LABELS).id, ...(r() > 0.6 ? [pick(LABELS).id] : [])])) : [],
        customFields: subscribed ? { city: pick(['Manila', 'Cebu', 'Davao', 'Baguio', 'Iloilo']), size: pick(['S', 'M', 'L', 'XL']) } : {},
        lastBotInteractionAt: lastBot,
        optedOut: subscribed ? r() > 0.92 : false,
      },
    })
  }
  return out
}

function buildFlows(): Flow[] {
  const mk = (
    id: string, name: string, status: Flow['status'], channelId: string,
    spec: Array<[FlowNode['kind'], string, string, number, number, string[]]>,
    links: Array<[number, number, number | null]>,
    entered: number, completed: number,
  ): Flow => {
    const nodes: FlowNode[] = spec.map(([kind, title, body, x, y, options], i) => ({
      id: `${id}_n${i + 1}`, kind, title, body, x, y, options,
    }))
    const edges: FlowEdge[] = links.map(([a, b, via], i) => ({
      id: `${id}_e${i + 1}`,
      from: nodes[a]?.id ?? '',
      to: nodes[b]?.id ?? '',
      viaOption: via,
    }))
    return { id, name, status, channelId, nodes, edges, stats: { entered, completed } }
  }

  return [
    mk('fl_welcome', 'Welcome + size finder', 'live', 'ch_fb', [
      ['trigger', 'New subscriber', 'Fires on first message or Get Started', 40, 40, ['Get Started']],
      ['message', 'Greeting', BOT_LINES[0] ?? '', 40, 190, []],
      ['quickReply', 'What are you after?', 'Pick one', 40, 330, ['Denim', 'Outerwear', 'Footwear', 'Just browsing']],
      ['condition', 'Has size on file?', 'custom_field size is set', 330, 330, ['Yes', 'No']],
      ['message', 'Show stock', BOT_LINES[1] ?? '', 620, 250, []],
      ['action', 'Add label finished_quiz', 'label:finished_quiz', 620, 400, ['finished_quiz']],
    ], [[0, 1, null], [1, 2, null], [2, 3, 0], [3, 4, 0], [3, 5, 1]], 12_480, 7_902),

    mk('fl_cart', 'Abandoned cart rescue', 'live', 'ch_fb', [
      ['trigger', 'Cart idle 2h', 'No checkout after reserve', 40, 40, []],
      ['delay', 'Wait 2 hours', '2h', 40, 180, ['2']],
      ['message', 'Nudge', 'Your reserved item expires in 22 hours.', 40, 320, []],
      ['quickReply', 'Still want it?', 'Pick one', 330, 320, ['Yes, hold it', 'Release it']],
      ['action', 'Notify agent', 'assign:round_robin', 620, 260, ['round_robin']],
    ], [[0, 1, null], [1, 2, null], [2, 3, null], [3, 4, 0]], 3_118, 1_402),

    mk('fl_restock', 'Restock waitlist', 'live', 'ch_ig', [
      ['trigger', 'Keyword RESTOCK', 'contains "restock"', 40, 40, []],
      ['message', 'Confirm', BOT_LINES[3] ?? '', 40, 190, []],
      ['action', 'Add label promo_optin', 'label:promo_optin', 40, 330, ['promo_optin']],
    ], [[0, 1, null], [1, 2, null]], 2_044, 1_961),

    mk('fl_handover', 'Human handover', 'live', 'ch_fb', [
      ['trigger', 'Keyword AGENT', 'contains "agent" / "human"', 40, 40, []],
      ['message', 'Handing over', BOT_LINES[4] ?? '', 40, 190, []],
      ['action', 'Handover protocol', 'handover:inbox', 40, 330, ['inbox']],
    ], [[0, 1, null], [1, 2, null]], 889, 871),

    mk('fl_vip', 'VIP club onboarding', 'paused', 'ch_fb', [
      ['trigger', 'Label vip_club added', 'label:vip_club', 40, 40, []],
      ['message', 'VIP welcome', 'You are in. 10% off every drop, early access 24h before public.', 40, 190, []],
      ['quickReply', 'Pick perk', 'Pick one', 40, 330, ['Early access', 'Discount code']],
    ], [[0, 1, null], [1, 2, null]], 412, 376),

    mk('fl_feedback', 'Post-purchase feedback', 'draft', 'ch_wa', [
      ['trigger', 'Order completed', 'order.status = completed', 40, 40, []],
      ['delay', 'Wait 48 hours', '48h', 40, 180, ['48']],
      ['message', 'Ask for a rating', 'How did we do? Tap 1-5.', 40, 320, []],
    ], [[0, 1, null], [1, 2, null]], 0, 0),
  ]
}

function buildConversations(people: Person[], flows: Flow[]): Conversation[] {
  const out: Conversation[] = []
  for (let i = 0; i < 44; i++) {
    const person = people[i % people.length]
    if (!person) continue
    const n = int(2, 9)
    const msgs: Message[] = []
    const driven: 'human' | 'bot' = person.automation.subscribed && r() > 0.62 ? 'bot' : 'human'
    let t = int(2, 600) * 60_000
    for (let m = 0; m < n; m++) {
      const isCustomer = m % 2 === 0
      const asBot = !isCustomer && driven === 'bot'
      msgs.push({
        id: `cv_${i + 1}_m${m + 1}`,
        author: isCustomer ? 'customer' : asBot ? 'bot' : 'agent',
        authorRef: isCustomer ? person.id : asBot ? (pick(flows.filter((f) => f.status === 'live')).id) : pick(AGENTS).id,
        text: isCustomer ? pick(CUSTOMER_LINES) : asBot ? pick(BOT_LINES) : pick(AGENT_LINES),
        at: ago(t),
      })
      t = Math.max(60_000, t - int(1, 40) * 60_000)
    }
    const unread = r() > 0.68 ? int(1, 4) : 0
    out.push({
      id: `cv_${i + 1}`,
      personId: person.id,
      channelId: person.channelId,
      messages: msgs,
      tagIds: person.commerce.tagIds,
      unread,
      assigneeId: driven === 'human' ? pick(AGENTS).id : null,
      status: unread > 0 ? 'open' : pick(['open', 'pending', 'resolved', 'resolved'] as const),
      starred: r() > 0.86,
      drivenBy: driven,
      activeFlowId: driven === 'bot' ? pick(flows.filter((f) => f.status === 'live')).id : null,
      lastAt: msgs[msgs.length - 1]?.at ?? ago(t),
    })
  }
  return out.sort((a, b) => Date.parse(b.lastAt) - Date.parse(a.lastAt))
}

function buildProducts(): Product[] {
  return PRODUCT_NAMES.map(([name, category, price], i) => ({
    id: `pd_${i + 1}`,
    sku: `MT-${String(1000 + i * 7)}`,
    name, category, price,
    stock: r() > 0.12 ? int(1, 24) : 0,
    hue: int(0, 359),
    active: r() > 0.08,
  }))
}

function buildOrders(people: Person[], products: Product[], conversations: Conversation[]): Order[] {
  const statuses: Order['status'][] = ['new', 'confirmed', 'packed', 'shipped', 'completed', 'cancelled']
  const out: Order[] = []
  for (let i = 0; i < 32; i++) {
    const person = people[int(0, people.length - 1)]
    if (!person) continue
    const items: Order['items'] = []
    for (let k = 0, kn = int(1, 3); k < kn; k++) {
      const p = products[int(0, products.length - 1)]
      if (p) items.push({ productId: p.id, qty: int(1, 2), unitPrice: p.price })
    }
    const conv = conversations.find((c) => c.personId === person.id)
    out.push({
      id: `or_${i + 1}`,
      code: `#MT${4100 + i * 3}`,
      personId: person.id,
      channelId: person.channelId,
      items,
      status: i < 4 ? 'new' : pick(statuses),
      shippingFee: pick([0, 120, 180, 220]),
      discount: r() > 0.75 ? int(50, 400) : 0,
      note: '',
      createdAt: ago(int(1, 40) * DAY + int(0, 23) * 3_600_000),
      conversationId: conv?.id ?? null,
    })
  }
  return out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

function buildPosts(): Post[] {
  const texts = [
    'NEW DROP 🔥 40 pieces of 90s outerwear, live 8PM tonight. Comment MINE + size to reserve.',
    'Restock alert: Levi 501 in 29-36. Comment SIZE to get the link.',
    'Behind the rack: how we repair a 1970s Burberry trench.',
    'Flash sale — 20% off all denim until midnight. Comment DENIM.',
    'Sold out in 4 minutes. Waitlist is open, comment RESTOCK.',
    'Your haul, your rules. Free shipping over PHP 2,500 this week.',
    'Footwear drop: Doc Martens, New Balance 991, Vans Old Skool.',
    'Thrift tip: measure a shirt you already own, then match the chart.',
    'Scheduled for Friday: the archive tee vault opens.',
    'Draft — holiday bundle pricing, needs photos.',
    'Watch drop: Seiko 5 + Casio F-91W, both serviced.',
    'We hit 90k on TikTok. Thank you 🖤 Comment GIFT for a code.',
  ]
  return texts.map((text, i) => {
    const status: Post['status'] = i === 8 ? 'scheduled' : i === 9 ? 'draft' : 'published'
    return {
      id: `po_${i + 1}`,
      channelId: pick(CHANNELS.filter((c) => c.connected)).id,
      text, status,
      at: status === 'scheduled' ? ahead(int(1, 5) * DAY) : ago(int(1, 30) * DAY),
      likes: status === 'published' ? int(80, 4200) : 0,
      comments: status === 'published' ? int(12, 940) : 0,
      shares: status === 'published' ? int(2, 180) : 0,
      reach: status === 'published' ? int(1200, 88_000) : 0,
    }
  })
}

const SEGMENTS: Segment[] = [
  { id: 'sg_all_customers', name: 'All customers', owner: 'commerce', description: 'Anyone who has ever ordered or messaged a human agent', count: 46 },
  { id: 'sg_repeat', name: 'Repeat buyers (2+ orders)', owner: 'commerce', description: 'orderCount >= 2', count: 17 },
  { id: 'sg_vip_spend', name: 'High spend (> PHP 10k)', owner: 'commerce', description: 'totalSpend > 10000', count: 9 },
  { id: 'sg_cold', name: 'No order in 90 days', owner: 'commerce', description: 'Lapsed customers for win-back', count: 21 },
  { id: 'sg_all_subs', name: 'All bot subscribers', owner: 'automation', description: 'Everyone the bot has enrolled', count: 33 },
  { id: 'sg_quiz', name: 'Finished the size quiz', owner: 'automation', description: 'label:finished_quiz', count: 14 },
  { id: 'sg_cart_abandon', name: 'Abandoned cart', owner: 'automation', description: 'label:abandoned_cart', count: 11 },
  { id: 'sg_in_window', name: 'Inside 24h window', owner: 'automation', description: 'lastBotInteractionAt < 24h — eligible without a message tag', count: 8 },
]

const TRIGGERS: Trigger[] = [
  { id: 'tr_1', keyword: 'restock', matchType: 'contains', flowId: 'fl_restock', enabled: true, hits: 2_044 },
  { id: 'tr_2', keyword: 'agent', matchType: 'contains', flowId: 'fl_handover', enabled: true, hits: 889 },
  { id: 'tr_3', keyword: 'price', matchType: 'contains', flowId: 'fl_welcome', enabled: true, hits: 1_577 },
  { id: 'tr_4', keyword: 'MINE', matchType: 'exact', flowId: 'fl_welcome', enabled: true, hits: 4_902 },
  { id: 'tr_5', keyword: '^(size|sizing)\\b', matchType: 'regex', flowId: 'fl_welcome', enabled: false, hits: 311 },
  { id: 'tr_6', keyword: 'gift', matchType: 'contains', flowId: 'fl_vip', enabled: false, hits: 128 },
]

const SEQUENCES: Sequence[] = [
  { id: 'sq_onboard', name: 'New subscriber onboarding', enabled: true, enrolled: 1_204, steps: [
    { id: 'sq_onboard_s1', delayHours: 0, flowId: 'fl_welcome' },
    { id: 'sq_onboard_s2', delayHours: 24, flowId: 'fl_restock' },
    { id: 'sq_onboard_s3', delayHours: 72, flowId: 'fl_vip' },
  ] },
  { id: 'sq_winback', name: 'Win-back after 30 days quiet', enabled: false, enrolled: 318, steps: [
    { id: 'sq_winback_s1', delayHours: 0, flowId: 'fl_cart' },
    { id: 'sq_winback_s2', delayHours: 48, flowId: 'fl_restock' },
  ] },
]

const GROWTH: GrowthTool[] = [
  { id: 'gt_1', kind: 'refLink', name: 'TikTok bio link', flowId: 'fl_welcome', enabled: true, clicks: 18_442, optIns: 6_109 },
  { id: 'gt_2', kind: 'mme', name: 'm.me/manilathrift?ref=drop', flowId: 'fl_restock', enabled: true, clicks: 9_230, optIns: 3_771 },
  { id: 'gt_3', kind: 'checkbox', name: 'Checkout opt-in box', flowId: 'fl_cart', enabled: true, clicks: 4_118, optIns: 2_880 },
  { id: 'gt_4', kind: 'chatWidget', name: 'Website chat bubble', flowId: 'fl_welcome', enabled: false, clicks: 1_902, optIns: 402 },
  { id: 'gt_5', kind: 'jsonApi', name: 'Shopify order webhook', flowId: 'fl_feedback', enabled: false, clicks: 0, optIns: 0 },
]

const MENU: MenuItem[] = [
  { id: 'mi_1', label: 'Shop the drop', type: 'flow', target: 'fl_welcome', parentId: null },
  { id: 'mi_2', label: 'Track my order', type: 'postback', target: 'TRACK_ORDER', parentId: null },
  { id: 'mi_3', label: 'Talk to a human', type: 'flow', target: 'fl_handover', parentId: null },
  { id: 'mi_4', label: 'Size guide', type: 'url', target: 'https://example.com/size-guide', parentId: 'mi_1' },
  { id: 'mi_5', label: 'Restock waitlist', type: 'flow', target: 'fl_restock', parentId: 'mi_1' },
]

function buildMarketing(): MarketingBroadcast[] {
  const rows: Array<[string, ChannelKind[], string, string, MarketingBroadcast['status'], number]> = [
    ['December drop — 40 pieces live 8PM', ['messenger', 'instagram'], 'sg_all_customers', 'Doors open 8PM. Reply DROP for the early link.', 'sent', 2],
    ['Win-back: 15% off, 7 days only', ['messenger'], 'sg_cold', 'We miss you. Code COMEBACK15 until Sunday.', 'sent', 9],
    ['VIP early access — archive tees', ['messenger', 'whatsapp'], 'sg_vip_spend', 'You get 24h before anyone else.', 'sending', 0],
    ['Free shipping week', ['messenger', 'instagram', 'tiktok'], 'sg_repeat', 'No shipping fee over PHP 2,500 all week.', 'scheduled', -3],
    ['Holiday bundle teaser', ['messenger'], 'sg_all_customers', 'Three-piece bundles, one price. Coming soon.', 'draft', 0],
  ]
  return rows.map(([title, channelKinds, segmentId, body, status, daysAgo], i) => {
    const audience = SEGMENTS.find((s) => s.id === segmentId)?.count ?? 0
    const scale = status === 'sent' ? 1 : status === 'sending' ? 0.4 : 0
    const delivered = Math.round(audience * 0.94 * scale)
    return {
      id: `mb_${i + 1}`, title, channelKinds, segmentId, body, status, audience, delivered,
      opened: Math.round(delivered * 0.71),
      clicked: Math.round(delivered * 0.29),
      scheduledFor: status === 'scheduled' ? ahead(Math.abs(daysAgo) * DAY) : null,
      createdAt: ago(Math.max(1, daysAgo) * DAY),
    }
  })
}

function buildBotBroadcasts(): BotBroadcast[] {
  const rows: Array<[string, string, string, BotBroadcast['messageTag'], boolean, BotBroadcast['status'], number]> = [
    ['Drop reminder → size finder flow', 'fl_welcome', 'sg_all_subs', 'NONE', true, 'sent', 2],
    ['Cart rescue push', 'fl_cart', 'sg_cart_abandon', 'POST_PURCHASE_UPDATE', false, 'sent', 5],
    ['Restock ping — Levi 501', 'fl_restock', 'sg_quiz', 'CONFIRMED_EVENT_UPDATE', false, 'scheduled', -1],
    ['VIP club invite', 'fl_vip', 'sg_in_window', 'NONE', true, 'draft', 0],
  ]
  return rows.map(([title, flowId, segmentId, messageTag, insideWindow24h, status, daysAgo], i) => {
    const reach = SEGMENTS.find((s) => s.id === segmentId)?.count ?? 0
    const scale = status === 'sent' ? 1 : 0
    const delivered = Math.round(reach * 0.97 * scale)
    return {
      id: `bb_${i + 1}`, title, flowId, segmentId, messageTag, insideWindow24h, status, reach, delivered,
      opened: Math.round(delivered * 0.83),
      clicked: Math.round(delivered * 0.41),
      scheduledFor: status === 'scheduled' ? ahead(Math.abs(daysAgo) * DAY) : null,
      createdAt: ago(Math.max(1, daysAgo) * DAY),
    }
  })
}

function buildCommentRules(posts: Post[]): CommentRule[] {
  const rows: Array<[number, string, string, string | null, boolean, boolean, boolean, number]> = [
    [0, 'MINE', 'Sent you a DM! 💌', 'fl_welcome', false, true, true, 1_842],
    [1, 'SIZE', 'Check your inbox for the link.', 'fl_restock', false, true, true, 904],
    [3, 'DENIM', 'Code is in your messages 🙌', 'fl_cart', false, false, true, 517],
    [4, 'RESTOCK', 'Added you to the waitlist!', 'fl_restock', false, true, true, 1_205],
    [11, 'GIFT', 'Your code is in the DMs.', 'fl_vip', false, true, false, 0],
    [2, 'scam', '', null, true, false, true, 38],
  ]
  return rows.map(([pi, keyword, publicReply, privateReplyFlowId, autoHide, autoLike, enabled, triggered], i) => ({
    id: `cr_${i + 1}`,
    postId: posts[pi]?.id ?? posts[0]?.id ?? '',
    keyword, publicReply, privateReplyFlowId, autoHide, autoLike, enabled, triggered,
  }))
}

function buildCalls(people: Person[]): CallLog[] {
  const out: CallLog[] = []
  for (let i = 0; i < 18; i++) {
    const p = people[int(0, people.length - 1)]
    if (!p) continue
    const outcome = pick(['answered', 'answered', 'missed', 'voicemail'] as const)
    out.push({
      id: `cl_${i + 1}`,
      personId: p.id,
      direction: pick(['inbound', 'outbound'] as const),
      durationSec: outcome === 'answered' ? int(35, 900) : 0,
      at: ago(int(1, 14) * DAY + int(0, 20) * 3_600_000),
      outcome,
      agentId: outcome === 'answered' ? pick(AGENTS).id : null,
    })
  }
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}

export function buildSeed(): AppState {
  const people = buildPeople()
  const flows = buildFlows()
  const conversations = buildConversations(people, flows)
  const products = buildProducts()
  const orders = buildOrders(people, products, conversations)
  const posts = buildPosts()

  return {
    version: 1,
    prefs: {
      theme: 'dark', density: 'comfortable', locale: 'en', sidebarCollapsed: false,
      seenDistinctionTour: false, viewAsRole: 'owner', channelScope: 'all',
    },
    channels: CHANNELS,
    people,
    agents: AGENTS,
    segments: SEGMENTS,
    conversations,
    conversationTags: TAGS,
    orders,
    products,
    posts,
    marketingBroadcasts: buildMarketing(),
    calls: buildCalls(people),
    commerceSettings: {
      businessName: 'Manila Thrift Co.',
      timezone: 'Asia/Manila (GMT+8)',
      currency: 'PHP',
      autoAssign: true,
      roundRobin: { enabled: true, agentIds: ['ag_2', 'ag_3'] },
      replyTemplates: [
        { id: 'rt_1', shortcut: '/price', text: 'That one is PHP {price} plus shipping po.' },
        { id: 'rt_2', shortcut: '/cod', text: 'COD is available nationwide via J&T Express po.' },
        { id: 'rt_3', shortcut: '/ship', text: 'Shipping is PHP 120 Metro Manila, PHP 180 provincial.' },
        { id: 'rt_4', shortcut: '/thanks', text: 'Thank you po! Reserved for 24 hours under your name.' },
      ],
      permissions: {
        owner: { inbox: true, orders: true, settings: true, broadcast: true },
        admin: { inbox: true, orders: true, settings: true, broadcast: true },
        agent: { inbox: true, orders: true, settings: false, broadcast: false },
        viewer: { inbox: true, orders: false, settings: false, broadcast: false },
      },
      aiAssistant: { enabled: true, tone: 'friendly', autoSuggest: true },
    },
    flows,
    triggers: TRIGGERS,
    sequences: SEQUENCES,
    botBroadcasts: buildBotBroadcasts(),
    commentRules: buildCommentRules(posts),
    growthTools: GROWTH,
    menuItems: MENU,
    botLabels: LABELS,
    botSettings: {
      handover: { enabled: true, targetApp: 'BOTVOX Commerce inbox' },
      workingHours: { enabled: true, from: '09:00', to: '21:00', days: [1, 2, 3, 4, 5, 6] },
      aiReply: { enabled: false, persona: 'Friendly Manila thrift shop assistant', fallbackToHuman: true },
      welcomeMessageFlowId: 'fl_welcome',
      defaultReplyFlowId: 'fl_handover',
      typingIndicator: true,
      markSeen: true,
    },
  }
}

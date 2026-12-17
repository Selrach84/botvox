import { useEffect, useMemo, useRef, useState } from 'react'
import { ChannelIcon, Icon } from '../ui/icons'
import {
  Avatar, Button, Chip, Disambig, Field, Input, Segmented, Select, Textarea,
  clockStr, num, peso, timeAgo, toast,
} from '../ui/primitives'
import { bridge, commerce } from '../state/actions'
import { blockedReason, can, inScope, insideWorkingHours } from '../state/permissions'
import { useApp } from '../state/store'
import { href, navigate, useLocation } from '../shell/router'
import { customerStats, orderTotal } from './money'
import type { ConversationStatus } from '../state/types'

type Filter = 'all' | 'unread' | 'open' | 'pending' | 'resolved' | 'starred'

export function Conversations() {
  const s = useApp()
  const loc = useLocation()
  const [filter, setFilter] = useState<Filter>('all')
  const [driven, setDriven] = useState<'any' | 'human' | 'bot'>('any')
  const [channel, setChannel] = useState<string>('all')
  const [q, setQ] = useState('')
  const [draft, setDraft] = useState('')
  const [railOpen, setRailOpen] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  const me = s.agents.find((a) => a.role === 'owner') ?? s.agents[0]
  const mayAnswer = can(s, 'inbox')
  const openNow = insideWorkingHours(s)

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return s.conversations.filter((c) => {
      const p = s.people.find((x) => x.id === c.personId)
      if (!inScope(c.channelId, s.prefs.channelScope)) return false
      if (channel !== 'all' && c.channelId !== channel) return false
      if (driven !== 'any' && c.drivenBy !== driven) return false
      if (filter === 'unread' && c.unread === 0) return false
      if (filter === 'starred' && !c.starred) return false
      if ((filter === 'open' || filter === 'pending' || filter === 'resolved') && c.status !== filter) return false
      if (term) {
        const hay = `${p?.name ?? ''} ${c.messages.map((m) => m.text).join(' ')}`.toLowerCase()
        if (!hay.includes(term)) return false
      }
      return true
    })
  }, [s, filter, driven, channel, q])

  const selectedId = loc.query.get('c') ?? list[0]?.id ?? ''
  const conv = s.conversations.find((c) => c.id === selectedId) ?? null
  const person = conv ? s.people.find((p) => p.id === conv.personId) ?? null : null
  const chan = conv ? s.channels.find((c) => c.id === conv.channelId) ?? null : null
  const flow = conv?.activeFlowId ? s.flows.find((f) => f.id === conv.activeFlowId) ?? null : null
  const personOrders = person ? s.orders.filter((o) => o.personId === person.id) : []
  const personStats = person ? customerStats(person, s.orders, s.products) : { orderCount: 0, totalSpend: 0 }

  useEffect(() => {
    if (conv && conv.unread > 0) commerce.markRead(conv.id)
  }, [conv?.id, conv?.unread, conv])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [conv?.id, conv?.messages.length])

  const send = () => {
    const text = draft.trim()
    if (!conv || !me || !text) return
    if (!mayAnswer) { toast(blockedReason(s, 'inbox'), 'bad'); return }
    const wasUnassigned = conv.assigneeId === null
    commerce.sendMessage(conv.id, text, me.id)
    setDraft('')
    const assignee = wasUnassigned && s.commerceSettings.autoAssign
      ? s.agents.find((a) => a.id === (s.conversations.find((c) => c.id === conv.id)?.assigneeId ?? ''))
      : undefined
    toast(
      assignee
        ? `Reply sent — thread assigned to ${assignee.name} by round robin.`
        : 'Reply sent — this thread is now human-driven.',
      'ok',
    )
  }

  // "Pre-fill the composer automatically" used to be a setting nothing read.
  useEffect(() => {
    if (!conv || !person) return
    if (!s.commerceSettings.aiAssistant.enabled || !s.commerceSettings.aiAssistant.autoSuggest) return
    if (draft.length > 0) return
    const lastMsg = conv.messages[conv.messages.length - 1]
    if (!lastMsg || lastMsg.author !== 'customer') return
    setDraft(suggestReply(lastMsg.text, s.commerceSettings.aiAssistant.tone))
    // Only when the open thread changes; retyping over a user's own draft would be hostile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv?.id])

  const select = (id: string) => navigate('/commerce/conversations', { c: id })

  return (
    <div className="inbox" data-testid="inbox">
      {/* ------------------------------------------------ list
          data-hide drives the phone layout: under 860px only one pane is on screen, the
          list until a thread is picked and the thread after that. On desktop the attribute
          is inert, so one piece of state serves both layouts. */}
      <section className="inbox__col inbox__col--list" data-hide={selectedId ? 'true' : 'false'}>
        <div className="inbox__colhead">
          <div className="row" style={{ marginBottom: 8 }}>
            <Icon name="inbox" size={15} />
            <strong style={{ flex: 1 }}>Conversations</strong>
            <Chip tone="commerce">Commerce</Chip>
          </div>
          <div className="disambig disambig--compact" data-testid="disambig">
            <span className="disambig__ico"><Icon name="commerce" size={14} /></span>
            <div className="disambig__body">
              <p><strong>Live threads a teammate can answer now.</strong></p>
              <p>
                The standing audience the bot may message later is{' '}
                <a href={href('/automation/subscribers')} data-testid="disambig-cross" data-to="automation">Subscribers</a>.
              </p>
            </div>
          </div>
          <Input value={q} onChange={setQ} placeholder="Search name or message…" type="search" testId="conv-search" />
          <div className="row row--wrap" style={{ marginTop: 8, gap: 5 }}>
            {(['all', 'unread', 'open', 'pending', 'resolved', 'starred'] as const).map((f) => (
              <Chip key={f} onClick={() => setFilter(f)} pressed={filter === f} testId={`conv-filter-${f}`}>{f}</Chip>
            ))}
          </div>
          <div className="row" style={{ marginTop: 8, gap: 6 }}>
            <Select
              value={channel}
              onChange={setChannel}
              testId="conv-channel"
              options={[{ value: 'all', label: 'All channels' }, ...s.channels.map((c) => ({ value: c.id, label: c.name }))]}
            />
          </div>
          <div className="row" style={{ marginTop: 8 }}>
            <Segmented
              testId="conv-driven"
              value={driven}
              onChange={setDriven}
              options={[
                { value: 'any', label: 'Any' },
                { value: 'human', label: 'Human' },
                { value: 'bot', label: 'Bot' },
              ]}
            />
            <span className="spacer" />
            <span className="muted" style={{ fontSize: 11.5 }} data-testid="conv-count">{num(list.length)} shown</span>
          </div>
        </div>
        <div className="inbox__scroll" data-testid="conv-list">
          {list.length === 0 ? (
            <div className="table__empty">No thread matches those filters.</div>
          ) : list.map((c) => {
            const p = s.people.find((x) => x.id === c.personId)
            const ch = s.channels.find((x) => x.id === c.channelId)
            const last = c.messages[c.messages.length - 1]
            return (
              <button
                key={c.id}
                type="button"
                className={`thread${c.unread > 0 ? ' thread--unread' : ''}`}
                aria-current={c.id === selectedId}
                data-testid={`thread-${c.id}`}
                onClick={() => select(c.id)}
              >
                {p ? <Avatar name={p.name} hue={p.avatarHue} /> : null}
                <span className="thread__body">
                  <span className="thread__top">
                    <span className="thread__name">{p?.name ?? 'Unknown'}</span>
                    <span className="thread__time">{timeAgo(c.lastAt)}</span>
                  </span>
                  <span className="thread__snippet">{last?.text ?? 'No messages yet'}</span>
                  <span className="thread__meta">
                    {ch ? <ChannelIcon kind={ch.kind} size={13} /> : null}
                    {c.drivenBy === 'bot' ? <span className="chip chip--automation">bot</span> : null}
                    {c.starred ? <Icon name="star" size={12} /> : null}
                    {c.tagIds.slice(0, 2).map((t) => {
                      const tag = s.conversationTags.find((x) => x.id === t)
                      return tag ? (
                        <span key={t} className="chip" style={{ color: tag.color, borderColor: tag.color }}>{tag.name}</span>
                      ) : null
                    })}
                    <span className="spacer" />
                    {c.unread > 0 ? <span className="thread__badge">{c.unread}</span> : null}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* ------------------------------------------------ chat */}
      <section className="inbox__col inbox__col--chat" data-hide={selectedId ? 'false' : 'true'}>
        {!conv || !person ? (
          <div className="table__empty" style={{ margin: 'auto' }}>Pick a conversation on the left.</div>
        ) : (
          <div className="chat">
            <header className="chat__head">
              <button
                type="button"
                className="btn btn--ghost btn--sm btn--icon inbox__back"
                title="Back to the list"
                aria-label="Back to the conversation list"
                data-testid="conv-back"
                onClick={() => navigate('/commerce/conversations')}
              >
                <Icon name="chevronLeft" size={15} />
              </button>
              <Avatar name={person.name} hue={person.avatarHue} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="row" style={{ gap: 7 }}>
                  <strong style={{ whiteSpace: 'nowrap' }}>{person.name}</strong>
                  {chan ? <ChannelIcon kind={chan.kind} size={14} /> : null}
                  <span className="muted" style={{ fontSize: 12 }}>{chan?.name}</span>
                </div>
                <div className="muted" style={{ fontSize: 11.5 }}>
                  {person.phone} · {personStats.orderCount} orders · {peso(personStats.totalSpend)} lifetime
                </div>
              </div>
              <Button
                size="sm" variant="ghost" icon="star" testId="conv-star"
                title={conv.starred ? 'Unstar' : 'Star'}
                onClick={() => { commerce.toggleStar(conv.id); toast(conv.starred ? 'Unstarred' : 'Starred') }}
              />
              <Select
                value={conv.status}
                onChange={(v: ConversationStatus) => { commerce.setConversationStatus(conv.id, v); toast(`Marked ${v}`) }}
                testId="conv-status"
                options={[
                  { value: 'open', label: 'Open' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'resolved', label: 'Resolved' },
                  { value: 'spam', label: 'Spam' },
                ]}
              />
              <Select
                value={conv.assigneeId ?? ''}
                onChange={(v) => { commerce.assign(conv.id, v || null); toast(v ? 'Assigned' : 'Unassigned') }}
                testId="conv-assign"
                options={[{ value: '', label: 'Unassigned' }, ...s.agents.map((a) => ({ value: a.id, label: a.name }))]}
              />
              <Button
                size="sm" variant="ghost" icon="customers" title="Customer details" testId="conv-rail-toggle"
                onClick={() => setRailOpen((v) => !v)}
              />
            </header>

            {conv.drivenBy === 'bot' ? (
              <div style={{ padding: '10px 14px 0' }}>
                <Disambig ws="automation" crossTo={flow ? { label: `Open "${flow.name}" in the flow builder`, href: href('/automation/flows', { flow: flow.id }), to: 'automation' } : undefined}>
                  <p>
                    <strong>A bot is driving this thread.</strong> Replies are coming from the flow
                    {flow ? <> <em>{flow.name}</em></> : null}, not from a teammate.
                  </p>
                  <p data-testid="conv-bot-context">
                    {s.botSettings.handover.enabled
                      ? `Handover is on, so the bot will pass this to ${s.botSettings.handover.targetApp} when it runs out of answers.`
                      : 'Handover is OFF in Bot settings, so the bot will keep this thread until a teammate takes it manually.'}
                    {' '}
                    {s.botSettings.workingHours.enabled
                      ? openNow
                        ? `The team is open right now (${s.botSettings.workingHours.from}–${s.botSettings.workingHours.to}).`
                        : `The team is closed right now, so the bot is covering (${s.botSettings.workingHours.from}–${s.botSettings.workingHours.to}).`
                      : 'Working hours are off, so the bot behaves the same at every hour.'}
                  </p>
                  <p>Send a reply below and the thread becomes human-driven — or take it over explicitly:</p>
                  <div className="row" style={{ marginTop: 7 }}>
                    <Button
                      size="sm" variant="primary" icon="swap" testId="conv-takeover"
                      disabled={!mayAnswer}
                      title={mayAnswer ? 'Take this thread off the bot' : blockedReason(s, 'inbox')}
                      onClick={() => {
                        if (!me) return
                        if (!mayAnswer) { toast(blockedReason(s, 'inbox'), 'bad'); return }
                        bridge.handoverToHuman(conv.id, me.id)
                        toast('Taken over — the bot stopped and this thread is yours.', 'ok')
                      }}
                    >
                      Take over as human
                    </Button>
                  </div>
                </Disambig>
              </div>
            ) : null}

            <div className="chat__scroll" ref={scrollRef} data-testid="chat-scroll">
              {conv.messages.map((msgItem) => {
                const out = msgItem.author !== 'customer'
                const who = msgItem.author === 'bot'
                  ? (s.flows.find((f) => f.id === msgItem.authorRef)?.name ?? 'Bot flow')
                  : msgItem.author === 'agent'
                    ? (s.agents.find((a) => a.id === msgItem.authorRef)?.name ?? 'Agent')
                    : person.name
                return (
                  <div key={msgItem.id} className={`bubble__row${out ? ' bubble__row--out' : ''}`}>
                    <div className={`bubble bubble--${msgItem.author === 'bot' ? 'bot' : out ? 'out' : 'in'}`}>
                      {msgItem.author !== 'customer' ? (
                        <div className="bubble__who">
                          <Icon name={msgItem.author === 'bot' ? 'automation' : 'customers'} size={10} />
                          {msgItem.author === 'bot' ? `Bot · ${who}` : who}
                        </div>
                      ) : null}
                      {msgItem.text}
                    </div>
                    <span className="bubble__time">{clockStr(msgItem.at)}</span>
                  </div>
                )
              })}
            </div>

            <footer className="chat__foot">
              <div className="row row--wrap" style={{ marginBottom: 7, gap: 5 }}>
                {s.commerceSettings.replyTemplates.map((t) => (
                  <Chip key={t.id} testId={`conv-tpl-${t.id}`} onClick={() => setDraft(t.text)}>{t.shortcut}</Chip>
                ))}
                <span className="spacer" />
                {s.commerceSettings.aiAssistant.enabled ? (
                  <Chip
                    tone="accent" testId="conv-ai-suggest"
                    onClick={() => {
                      const lastCustomer = [...conv.messages].reverse().find((x) => x.author === 'customer')
                      setDraft(suggestReply(lastCustomer?.text ?? '', s.commerceSettings.aiAssistant.tone))
                      toast('Draft suggested — edit it before sending.')
                    }}
                  >
                    <Icon name="sparkle" size={12} /> Suggest a reply
                  </Chip>
                ) : null}
              </div>
              <div className="composer">
                <div className="composer__input">
                  <Textarea
                    value={draft}
                    onChange={setDraft}
                    rows={2}
                    placeholder="Write a reply… (⌘↵ to send)"
                    testId="conv-composer"
                    onSubmitKey={send}
                  />
                </div>
                <Button
                  variant="primary" icon="send" onClick={send} testId="conv-send"
                  disabled={draft.trim().length === 0 || !mayAnswer}
                  title={mayAnswer ? 'Send this reply' : blockedReason(s, 'inbox')}
                >
                  Send
                </Button>
              </div>
              {conv.drivenBy === 'human' && s.flows.some((f) => f.status === 'live') ? (
                <div className="row" style={{ marginTop: 8 }}>
                  <span className="muted" style={{ fontSize: 11.5 }}>Done here?</span>
                  <Select
                    value=""
                    onChange={(v) => {
                      if (!v) return
                      bridge.handBackToBot(conv.id, v)
                      toast('Handed back to Automation — the flow takes it from here.', 'ok')
                    }}
                    testId="conv-handback"
                    options={[
                      { value: '', label: 'Hand back to a bot flow…' },
                      ...s.flows.filter((f) => f.status === 'live').map((f) => ({ value: f.id, label: f.name })),
                    ]}
                  />
                </div>
              ) : null}
            </footer>
          </div>
        )}
      </section>

      {/* ------------------------------------------------ rail */}
      <aside className="inbox__col inbox__col--rail" data-force={railOpen} data-testid="conv-rail">
        {person ? (
          <div className="rail">
            <div className="row">
              <Avatar name={person.name} hue={person.avatarHue} size="lg" />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 650 }}>{person.name}</div>
                <div className="muted" style={{ fontSize: 12 }}>{person.email}</div>
              </div>
            </div>

            {/* The dual-facet card: one human, both halves, never two records. */}
            <div>
              <div className="rail__sec-title">This person, in both halves</div>
              <div className="facets">
                <div className="facet" data-ws="commerce">
                  <div className="facet__head">
                    <Icon name="commerce" size={14} />
                    <span className="facet__title">Customer</span>
                    <span className="spacer" />
                    <a href={href('/commerce/customers', { person: person.id })} className="chip" data-testid="rail-open-customer">Open</a>
                  </div>
                  <dl className="kv-grid">
                    <dt>Orders</dt><dd>{personStats.orderCount}</dd>
                    <dt>Lifetime</dt><dd>{peso(personStats.totalSpend)}</dd>
                    <dt>First seen</dt><dd>{timeAgo(person.commerce.firstSeenAt)}</dd>
                  </dl>
                </div>
                <div className="facet" data-ws="automation">
                  <div className="facet__head">
                    <Icon name="automation" size={14} />
                    <span className="facet__title">Subscriber</span>
                    <span className="spacer" />
                    {person.automation.subscribed ? (
                      <a href={href('/automation/subscribers', { person: person.id })} className="chip" data-testid="rail-open-subscriber">Open</a>
                    ) : (
                      <button
                        type="button" className="chip" data-testid="rail-enrol"
                        onClick={() => { bridge.enrolSubscriber(person.id); toast('Enrolled as a bot subscriber.', 'ok') }}
                      >
                        Enrol
                      </button>
                    )}
                  </div>
                  {person.automation.subscribed ? (
                    <dl className="kv-grid">
                      <dt>Since</dt><dd>{person.automation.subscribedAt ? timeAgo(person.automation.subscribedAt) : '—'}</dd>
                      <dt>Labels</dt><dd>{person.automation.labelIds.length}</dd>
                      <dt>24h window</dt>
                      <dd>{insideWindow(person.automation.lastBotInteractionAt) ? 'open' : 'closed'}</dd>
                    </dl>
                  ) : (
                    <p className="muted" style={{ margin: 0, fontSize: 12 }}>
                      Not a bot subscriber. They talk to humans only.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div>
              <div className="rail__sec-title">Conversation tags</div>
              <div className="row row--wrap" style={{ gap: 5 }}>
                {s.conversationTags.map((t) => (
                  <Chip
                    key={t.id}
                    testId={`rail-tag-${t.id}`}
                    pressed={conv?.tagIds.includes(t.id) ?? false}
                    onClick={() => { if (conv) { commerce.toggleConversationTag(conv.id, t.id); toast(`Tag "${t.name}" toggled`) } }}
                  >
                    {t.name}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <div className="rail__sec-title">Orders ({personOrders.length})</div>
              {personOrders.length === 0 ? (
                <p className="muted" style={{ margin: 0, fontSize: 12 }}>No orders yet.</p>
              ) : (
                <div className="col" style={{ gap: 5 }}>
                  {personOrders.slice(0, 4).map((o) => (
                    <a key={o.id} href={href('/commerce/orders', { order: o.id })} className="row" style={{ fontSize: 12.5 }} data-testid={`rail-order-${o.id}`}>
                      <span className="mono">{o.code}</span>
                      <span className="spacer" />
                      <span>{peso(orderTotal(o, s.products))}</span>
                      <span className="chip">{o.status}</span>
                    </a>
                  ))}
                </div>
              )}
              <Button
                size="sm" block icon="plus" testId="rail-new-order"
                onClick={() => navigate('/commerce/orders', { new: '1', person: person.id })}
              >
                New order for {person.name.split(' ')[0]}
              </Button>
            </div>

            <div>
              <div className="rail__sec-title">Internal note</div>
              <Field hint="Only your team sees this.">
                <Textarea
                  value={person.commerce.note}
                  onChange={(v) => commerce.updatePersonNote(person.id, v)}
                  rows={3}
                  placeholder="Sizing, preferences, anything the next agent needs…"
                  testId="rail-note"
                />
              </Field>
            </div>

            <Button size="sm" icon="phone" testId="rail-call" onClick={() => {
              if (!me) return
              commerce.logCall(person.id, 'outbound', me.id)
              toast('Call logged in the call center.', 'ok')
              navigate('/commerce/call-center')
            }}>
              Log a call
            </Button>
          </div>
        ) : (
          <div className="table__empty">No customer selected.</div>
        )}
      </aside>
    </div>
  )
}

function insideWindow(last: string | null): boolean {
  if (!last) return false
  return Date.now() - Date.parse(last) < 24 * 3_600_000
}

/** Deterministic canned-reply picker. Local, offline, and labelled as a draft in the UI. */
function suggestReply(lastCustomerText: string, tone: 'friendly' | 'formal' | 'short'): string {
  const t = lastCustomerText.toLowerCase()
  const base =
    t.includes('how much') || t.includes('price') || t.includes('magkano') ? 'That one is PHP 1,890 plus shipping.'
    : t.includes('cod') ? 'COD is available nationwide via J&T Express.'
    : t.includes('size') || t.includes('small') || t.includes('medium') ? 'Sending the measurement chart now — which size are you after?'
    : t.includes('ship') || t.includes('davao') || t.includes('cebu') ? 'Shipping is PHP 120 Metro Manila and PHP 180 provincial.'
    : t.includes('available') || t.includes('meron') ? 'Yes, still available. Want me to reserve it for 24 hours?'
    : t.includes('return') ? 'Returns are fine within 7 days for a sizing issue.'
    : 'Thanks for messaging! How can I help with this piece?'
  if (tone === 'short') return base
  if (tone === 'formal') return `Good day. ${base} Please let us know how you would like to proceed.`
  return `Hi po! ${base} 😊`
}

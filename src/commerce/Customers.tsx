import { useMemo, useState } from 'react'
import { ChannelIcon, Icon } from '../ui/icons'
import {
  Avatar, Button, Card, Chip, Disambig, Drawer, Field, Input, PageHead, Select, Textarea, Th,
  num, peso, timeAgo, toast, useSort,
} from '../ui/primitives'
import { bridge, commerce } from '../state/actions'
import { useApp } from '../state/store'
import { href, navigate, useLocation } from '../shell/router'
import { customerStats, orderTotal } from './money'
import { downloadCsv, toCsv } from './Orders'

export function Customers() {
  const s = useApp()
  const loc = useLocation()
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('all')
  const [subFilter, setSubFilter] = useState<'all' | 'subscriber' | 'not'>('all')
  const { sort, onSort } = useSort<'name' | 'spend' | 'orders' | 'seen'>('spend')

  // Order count and spend are DERIVED from the order list, so the table, the drawer and
  // the inbox rail can never disagree about the same customer.
  const stats = useMemo(
    () => new Map(s.people.map((p) => [p.id, customerStats(p, s.orders, s.products)])),
    [s.people, s.orders, s.products],
  )

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    const f = s.people.filter((p) => {
      if (tag !== 'all' && !p.commerce.tagIds.includes(tag)) return false
      if (subFilter === 'subscriber' && !p.automation.subscribed) return false
      if (subFilter === 'not' && p.automation.subscribed) return false
      if (!term) return true
      return p.name.toLowerCase().includes(term) || p.email.toLowerCase().includes(term) || p.phone.includes(term)
    })
    return [...f].sort((a, b) => {
      const k = sort.key
      const sa = stats.get(a.id)
      const sb = stats.get(b.id)
      const va = k === 'spend' ? sa?.totalSpend ?? 0 : k === 'orders' ? sa?.orderCount ?? 0 : k === 'seen' ? Date.parse(a.commerce.firstSeenAt) : a.name.toLowerCase()
      const vb = k === 'spend' ? sb?.totalSpend ?? 0 : k === 'orders' ? sb?.orderCount ?? 0 : k === 'seen' ? Date.parse(b.commerce.firstSeenAt) : b.name.toLowerCase()
      if (va < vb) return -sort.dir
      if (va > vb) return sort.dir
      return 0
    })
  }, [s.people, q, tag, subFilter, sort, stats])

  const openId = loc.query.get('person')
  const open = openId ? s.people.find((p) => p.id === openId) ?? null : null

  return (
    <>
      <PageHead
        title="Customers"
        sub="CRM records: what they spent, what they bought, what your team noted."
        actions={
          <Button size="sm" icon="download" testId="customers-export" onClick={() => {
            downloadCsv('botvox-customers.csv', toCsv(['name', 'email', 'phone', 'orders', 'spend', 'is_bot_subscriber'],
              rows.map((p) => [
                p.name, p.email, p.phone,
                String(stats.get(p.id)?.orderCount ?? 0),
                String(stats.get(p.id)?.totalSpend ?? 0),
                String(p.automation.subscribed),
              ])))
            toast(`Exported ${rows.length} customers.`, 'ok')
          }}>Export CSV</Button>
        }
      />

      <Disambig ws="commerce" crossTo={{ label: 'Looking for bot subscribers? Open Subscribers', href: href('/automation/subscribers'), to: 'automation' }}>
        <p><strong>A Customer is a CRM record</strong> — spend, orders, tags, notes. It exists whether or not a bot ever met them.</p>
        <p>A <strong>Subscriber</strong> is the same human seen by the bot: labels, custom fields, opt-in state. Same person, different facts.</p>
      </Disambig>

      <div className="toolbar">
        <Input value={q} onChange={setQ} placeholder="Search name, email or phone…" type="search" testId="customers-search" />
        <Select value={tag} onChange={setTag} testId="customers-tag"
          options={[{ value: 'all', label: 'All tags' }, ...s.conversationTags.map((t) => ({ value: t.id, label: t.name }))]} />
        <Select value={subFilter} onChange={setSubFilter} testId="customers-subscriber"
          options={[
            { value: 'all' as const, label: 'Everyone' },
            { value: 'subscriber' as const, label: 'Also a bot subscriber' },
            { value: 'not' as const, label: 'Human-only (no bot)' },
          ]} />
        <span className="toolbar__spacer" />
        <span className="muted" style={{ fontSize: 12 }} data-testid="customers-count">{num(rows.length)} of {num(s.people.length)}</span>
      </div>

      <Card flush>
        <div className="table-wrap">
          <table className="table">
            <thead><tr>
              <Th label="Customer" k="name" sort={sort} onSort={onSort} />
              <Th label="Channel" />
              <Th label="Tags" />
              <Th label="Orders" k="orders" sort={sort} onSort={onSort} numeric />
              <Th label="Lifetime spend" k="spend" sort={sort} onSort={onSort} numeric />
              <Th label="Bot" />
              <Th label="First seen" k="seen" sort={sort} onSort={onSort} />
              <Th label="" />
            </tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={8} className="table__empty">Nobody matches.</td></tr> : rows.slice(0, 60).map((p) => {
                const ch = s.channels.find((c) => c.id === p.channelId)
                return (
                  <tr key={p.id} data-testid={`customer-row-${p.id}`}>
                    <td>
                      <span className="person">
                        <Avatar name={p.name} hue={p.avatarHue} size="sm" />
                        <span style={{ minWidth: 0 }}>
                          <span className="person__name">{p.name}</span>
                          <span className="person__sub">{p.email}</span>
                        </span>
                      </span>
                    </td>
                    <td>{ch ? <span className="row"><ChannelIcon kind={ch.kind} size={13} />{ch.kind}</span> : '—'}</td>
                    <td>
                      <span className="row row--wrap" style={{ gap: 4 }}>
                        {p.commerce.tagIds.map((t) => {
                          const tg = s.conversationTags.find((x) => x.id === t)
                          return tg ? <span key={t} className="chip" style={{ color: tg.color, borderColor: tg.color }}>{tg.name}</span> : null
                        })}
                      </span>
                    </td>
                    <td className="num">{stats.get(p.id)?.orderCount ?? 0}</td>
                    <td className="num">{peso(stats.get(p.id)?.totalSpend ?? 0)}</td>
                    <td>
                      {p.automation.subscribed
                        ? <Chip tone="automation">subscriber</Chip>
                        : <Chip>human only</Chip>}
                    </td>
                    <td className="muted nowrap">{timeAgo(p.commerce.firstSeenAt)}</td>
                    <td>
                      <Button size="sm" variant="ghost" icon="chevronRight" title={`Open ${p.name}`} testId={`customer-open-${p.id}`}
                        onClick={() => navigate('/commerce/customers', { person: p.id })} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {rows.length > 60 ? <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>Showing the first 60 of {rows.length}. Narrow the search to see the rest.</p> : null}

      {open ? <CustomerDrawer key={open.id} id={open.id} onClose={() => navigate('/commerce/customers')} /> : null}
    </>
  )
}

function CustomerDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useApp()
  const p = s.people.find((x) => x.id === id)
  const [note, setNote] = useState(p?.commerce.note ?? '')
  if (!p) return null
  const orders = s.orders.filter((o) => o.personId === p.id)
  const conv = s.conversations.find((c) => c.personId === p.id)
  const spend = orders.filter((o) => o.status !== 'cancelled').reduce((a, o) => a + orderTotal(o, s.products), 0)

  return (
    <Drawer
      title={p.name}
      sub={`${p.email} · ${p.phone}`}
      onClose={onClose}
      testId="customer-drawer"
      footer={<Button variant="primary" icon="check" testId="customer-save" onClick={() => { commerce.updatePersonNote(p.id, note); toast('Note saved', 'ok') }}>Save note</Button>}
    >
      <div className="row"><Avatar name={p.name} hue={p.avatarHue} size="lg" />
        <dl className="kv-grid" style={{ flex: 1 }}>
          <dt>Orders</dt><dd>{orders.length}</dd>
          <dt>Spend</dt><dd>{peso(spend)}</dd>
          <dt>First seen</dt><dd>{timeAgo(p.commerce.firstSeenAt)}</dd>
        </dl>
      </div>

      <div className="facets">
        <div className="facet" data-ws="commerce">
          <div className="facet__head"><Icon name="commerce" size={14} /><span className="facet__title">Commerce facet</span></div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--fg-1)' }}>
            {orders.filter((o) => o.status !== 'cancelled').length} live orders worth {peso(spend)}
            {orders.length !== orders.filter((o) => o.status !== 'cancelled').length
              ? ` (${orders.length - orders.filter((o) => o.status !== 'cancelled').length} cancelled, excluded)`
              : ''}. Tags and notes are set by your team.
          </p>
        </div>
        <div className="facet" data-ws="automation">
          <div className="facet__head">
            <Icon name="automation" size={14} /><span className="facet__title">Automation facet</span>
            <span className="spacer" />
            {p.automation.subscribed
              ? <a className="chip" href={href('/automation/subscribers', { person: p.id })} data-testid="customer-open-subscriber">Open subscriber</a>
              : <button type="button" className="chip" data-testid="customer-enrol" onClick={() => { bridge.enrolSubscriber(p.id); toast('Enrolled as a bot subscriber.', 'ok') }}>Enrol as subscriber</button>}
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--fg-1)' }}>
            {p.automation.subscribed
              ? `Subscribed ${p.automation.subscribedAt ? timeAgo(p.automation.subscribedAt) : ''}. ${p.automation.labelIds.length} labels, ${Object.keys(p.automation.customFields).length} custom fields.`
              : 'Not a bot subscriber. The bot has never enrolled this person.'}
          </p>
        </div>
      </div>

      <div>
        <div className="rail__sec-title">Tags</div>
        <div className="row row--wrap" style={{ gap: 5 }}>
          {s.conversationTags.map((t) => (
            <Chip key={t.id} pressed={p.commerce.tagIds.includes(t.id)} testId={`customer-tag-${t.id}`}
              onClick={() => { commerce.togglePersonTag(p.id, t.id); toast(`Tag "${t.name}" toggled`) }}>{t.name}</Chip>
          ))}
        </div>
      </div>

      <div>
        <div className="rail__sec-title">Orders</div>
        {orders.length === 0 ? <p className="muted" style={{ margin: 0, fontSize: 12 }}>No orders.</p> : orders.map((o) => (
          <a key={o.id} className="row" style={{ fontSize: 12.5, padding: '3px 0' }} href={href('/commerce/orders', { order: o.id })} data-testid={`customer-order-${o.id}`}>
            <span className="mono">{o.code}</span><span className="spacer" /><span>{peso(orderTotal(o, s.products))}</span><Chip>{o.status}</Chip>
          </a>
        ))}
      </div>

      <Field label="Internal note"><Textarea value={note} onChange={setNote} rows={3} testId="customer-note" /></Field>

      {conv ? (
        <a className="disambig__cross" href={href('/commerce/conversations', { c: conv.id })} data-testid="customer-open-thread">
          <Icon name="inbox" size={13} /> Open their conversation <Icon name="arrowRight" size={13} />
        </a>
      ) : null}
    </Drawer>
  )
}

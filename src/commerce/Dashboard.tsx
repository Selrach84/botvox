import { useMemo } from 'react'
import { BarChart, Donut, LineChart } from '../ui/charts'
import { ChannelIcon, Icon } from '../ui/icons'
import { Button, Card, Chip, Disambig, PageHead, Stat, num, peso, pct, timeAgo, toast } from '../ui/primitives'
import { shell } from '../state/actions'
import { inScope } from '../state/permissions'
import { href, navigate } from '../shell/router'
import { useApp } from '../state/store'
import { orderTotal } from './money'

export function CommerceDashboard() {
  const full = useApp()
  // The topbar channel scope narrows the whole workspace, so every figure on this page is
  // computed from the scoped slice rather than the whole world.
  const s = useMemo(() => {
    if (full.prefs.channelScope === 'all') return full
    return {
      ...full,
      conversations: full.conversations.filter((c) => inScope(c.channelId, full.prefs.channelScope)),
      orders: full.orders.filter((o) => inScope(o.channelId, full.prefs.channelScope)),
      posts: full.posts.filter((p) => inScope(p.channelId, full.prefs.channelScope)),
    }
  }, [full])

  const m = useMemo(() => {
    const revenue = s.orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((a, o) => a + orderTotal(o, s.products), 0)
    const completed = s.orders.filter((o) => o.status === 'completed')
    const completedRevenue = completed.reduce((a, o) => a + orderTotal(o, s.products), 0)
    const openThreads = s.conversations.filter((c) => c.status === 'open').length
    const botThreads = s.conversations.filter((c) => c.drivenBy === 'bot').length
    const unread = s.conversations.reduce((a, c) => a + c.unread, 0)

    // 7-day series derived from real seeded timestamps, not invented numbers.
    const days: string[] = []
    const convPerDay: number[] = []
    const revPerDay: number[] = []
    for (let i = 6; i >= 0; i--) {
      const start = new Date()
      start.setHours(0, 0, 0, 0)
      start.setDate(start.getDate() - i)
      const end = new Date(start)
      end.setDate(end.getDate() + 1)
      days.push(start.toLocaleDateString('en-PH', { weekday: 'short' }))
      convPerDay.push(s.conversations.filter((c) => {
        const t = Date.parse(c.lastAt)
        return t >= start.getTime() && t < end.getTime()
      }).length)
      revPerDay.push(s.orders.reduce((a, o) => {
        const t = Date.parse(o.createdAt)
        return t >= start.getTime() && t < end.getTime() && o.status !== 'cancelled'
          ? a + orderTotal(o, s.products) : a
      }, 0))
    }

    const byChannel = s.channels.filter((c) => c.connected).map((c) => ({
      label: c.name.split(' ')[0] ?? c.name,
      value: s.orders
        .filter((o) => o.channelId === c.id && o.status !== 'cancelled')
        .reduce((a, o) => a + orderTotal(o, s.products), 0),
    }))

    return { revenue, completedRevenue, completed: completed.length, openThreads, botThreads, unread, days, convPerDay, revPerDay, byChannel }
  }, [s])

  const statusCounts = [
    { label: 'New', value: s.orders.filter((o) => o.status === 'new').length, color: 'var(--info)' },
    { label: 'Confirmed', value: s.orders.filter((o) => o.status === 'confirmed').length, color: '#7c5cff' },
    { label: 'Packed', value: s.orders.filter((o) => o.status === 'packed').length, color: 'var(--warn)' },
    { label: 'Shipped', value: s.orders.filter((o) => o.status === 'shipped').length, color: '#06b6d4' },
    { label: 'Completed', value: s.orders.filter((o) => o.status === 'completed').length, color: 'var(--ok)' },
    { label: 'Cancelled', value: s.orders.filter((o) => o.status === 'cancelled').length, color: 'var(--bad)' },
  ]

  const recent = s.orders.slice(0, 6)

  return (
    <>
      <PageHead
        title="Dashboard"
        sub="How the shop is doing right now — money, orders and human reply load."
        actions={
          <>
            <Button icon="refresh" testId="dash-sync" onClick={() => {
              for (const c of s.channels) if (c.connected) shell.syncChannel(c.id)
              toast('Connected channels re-synced.', 'ok')
            }}>
              Sync channels
            </Button>
            <Button variant="primary" icon="orders" testId="dash-new-order" onClick={() => navigate('/commerce/orders', { new: '1' })}>
              New order
            </Button>
          </>
        }
      />

      <Disambig ws="commerce" crossTo={{ label: 'Looking for what the BOT did? Open Bot overview', href: href('/automation/overview'), to: 'automation' }}>
        <p><strong>This is the Commerce dashboard.</strong> Every number here is money, orders and human reply speed.</p>
        <p>It does not measure the bot. Flow entries, keyword hits and automated sends live in Automation.</p>
        {full.prefs.channelScope !== 'all' ? (
          <p data-testid="dash-scope-note">
            <strong>Scoped to {full.channels.find((c) => c.id === full.prefs.channelScope)?.name ?? 'one channel'}.</strong>{' '}
            {num(s.conversations.length)} of {num(full.conversations.length)} threads and {num(s.orders.length)} of {num(full.orders.length)} orders
            are in view. Change it in the topbar.
          </p>
        ) : null}
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Stat
          label="Pipeline value" value={peso(m.revenue)} icon="wallet"
          delta={{ dir: 'up', text: pct(m.completedRevenue, m.revenue || 1) }}
          foot={`${peso(m.completedRevenue)} completed`}
        />
        <Stat label="Orders" value={num(s.orders.length)} icon="orders" foot={`${m.completed} completed · ${statusCounts[0]?.value ?? 0} awaiting confirm`} />
        <Stat label="Open threads" value={num(m.openThreads)} icon="inbox" foot={`${m.unread} unread messages`} />
        <Stat
          label="Handled by bot" value={pct(m.botThreads, s.conversations.length)} icon="automation"
          foot={`${m.botThreads} of ${s.conversations.length} threads`}
        />
      </div>

      <div className="grid grid--2" style={{ marginBottom: 14 }}>
        <Card title="Conversations, last 7 days" sub="Threads with activity per day" icon="stats">
          <LineChart labels={m.days} series={[{ label: 'Conversations', values: m.convPerDay }]} testId="chart-conversations" />
        </Card>
        <Card title="Revenue, last 7 days" sub="Order value created per day" icon="wallet">
          <LineChart labels={m.days} series={[{ label: 'Revenue', values: m.revPerDay, color: 'var(--ok)' }]} testId="chart-revenue" />
        </Card>
      </div>

      <div className="grid grid--2" style={{ marginBottom: 14 }}>
        <Card title="Revenue by channel" sub="Where the money actually comes from" icon="channels">
          <BarChart data={m.byChannel} horizontal testId="chart-by-channel" />
        </Card>
        <Card title="Order pipeline" sub="Live count in each stage" icon="orders"
          actions={<Button size="sm" iconRight="arrowRight" testId="dash-open-orders" onClick={() => navigate('/commerce/orders')}>Open orders</Button>}
        >
          <Donut data={statusCounts} testId="chart-pipeline" />
        </Card>
      </div>

      <Card
        title="Connected channels" sub="Click a channel to work its settings" icon="channels" flush
        actions={<Button size="sm" iconRight="arrowRight" testId="dash-open-channels" onClick={() => navigate('/commerce/channels')}>Manage</Button>}
      >
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Channel</th><th>Handle</th><th className="num">Followers</th><th className="num">Open threads</th><th>Last sync</th><th>Status</th></tr>
            </thead>
            <tbody>
              {s.channels.map((c) => (
                <tr key={c.id}>
                  <td>
                    <span className="row"><ChannelIcon kind={c.kind} size={16} /><strong>{c.name}</strong></span>
                  </td>
                  <td className="mono muted">{c.handle}</td>
                  <td className="num">{num(c.followers)}</td>
                  <td className="num">{num(s.conversations.filter((x) => x.channelId === c.id && x.status === 'open').length)}</td>
                  <td className="muted nowrap">{timeAgo(c.lastSyncAt)}</td>
                  <td>
                    <Chip tone={c.connected ? 'ok' : 'bad'} dot>{c.connected ? 'connected' : 'disconnected'}</Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ height: 14 }} />

      <Card title="Recent orders" sub="Newest first" icon="orders" flush
        actions={<Button size="sm" iconRight="arrowRight" testId="dash-all-orders" onClick={() => navigate('/commerce/orders')}>See all</Button>}
      >
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Code</th><th>Customer</th><th>Channel</th><th className="num">Total</th><th>Status</th><th>Created</th><th /></tr>
            </thead>
            <tbody>
              {recent.map((o) => {
                const p = s.people.find((x) => x.id === o.personId)
                const ch = s.channels.find((x) => x.id === o.channelId)
                return (
                  <tr key={o.id}>
                    <td className="mono"><strong>{o.code}</strong></td>
                    <td>{p?.name ?? '—'}</td>
                    <td>{ch ? <span className="row"><ChannelIcon kind={ch.kind} size={13} />{ch.kind}</span> : '—'}</td>
                    <td className="num">{peso(orderTotal(o, s.products))}</td>
                    <td><Chip tone={o.status === 'completed' ? 'ok' : o.status === 'cancelled' ? 'bad' : o.status === 'new' ? 'info' : 'warn'}>{o.status}</Chip></td>
                    <td className="muted nowrap">{timeAgo(o.createdAt)}</td>
                    <td>
                      <Button size="sm" variant="ghost" icon="chevronRight" title={`Open ${o.code}`} testId={`dash-order-${o.id}`}
                        onClick={() => navigate('/commerce/orders', { order: o.id })} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ height: 14 }} />

      <Card title="Hand-off from Automation" sub="Threads a bot is currently driving — a human can take any of them over" icon="swap" flush>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Customer</th><th>Flow driving it</th><th className="num">Messages</th><th>Last activity</th><th /></tr></thead>
            <tbody>
              {s.conversations.filter((c) => c.drivenBy === 'bot').slice(0, 5).map((c) => {
                const p = s.people.find((x) => x.id === c.personId)
                const f = s.flows.find((x) => x.id === c.activeFlowId)
                return (
                  <tr key={c.id}>
                    <td>{p?.name ?? '—'}</td>
                    <td>
                      <span className="row">
                        <Chip tone="automation">Automation</Chip>
                        <a href={href('/automation/flows', { flow: f?.id ?? '' })} data-testid={`dash-flow-${c.id}`}>{f?.name ?? 'unknown flow'}</a>
                      </span>
                    </td>
                    <td className="num">{c.messages.length}</td>
                    <td className="muted nowrap">{timeAgo(c.lastAt)}</td>
                    <td>
                      <Button size="sm" icon="inbox" testId={`dash-takeover-${c.id}`} onClick={() => navigate('/commerce/conversations', { c: c.id })}>
                        Open thread
                      </Button>
                    </td>
                  </tr>
                )
              })}
              {s.conversations.every((c) => c.drivenBy !== 'bot') ? (
                <tr><td colSpan={5} className="table__empty">No thread is under a bot right now.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="muted" style={{ fontSize: 11.5, marginTop: 16, display: 'flex', gap: 6, alignItems: 'center' }}>
        <Icon name="info" size={13} /> Seeded demo data, stored in this browser. Nothing here calls a network.
      </p>
    </>
  )
}

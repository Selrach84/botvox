import { useMemo, useState } from 'react'
import { BarChart, Donut, Funnel, LineChart } from '../ui/charts'
import { ChannelIcon, Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, PageHead, Select, Tabs, num, peso, pct, timeAgo, toast,
} from '../ui/primitives'
import { useApp } from '../state/store'
import { href } from '../shell/router'
import { customerStats, orderTotal } from './money'
import { duration, medianFirstReply } from './metrics'
import { downloadCsv, toCsv } from './Orders'

/**
 * Advertising spend has no source inside this app — there is no ad account to read. Rather
 * than invent a number and present it as measured, the figures live here as named demo
 * fixtures and the UI says so on the tab.
 */
const AD_FIXTURE = {
  note: 'Demo fixture. BOTVOX has no ad-account connection, so these are stated inputs, not measurements.',
  spendByChannelKind: { messenger: 21_400, instagram: 12_800, whatsapp: 4_200, tiktok: 9_800, zalo: 0 } as Record<string, number>,
  attributionShare: 0.46,
}

type Tab = 'overview' | 'connection' | 'engagement' | 'ads' | 'review' | 'export'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'connection', label: 'Connection' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'ads', label: 'Ad statistics' },
  { id: 'review', label: 'Review' },
  { id: 'export', label: 'Export' },
]

export function Statistics() {
  const s = useApp()
  const [tab, setTab] = useState<Tab>('overview')
  const [range, setRange] = useState<'7' | '30' | '90'>('30')

  const days = Number(range)
  const series = useMemo(() => {
    const labels: string[] = []
    const revenue: number[] = []
    const orders: number[] = []
    const threads: number[] = []
    const step = days > 30 ? 7 : days > 7 ? 3 : 1
    for (let i = days; i >= 0; i -= step) {
      const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - i)
      const end = new Date(start); end.setDate(end.getDate() + step)
      labels.push(start.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }))
      const inRange = (iso: string) => { const t = Date.parse(iso); return t >= start.getTime() && t < end.getTime() }
      revenue.push(s.orders.filter((o) => o.status !== 'cancelled' && inRange(o.createdAt)).reduce((a, o) => a + orderTotal(o, s.products), 0))
      orders.push(s.orders.filter((o) => inRange(o.createdAt)).length)
      threads.push(s.conversations.filter((c) => inRange(c.lastAt)).length)
    }
    return { labels, revenue, orders, threads }
  }, [s, days])

  const totalRevenue = s.orders.filter((o) => o.status !== 'cancelled').reduce((a, o) => a + orderTotal(o, s.products), 0)
  const completed = s.orders.filter((o) => o.status === 'completed')
  const reply = useMemo(() => medianFirstReply(s.conversations), [s.conversations])
  const adSpend = useMemo(
    () => s.channels.filter((c) => c.connected).reduce((a, c) => a + (AD_FIXTURE.spendByChannelKind[c.kind] ?? 0), 0),
    [s.channels],
  )

  return (
    <>
      <PageHead
        title="Statistics"
        sub="How the BUSINESS is doing — money, orders, reply speed, ad spend."
        actions={
          <Select value={range} onChange={setRange} testId="stats-range"
            options={[{ value: '7' as const, label: 'Last 7 days' }, { value: '30' as const, label: 'Last 30 days' }, { value: '90' as const, label: 'Last 90 days' }]} />
        }
      />

      <Disambig ws="commerce" crossTo={{ label: 'Measuring the BOT instead? Open Bot analytics', href: href('/automation/analytics'), to: 'automation' }}>
        <p><strong>Statistics measures the business.</strong> Revenue, orders, response time, ad return.</p>
        <p>Flow funnels, node drop-off and keyword hit rates are a different question and live in Automation.</p>
      </Disambig>

      <Tabs tabs={TABS} active={tab} onChange={setTab} idPrefix="stats-tab" />

      {tab === 'overview' ? (
        <>
          <div className="grid grid--4" style={{ marginBottom: 14 }}>
            <Card><div className="stat"><div className="stat__label"><Icon name="wallet" size={13} />Revenue</div><div className="stat__value">{peso(totalRevenue)}</div><div className="stat__foot">{peso(completed.reduce((a, o) => a + orderTotal(o, s.products), 0))} completed</div></div></Card>
            <Card><div className="stat"><div className="stat__label"><Icon name="orders" size={13} />Orders</div><div className="stat__value">{num(s.orders.length)}</div><div className="stat__foot">{pct(completed.length, s.orders.length)} completion</div></div></Card>
            <Card><div className="stat"><div className="stat__label"><Icon name="target" size={13} />Average order</div><div className="stat__value">{peso(s.orders.length ? totalRevenue / s.orders.length : 0)}</div></div></Card>
            <Card><div className="stat"><div className="stat__label"><Icon name="clock" size={13} />Median first reply</div><div className="stat__value" data-testid="stats-median-reply">{duration(reply.seconds)}</div><div className="stat__foot">{reply.samples > 0 ? `measured across ${reply.samples} threads with a human reply` : 'no thread has a human reply yet'}</div></div></Card>
          </div>
          <div className="grid grid--2">
            <Card title="Revenue" sub={`Last ${days} days`} icon="stats">
              <LineChart labels={series.labels} series={[{ label: 'Revenue', values: series.revenue, color: 'var(--ok)' }]} testId="stats-revenue" />
            </Card>
            <Card title="Orders and conversations" sub="Volume side by side" icon="stats">
              <LineChart labels={series.labels} series={[
                { label: 'Orders', values: series.orders },
                { label: 'Conversations', values: series.threads, color: 'var(--info)' },
              ]} testId="stats-volume" />
            </Card>
          </div>
        </>
      ) : null}

      {tab === 'connection' ? (
        <div className="grid grid--2">
          <Card title="Channel health" sub="Connection state and last sync" icon="channels" flush>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Channel</th><th className="num">Followers</th><th className="num">Threads</th><th>Last sync</th><th>State</th></tr></thead>
                <tbody>
                  {s.channels.map((c) => (
                    <tr key={c.id}>
                      <td><span className="row"><ChannelIcon kind={c.kind} size={15} />{c.name}</span></td>
                      <td className="num">{num(c.followers)}</td>
                      <td className="num">{num(s.conversations.filter((x) => x.channelId === c.id).length)}</td>
                      <td className="muted nowrap">{timeAgo(c.lastSyncAt)}</td>
                      <td><Chip tone={c.connected ? 'ok' : 'bad'} dot>{c.connected ? 'connected' : 'off'}</Chip></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Threads by channel" icon="inbox">
            <Donut testId="stats-channel-donut" data={s.channels.filter((c) => c.connected).map((c, i) => ({
              label: c.name.split(' ')[0] ?? c.kind,
              value: s.conversations.filter((x) => x.channelId === c.id).length,
              color: ['#00b5a3', '#7c5cff', '#f59e0b', '#3b82f6', '#ef4444'][i % 5] ?? '#64748b',
            }))} />
          </Card>
        </div>
      ) : null}

      {tab === 'engagement' ? (
        <div className="grid grid--2">
          <Card title="Post engagement" sub="Reactions, comments and shares per post" icon="post">
            <BarChart horizontal testId="stats-post-engagement" data={s.posts.filter((p) => p.status === 'published').slice(0, 8).map((p) => ({
              label: p.text.slice(0, 28) + (p.text.length > 28 ? '…' : ''),
              value: p.likes + p.comments + p.shares,
            }))} />
          </Card>
          <Card title="Conversation funnel" sub="From first message to a completed order" icon="target">
            <Funnel testId="stats-funnel" steps={[
              { label: 'Conversations', value: s.conversations.length },
              { label: 'Replied by a human', value: s.conversations.filter((c) => c.messages.some((m) => m.author === 'agent')).length },
              { label: 'Became an order', value: s.orders.length },
              { label: 'Confirmed or later', value: s.orders.filter((o) => o.status !== 'new' && o.status !== 'cancelled').length },
              { label: 'Completed', value: completed.length },
            ]} />
          </Card>
        </div>
      ) : null}

      {tab === 'ads' ? (
        <>
          <div className="disambig" style={{ borderLeftColor: 'var(--warn)' }} data-testid="stats-ad-fixture-note">
            <span className="disambig__ico" style={{ color: 'var(--warn)' }}><Icon name="warning" size={17} /></span>
            <div className="disambig__body">
              <p><strong>These figures are stated inputs, not measurements.</strong> {AD_FIXTURE.note}</p>
              <p>
                Spend is the fixture per connected channel ({Object.entries(AD_FIXTURE.spendByChannelKind).map(([k, v]) => `${k} ${peso(v)}`).join(' · ')}),
                and attribution is a flat {Math.round(AD_FIXTURE.attributionShare * 100)}% of real pipeline revenue. Everything on the other tabs is computed from the app's own data.
              </p>
            </div>
          </div>
          <div className="grid grid--4" style={{ marginBottom: 14 }}>
            <Card><div className="stat"><div className="stat__label"><Icon name="wallet" size={13} />Ad spend (fixture)</div><div className="stat__value">{peso(adSpend)}</div><div className="stat__foot">across {s.channels.filter((c) => c.connected).length} connected channels</div></div></Card>
            <Card><div className="stat"><div className="stat__label"><Icon name="target" size={13} />Attributed revenue</div><div className="stat__value">{peso(Math.round(totalRevenue * AD_FIXTURE.attributionShare))}</div><div className="stat__foot">{Math.round(AD_FIXTURE.attributionShare * 100)}% of measured pipeline</div></div></Card>
            <Card><div className="stat"><div className="stat__label"><Icon name="stats" size={13} />ROAS</div><div className="stat__value">{adSpend > 0 ? `${(Math.round(totalRevenue * AD_FIXTURE.attributionShare) / adSpend).toFixed(2)}×` : '—'}</div></div></Card>
            <Card><div className="stat"><div className="stat__label"><Icon name="megaphone" size={13} />Cost per conversation</div><div className="stat__value">{peso(adSpend / Math.max(1, s.conversations.length))}</div><div className="stat__foot">fixture spend ÷ {num(s.conversations.length)} real threads</div></div></Card>
          </div>
          <Card title="Spend by channel" sub="Fixture value for each connected channel, matched by platform rather than list position" icon="channels">
            <BarChart testId="stats-ad-spend" data={s.channels.filter((c) => c.connected).map((c) => ({
              label: c.kind,
              value: AD_FIXTURE.spendByChannelKind[c.kind] ?? 0,
            }))} />
          </Card>
        </>
      ) : null}

      {tab === 'review' ? (
        <div className="grid grid--2">
          <Card title="Agent workload" sub="Threads currently assigned" icon="users" flush>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Agent</th><th>Role</th><th className="num">Assigned</th><th className="num">Resolved</th><th>Status</th></tr></thead>
                <tbody>
                  {s.agents.map((a) => {
                    const assigned = s.conversations.filter((c) => c.assigneeId === a.id)
                    return (
                      <tr key={a.id}>
                        <td><strong>{a.name}</strong></td>
                        <td><Chip>{a.role}</Chip></td>
                        <td className="num">{assigned.length}</td>
                        <td className="num">{assigned.filter((c) => c.status === 'resolved').length}</td>
                        <td><Chip tone={a.online ? 'ok' : undefined} dot>{a.online ? 'online' : 'away'}</Chip></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Thread outcomes" icon="inbox">
            <Donut testId="stats-outcome-donut" data={[
              { label: 'Open', value: s.conversations.filter((c) => c.status === 'open').length, color: 'var(--info)' },
              { label: 'Pending', value: s.conversations.filter((c) => c.status === 'pending').length, color: 'var(--warn)' },
              { label: 'Resolved', value: s.conversations.filter((c) => c.status === 'resolved').length, color: 'var(--ok)' },
              { label: 'Spam', value: s.conversations.filter((c) => c.status === 'spam').length, color: 'var(--bad)' },
            ]} />
          </Card>
        </div>
      ) : null}

      {tab === 'export' ? (
        <Card title="Export" sub="Each button writes a real CSV from the data currently in the app." icon="download">
          <div className="grid grid--2" style={{ gap: 10 }}>
            <Button icon="download" testId="export-orders" onClick={() => {
              const rows = s.orders.map((o) => [o.code, s.people.find((p) => p.id === o.personId)?.name ?? '', o.status, String(orderTotal(o, s.products)), o.createdAt])
              downloadCsv('botvox-statistics-orders.csv', toCsv(['code', 'customer', 'status', 'total', 'created'], rows))
              toast(`Exported ${rows.length} order rows.`, 'ok')
            }}>Orders ({num(s.orders.length)} rows)</Button>
            <Button icon="download" testId="export-conversations" onClick={() => {
              const rows = s.conversations.map((c) => [
                s.people.find((p) => p.id === c.personId)?.name ?? '', c.status, c.drivenBy,
                String(c.messages.length), String(c.unread), c.lastAt,
              ])
              downloadCsv('botvox-statistics-conversations.csv', toCsv(['customer', 'status', 'driven_by', 'messages', 'unread', 'last_activity'], rows))
              toast(`Exported ${rows.length} conversation rows.`, 'ok')
            }}>Conversations ({num(s.conversations.length)} rows)</Button>
            <Button icon="download" testId="export-products" onClick={() => {
              const rows = s.products.map((p) => [p.sku, p.name, p.category, String(p.price), String(p.stock)])
              downloadCsv('botvox-statistics-products.csv', toCsv(['sku', 'name', 'category', 'price', 'stock'], rows))
              toast(`Exported ${rows.length} product rows.`, 'ok')
            }}>Products ({num(s.products.length)} rows)</Button>
            <Button icon="download" testId="export-customers" onClick={() => {
              const rows = s.people.map((p) => {
                const cs = customerStats(p, s.orders, s.products)
                return [p.name, p.email, String(cs.orderCount), String(cs.totalSpend), String(p.automation.subscribed)]
              })
              downloadCsv('botvox-statistics-customers.csv', toCsv(['name', 'email', 'orders', 'spend', 'bot_subscriber'], rows))
              toast(`Exported ${rows.length} customer rows.`, 'ok')
            }}>Customers ({num(s.people.length)} rows)</Button>
          </div>
          <p className="muted" style={{ fontSize: 11.5, marginTop: 12, marginBottom: 0 }}>
            Each file has a header row plus one row per record, so the row count above is exactly what lands in the file.
          </p>
        </Card>
      ) : null}
    </>
  )
}

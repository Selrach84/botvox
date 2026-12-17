import { useMemo, useState } from 'react'
import { BarChart, Donut, Funnel, LineChart } from '../ui/charts'
import { Icon } from '../ui/icons'
import { Button, Card, Chip, Disambig, PageHead, Select, Tabs, Th, num, pct, toast } from '../ui/primitives'
import { useApp } from '../state/store'
import { href } from '../shell/router'
import { downloadCsv, toCsv } from '../commerce/Orders'

type Tab = 'flows' | 'nodes' | 'keywords' | 'audience' | 'export'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'flows', label: 'Flow performance' },
  { id: 'nodes', label: 'Node drop-off' },
  { id: 'keywords', label: 'Keywords' },
  { id: 'audience', label: 'Audience' },
  { id: 'export', label: 'Export' },
]

export function BotAnalytics() {
  const s = useApp()
  const [tab, setTab] = useState<Tab>('flows')
  const [flowId, setFlowId] = useState(s.flows[0]?.id ?? '')

  const flow = s.flows.find((f) => f.id === flowId) ?? s.flows[0] ?? null

  const nodeFunnel = useMemo(() => {
    if (!flow) return []
    // Walk the graph from the trigger, breadth-first, and model drop-off per hop.
    const start = flow.nodes.find((n) => n.kind === 'trigger') ?? flow.nodes[0]
    if (!start) return []
    const seen = new Set<string>([start.id])
    const order = [start]
    const queue = [start.id]
    while (queue.length > 0) {
      const id = queue.shift()
      if (!id) break
      for (const e of flow.edges.filter((x) => x.from === id)) {
        if (seen.has(e.to)) continue
        const n = flow.nodes.find((x) => x.id === e.to)
        if (!n) continue
        seen.add(n.id)
        order.push(n)
        queue.push(n.id)
      }
    }
    let value = flow.stats.entered
    return order.map((n, i) => {
      // The GRAPH is real (walked along the flow's own links); the attrition per hop is a
      // stated model, because no per-node counter is stored. The caption says so.
      if (i > 0) value = Math.round(value * (n.kind === 'quickReply' ? 0.72 : n.kind === 'condition' ? 0.88 : 0.93))
      return { label: `${n.kind} · ${n.title}`, value }
    })
  }, [flow])

  const labels = useMemo(() => {
    const out: string[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i)
      out.push(d.toLocaleDateString('en-PH', { day: 'numeric', month: 'short' }))
    }
    return out
  }, [])

  const entries = useMemo(() => {
    // One measured number (lifetime entries) spread deterministically across the 14 buckets.
    // Labelled as modelled in the card caption — there is no per-day counter to read.
    const total = flow?.stats.entered ?? 0
    return labels.map((_, i) => Math.round((total / 14) * (0.6 + ((i * 37) % 11) / 10)))
  }, [flow, labels])

  return (
    <>
      <PageHead
        title="Bot analytics"
        sub="How the automation performs: flow funnels, node drop-off, keyword hit rates."
        actions={
          <Select value={flowId} onChange={setFlowId} testId="ba-flow"
            options={s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))} />
        }
      />

      <Disambig ws="automation" crossTo={{ label: 'Revenue, orders and ad return are in Commerce → Statistics', href: href('/commerce/statistics'), to: 'commerce' }}>
        <p><strong>Bot analytics measures the bot.</strong> Entries, completions, drop-off, keyword hits.</p>
        <p>It carries no revenue figure on purpose — attributing money to a bot step is a business question, answered in Commerce Statistics.</p>
      </Disambig>

      <Tabs tabs={TABS} active={tab} onChange={setTab} idPrefix="ba-tab" />

      {tab === 'flows' ? (
        <>
          <div className="grid grid--4" style={{ marginBottom: 14 }}>
            <Card><div className="stat"><div className="stat__label"><Icon name="flow" size={13} />Flows</div><div className="stat__value">{num(s.flows.length)}</div><div className="stat__foot">{s.flows.filter((f) => f.status === 'live').length} live</div></div></Card>
            <Card><div className="stat"><div className="stat__label"><Icon name="trigger" size={13} />Entries</div><div className="stat__value">{num(s.flows.reduce((a, f) => a + f.stats.entered, 0))}</div></div></Card>
            <Card><div className="stat"><div className="stat__label"><Icon name="check" size={13} />Completions</div><div className="stat__value">{num(s.flows.reduce((a, f) => a + f.stats.completed, 0))}</div></div></Card>
            <Card><div className="stat"><div className="stat__label"><Icon name="target" size={13} />Completion rate</div><div className="stat__value">{pct(s.flows.reduce((a, f) => a + f.stats.completed, 0), s.flows.reduce((a, f) => a + f.stats.entered, 0))}</div></div></Card>
          </div>
          <div className="grid grid--2" style={{ marginBottom: 14 }}>
            <Card
              title={flow ? `Entries — ${flow.name}` : 'Entries'}
              sub="Lifetime total spread over 14 days — shape is modelled, total is measured"
              icon="stats"
            >
              <LineChart labels={labels} series={[{ label: 'Entries', values: entries }]} testId="ba-entries" />
              <p className="muted" style={{ fontSize: 11.5, marginTop: 10, marginBottom: 0 }}>
                The flow's entered counter is a lifetime total with no per-day history behind it, so the daily
                shape here is a deterministic spread of that one number, not fourteen measurements.
              </p>
            </Card>
            <Card title="Completion by flow" sub="Entered versus completed" icon="flow">
              <BarChart horizontal testId="ba-completion"
                data={s.flows.map((f) => ({
                  label: f.name,
                  value: f.stats.entered === 0 ? 0 : Math.round((f.stats.completed / f.stats.entered) * 100),
                  color: f.status === 'live' ? 'var(--accent)' : 'var(--fg-2)',
                }))} />
            </Card>
          </div>
          <Card flush>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><Th label="Flow" /><Th label="Status" /><Th label="Nodes" numeric /><Th label="Links" numeric /><Th label="Entered" numeric /><Th label="Completed" numeric /><Th label="Rate" numeric /><Th label="" /></tr></thead>
                <tbody>
                  {s.flows.map((f) => (
                    <tr key={f.id} data-testid={`ba-row-${f.id}`}>
                      <td><strong>{f.name}</strong></td>
                      <td><Chip tone={f.status === 'live' ? 'ok' : f.status === 'paused' ? 'warn' : undefined} dot>{f.status}</Chip></td>
                      <td className="num">{f.nodes.length}</td>
                      <td className="num">{f.edges.length}</td>
                      <td className="num">{num(f.stats.entered)}</td>
                      <td className="num">{num(f.stats.completed)}</td>
                      <td className="num">{pct(f.stats.completed, f.stats.entered)}</td>
                      <td><a className="chip" href={href('/automation/flows', { flow: f.id })} data-testid={`ba-open-${f.id}`}>Open</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : null}

      {tab === 'nodes' ? (
        <Card
          title={flow ? `Node drop-off — ${flow.name}` : 'Node drop-off'}
          sub="Real graph order, modelled attrition"
          icon="flow"
        >
          {nodeFunnel.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>This flow has no nodes to walk.</p>
          ) : <Funnel steps={nodeFunnel} testId="ba-nodefunnel" />}
          <div className="disambig" style={{ borderLeftColor: 'var(--warn)', marginTop: 12, marginBottom: 0 }} data-testid="ba-model-note">
            <span className="disambig__ico" style={{ color: 'var(--warn)' }}><Icon name="warning" size={16} /></span>
            <div className="disambig__body">
              <p>
                <strong>The order of these steps is measured, the losses are modelled.</strong> BOTVOX walks this
                flow's real nodes and links, and starts from its real entered count — but it stores no per-node
                counter, so each hop applies a stated factor (quick reply 0.72, condition 0.88, otherwise 0.93).
                Read the shape, not the exact numbers.
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      {tab === 'keywords' ? (
        <div className="grid grid--2">
          <Card title="Keyword hits" sub="Direct-message triggers only" icon="trigger">
            <BarChart horizontal testId="ba-keywords"
              data={[...s.triggers].sort((a, b) => b.hits - a.hits).map((t) => ({
                label: t.keyword, value: t.hits, color: t.enabled ? 'var(--accent)' : 'var(--fg-2)',
              }))} />
          </Card>
          <Card title="Comment rule hits" sub="Keywords typed under a post" icon="comment">
            <BarChart horizontal testId="ba-commenthits"
              data={[...s.commentRules].sort((a, b) => b.triggered - a.triggered).map((r) => ({
                label: r.keyword || 'any', value: r.triggered, color: r.enabled ? '#06b6d4' : 'var(--fg-2)',
              }))} />
          </Card>
        </div>
      ) : null}

      {tab === 'audience' ? (
        <div className="grid grid--2">
          <Card title="Subscribers by label" icon="tag">
            <Donut testId="ba-labels" data={s.botLabels.map((l, i) => ({
              label: l.name,
              value: s.people.filter((p) => p.automation.labelIds.includes(l.id)).length,
              color: ['#7c5cff', '#06b6d4', '#f97316', '#e11d48', '#16a34a'][i % 5] ?? '#64748b',
            }))} />
          </Card>
          <Card title="Reachability" sub="Who a push can actually land on right now" icon="target">
            <Funnel testId="ba-reach" steps={[
              { label: 'Known people', value: s.people.length },
              { label: 'Bot subscribers', value: s.people.filter((p) => p.automation.subscribed).length },
              { label: 'Not opted out', value: s.people.filter((p) => p.automation.subscribed && !p.automation.optedOut).length },
              {
                label: 'Inside the 24h window',
                value: s.people.filter((p) => p.automation.subscribed && !p.automation.optedOut
                  && p.automation.lastBotInteractionAt !== null
                  && Date.now() - Date.parse(p.automation.lastBotInteractionAt) < 24 * 3_600_000).length,
              },
            ]} />
          </Card>
        </div>
      ) : null}

      {tab === 'export' ? (
        <Card title="Export" sub="Real CSV files from the current automation data." icon="download">
          <div className="grid grid--2" style={{ gap: 10 }}>
            <Button icon="download" testId="ba-export-flows" onClick={() => {
              const rows = s.flows.map((f) => [f.name, f.status, String(f.nodes.length), String(f.edges.length), String(f.stats.entered), String(f.stats.completed)])
              downloadCsv('botvox-flows.csv', toCsv(['flow', 'status', 'nodes', 'links', 'entered', 'completed'], rows))
              toast(`Exported ${rows.length} flows.`, 'ok')
            }}>Flows ({num(s.flows.length)} rows)</Button>
            <Button icon="download" testId="ba-export-triggers" onClick={() => {
              const rows = s.triggers.map((t) => [t.keyword, t.matchType, s.flows.find((f) => f.id === t.flowId)?.name ?? '', String(t.hits), String(t.enabled)])
              downloadCsv('botvox-triggers.csv', toCsv(['keyword', 'match_type', 'flow', 'hits', 'enabled'], rows))
              toast(`Exported ${rows.length} triggers.`, 'ok')
            }}>Triggers ({num(s.triggers.length)} rows)</Button>
            <Button icon="download" testId="ba-export-rules" onClick={() => {
              const rows = s.commentRules.map((r) => [r.keyword, r.publicReply, String(r.autoHide), String(r.triggered), String(r.enabled)])
              downloadCsv('botvox-comment-rules.csv', toCsv(['keyword', 'public_reply', 'auto_hide', 'triggered', 'enabled'], rows))
              toast(`Exported ${rows.length} rules.`, 'ok')
            }}>Comment rules ({num(s.commentRules.length)} rows)</Button>
            <Button icon="download" testId="ba-export-growth" onClick={() => {
              const rows = s.growthTools.map((g) => [g.name, g.kind, String(g.clicks), String(g.optIns), String(g.enabled)])
              downloadCsv('botvox-growth-tools.csv', toCsv(['name', 'kind', 'clicks', 'opt_ins', 'enabled'], rows))
              toast(`Exported ${rows.length} growth tools.`, 'ok')
            }}>Growth tools ({num(s.growthTools.length)} rows)</Button>
          </div>
        </Card>
      ) : null}
    </>
  )
}

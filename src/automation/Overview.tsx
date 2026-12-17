import { useMemo } from 'react'
import { BarChart, Donut, Funnel, LineChart } from '../ui/charts'
import { Icon } from '../ui/icons'
import { Button, Card, Chip, Disambig, PageHead, Stat, num, pct, timeAgo } from '../ui/primitives'
import { useApp } from '../state/store'
import { href, navigate } from '../shell/router'

export function BotOverview() {
  const s = useApp()

  const m = useMemo(() => {
    const subs = s.people.filter((p) => p.automation.subscribed)
    const live = s.flows.filter((f) => f.status === 'live')
    const entered = s.flows.reduce((a, f) => a + f.stats.entered, 0)
    const completed = s.flows.reduce((a, f) => a + f.stats.completed, 0)
    const botMessages = s.conversations.reduce((a, c) => a + c.messages.filter((x) => x.author === 'bot').length, 0)
    const humanMessages = s.conversations.reduce((a, c) => a + c.messages.filter((x) => x.author === 'agent').length, 0)
    const triggerHits = s.triggers.reduce((a, t) => a + t.hits, 0)
    const commentHits = s.commentRules.reduce((a, c) => a + c.triggered, 0)
    const optIns = s.growthTools.reduce((a, g) => a + g.optIns, 0)

    const labels: string[] = []
    const newSubs: number[] = []
    for (let i = 13; i >= 0; i--) {
      const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - i)
      const end = new Date(start); end.setDate(end.getDate() + 1)
      labels.push(start.toLocaleDateString('en-PH', { day: 'numeric', month: 'short' }))
      newSubs.push(subs.filter((p) => {
        const t = p.automation.subscribedAt ? Date.parse(p.automation.subscribedAt) : NaN
        return t >= start.getTime() && t < end.getTime()
      }).length)
    }
    return { subs, live, entered, completed, botMessages, humanMessages, triggerHits, commentHits, optIns, labels, newSubs }
  }, [s])

  return (
    <>
      <PageHead
        title="Bot overview"
        sub="What the automation did on its own — subscribers gained, flows run, replies sent without a person."
        actions={
          <>
            <Button icon="flow" testId="bo-flows" onClick={() => navigate('/automation/flows')}>Flow builder</Button>
            <Button variant="primary" icon="megaphone" testId="bo-broadcast" onClick={() => navigate('/automation/broadcast')}>Bot broadcast</Button>
          </>
        }
      />

      <Disambig ws="automation" crossTo={{ label: 'Looking for revenue and orders? Open the Commerce dashboard', href: href('/commerce/dashboard'), to: 'commerce' }}>
        <p><strong>This is the Automation overview.</strong> Every number here is bot work: flow entries, keyword hits, automated sends, subscriber growth.</p>
        <p>It does not measure money. Revenue, orders and human reply speed are on the Commerce dashboard.</p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Stat label="Subscribers" value={num(m.subs.length)} icon="users" foot={`${num(s.people.length - m.subs.length)} humans never enrolled`} />
        <Stat label="Live flows" value={num(m.live.length)} icon="flow" foot={`${num(s.flows.length)} flows total`} />
        <Stat label="Flow entries" value={num(m.entered)} icon="trigger"
          delta={{ dir: 'up', text: pct(m.completed, m.entered || 1) }} foot={`${num(m.completed)} completed`} />
        <Stat label="Bot vs human replies" value={pct(m.botMessages, m.botMessages + m.humanMessages)} icon="automation"
          foot={`${num(m.botMessages)} bot · ${num(m.humanMessages)} human`} />
      </div>

      <div className="grid grid--2" style={{ marginBottom: 14 }}>
        <Card title="New subscribers, last 14 days" sub="From every growth tool and trigger" icon="growth">
          <LineChart labels={m.labels} series={[{ label: 'Subscribers', values: m.newSubs }]} testId="bo-chart-subs" />
        </Card>
        <Card
          title="Flow funnel"
          sub="Entered and completed are measured; the two middle steps are modelled"
          icon="flow"
        >
          <Funnel testId="bo-funnel" steps={[
            { label: 'Entered a flow (measured)', value: m.entered },
            { label: 'Reached the second node (modelled)', value: Math.round(m.entered * 0.78) },
            { label: 'Answered a quick reply (modelled)', value: Math.round(m.entered * 0.52) },
            { label: 'Completed the flow (measured)', value: m.completed },
          ]} />
          <p className="muted" style={{ fontSize: 11.5, marginTop: 10, marginBottom: 0 }}>
            BOTVOX stores an entered and a completed counter per flow, not a per-node counter, so the two
            middle steps are a stated model rather than a measurement. They are labelled so, and the shape
            of the drop is indicative only.
          </p>
        </Card>
      </div>

      <div className="grid grid--2" style={{ marginBottom: 14 }}>
        <Card title="Where subscribers came from" sub="Opt-ins per growth tool" icon="growth">
          <BarChart horizontal testId="bo-chart-growth"
            data={s.growthTools.map((g) => ({ label: g.name, value: g.optIns, color: g.enabled ? 'var(--accent)' : 'var(--fg-2)' }))} />
        </Card>
        <Card title="Automation work split" sub="Where automated replies originate" icon="automation">
          <Donut testId="bo-chart-split" data={[
            { label: 'Keyword triggers', value: m.triggerHits, color: '#7c5cff' },
            { label: 'Comment rules', value: m.commentHits, color: '#06b6d4' },
            { label: 'Growth tool opt-ins', value: m.optIns, color: '#f59e0b' },
          ]} />
        </Card>
      </div>

      <Card title="Live flows" sub="Click one to open it on the canvas" icon="flow" flush
        actions={<Button size="sm" iconRight="arrowRight" testId="bo-open-flows" onClick={() => navigate('/automation/flows')}>Open builder</Button>}>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Flow</th><th>Status</th><th className="num">Nodes</th><th className="num">Entered</th><th className="num">Completed</th><th className="num">Completion</th><th /></tr></thead>
            <tbody>
              {s.flows.map((f) => (
                <tr key={f.id} data-testid={`bo-flow-${f.id}`}>
                  <td><strong>{f.name}</strong></td>
                  <td><Chip tone={f.status === 'live' ? 'ok' : f.status === 'paused' ? 'warn' : undefined} dot>{f.status}</Chip></td>
                  <td className="num">{f.nodes.length}</td>
                  <td className="num">{num(f.stats.entered)}</td>
                  <td className="num">{num(f.stats.completed)}</td>
                  <td className="num">{pct(f.stats.completed, f.stats.entered)}</td>
                  <td>
                    <Button size="sm" variant="ghost" icon="chevronRight" title={`Open ${f.name}`} testId={`bo-open-flow-${f.id}`}
                      onClick={() => navigate('/automation/flows', { flow: f.id })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ height: 14 }} />

      <Card title="Threads the bot is driving right now" sub="A human can take any of these over from the Commerce inbox" icon="swap" flush>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Subscriber</th><th>Flow</th><th className="num">Messages</th><th>Last activity</th><th /></tr></thead>
            <tbody>
              {s.conversations.filter((c) => c.drivenBy === 'bot').slice(0, 6).map((c) => {
                const p = s.people.find((x) => x.id === c.personId)
                const f = s.flows.find((x) => x.id === c.activeFlowId)
                return (
                  <tr key={c.id}>
                    <td>{p?.name ?? '—'}</td>
                    <td>{f?.name ?? 'unknown'}</td>
                    <td className="num">{c.messages.length}</td>
                    <td className="muted nowrap">{timeAgo(c.lastAt)}</td>
                    <td>
                      <a className="chip chip--commerce" href={href('/commerce/conversations', { c: c.id })} data-testid={`bo-thread-${c.id}`}>
                        <Icon name="commerce" size={11} /> Open in Commerce inbox
                      </a>
                    </td>
                  </tr>
                )
              })}
              {s.conversations.every((c) => c.drivenBy !== 'bot')
                ? <tr><td colSpan={5} className="table__empty">No thread is under a bot right now.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}

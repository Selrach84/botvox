import { useMemo, useState } from 'react'
import { ChannelIcon, Icon } from '../ui/icons'
import {
  Avatar, Button, Card, Chip, Disambig, Drawer, Field, Input, PageHead, Select, Switch, Th,
  num, timeAgo, toast, useSort,
} from '../ui/primitives'
import { automation, bridge } from '../state/actions'
import { useApp } from '../state/store'
import { href, navigate, useLocation } from '../shell/router'
import { downloadCsv, toCsv } from '../commerce/Orders'

const insideWindow = (last: string | null): boolean =>
  last !== null && Date.now() - Date.parse(last) < 24 * 3_600_000

export function Subscribers() {
  const s = useApp()
  const loc = useLocation()
  const [q, setQ] = useState('')
  const [label, setLabel] = useState('all')
  const [win, setWin] = useState<'all' | 'in' | 'out'>('all')
  const [newLabel, setNewLabel] = useState('')
  const { sort, onSort } = useSort<'name' | 'since' | 'labels' | 'last'>('since')

  const subs = useMemo(() => s.people.filter((p) => p.automation.subscribed), [s.people])

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    const f = subs.filter((p) => {
      if (label !== 'all' && !p.automation.labelIds.includes(label)) return false
      if (win === 'in' && !insideWindow(p.automation.lastBotInteractionAt)) return false
      if (win === 'out' && insideWindow(p.automation.lastBotInteractionAt)) return false
      if (!term) return true
      return p.name.toLowerCase().includes(term)
    })
    return [...f].sort((a, b) => {
      const k = sort.key
      const va = k === 'labels' ? a.automation.labelIds.length
        : k === 'last' ? Date.parse(a.automation.lastBotInteractionAt ?? '0')
        : k === 'since' ? Date.parse(a.automation.subscribedAt ?? '0') : a.name.toLowerCase()
      const vb = k === 'labels' ? b.automation.labelIds.length
        : k === 'last' ? Date.parse(b.automation.lastBotInteractionAt ?? '0')
        : k === 'since' ? Date.parse(b.automation.subscribedAt ?? '0') : b.name.toLowerCase()
      return va < vb ? -sort.dir : va > vb ? sort.dir : 0
    })
  }, [subs, q, label, win, sort])

  const openId = loc.query.get('person')
  const open = openId ? s.people.find((p) => p.id === openId) ?? null : null

  return (
    <>
      <PageHead
        title="Subscribers"
        sub="Everyone the bot has enrolled, with their labels, custom fields and messaging-window state."
        actions={
          <Button size="sm" icon="download" testId="sub-export" onClick={() => {
            downloadCsv('botvox-subscribers.csv', toCsv(['name', 'subscribed_at', 'labels', 'last_bot_interaction', 'inside_24h_window', 'opted_out'],
              rows.map((p) => [
                p.name, p.automation.subscribedAt ?? '',
                p.automation.labelIds.map((l) => s.botLabels.find((x) => x.id === l)?.name ?? l).join('|'),
                p.automation.lastBotInteractionAt ?? '',
                String(insideWindow(p.automation.lastBotInteractionAt)),
                String(p.automation.optedOut),
              ])))
            toast(`Exported ${rows.length} subscribers.`, 'ok')
          }}>Export CSV</Button>
        }
      />

      <Disambig ws="automation" crossTo={{ label: 'Spend, orders and notes are on the Commerce customer record', href: href('/commerce/customers'), to: 'commerce' }}>
        <p><strong>A Subscriber is the bot's view of a person</strong> — labels, custom fields, opt-in, 24-hour window.</p>
        <p>The same human has a Commerce <strong>Customer</strong> record with spend, orders, tags and team notes. One person, two sets of facts.</p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Card><div className="stat"><div className="stat__label"><Icon name="users" size={13} />Subscribers</div><div className="stat__value">{num(subs.length)}</div><div className="stat__foot">of {num(s.people.length)} known people</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="clock" size={13} />Inside 24h window</div><div className="stat__value">{num(subs.filter((p) => insideWindow(p.automation.lastBotInteractionAt)).length)}</div><div className="stat__foot">reachable without a message tag</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="tag" size={13} />Labels</div><div className="stat__value">{num(s.botLabels.length)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="eyeOff" size={13} />Opted out</div><div className="stat__value">{num(subs.filter((p) => p.automation.optedOut).length)}</div></div></Card>
      </div>

      <div className="toolbar">
        <Input value={q} onChange={setQ} placeholder="Search subscriber…" type="search" testId="sub-search" />
        <Select value={label} onChange={setLabel} testId="sub-label"
          options={[{ value: 'all', label: 'All labels' }, ...s.botLabels.map((l) => ({ value: l.id, label: l.name }))]} />
        <Select value={win} onChange={setWin} testId="sub-window"
          options={[
            { value: 'all' as const, label: 'Any window state' },
            { value: 'in' as const, label: 'Inside 24h window' },
            { value: 'out' as const, label: 'Outside the window' },
          ]} />
        <span className="toolbar__spacer" />
        <span className="muted" style={{ fontSize: 12 }} data-testid="sub-count">{num(rows.length)} shown</span>
      </div>

      <div className="grid grid--2" style={{ marginBottom: 14 }}>
        <Card title="Labels" sub="Bot labels are not Commerce tags — they drive flows and segments" icon="tag">
          <div className="row" style={{ alignItems: 'flex-end', gap: 8, marginBottom: 10 }}>
            <Field label="New label"><Input value={newLabel} onChange={setNewLabel} placeholder="holiday_waitlist" testId="sub-newlabel" onEnter={() => {
              if (!newLabel.trim()) return
              automation.addLabel(newLabel.trim().replace(/\s+/g, '_').toLowerCase(), '#7c5cff'); setNewLabel(''); toast('Label added.', 'ok')
            }} /></Field>
            <Button icon="plus" testId="sub-addlabel" onClick={() => {
              if (!newLabel.trim()) { toast('Give the label a name.', 'bad'); return }
              automation.addLabel(newLabel.trim().replace(/\s+/g, '_').toLowerCase(), '#7c5cff'); setNewLabel(''); toast('Label added.', 'ok')
            }}>Add</Button>
          </div>
          <div className="col" style={{ gap: 6 }}>
            {s.botLabels.map((l) => (
              <div key={l.id} className="row" data-testid={`sub-labelrow-${l.id}`}>
                <span style={{ width: 11, height: 11, borderRadius: 3, background: l.color }} />
                <span className="mono" style={{ flex: 1, fontSize: 12.5 }}>{l.name}</span>
                <Chip>{num(subs.filter((p) => p.automation.labelIds.includes(l.id)).length)}</Chip>
                <Button size="sm" variant="danger" icon="trash" title={`Delete ${l.name}`} testId={`sub-dellabel-${l.id}`}
                  onClick={() => { automation.deleteLabel(l.id); toast('Label removed from every subscriber.', 'ok') }} />
              </div>
            ))}
          </div>
        </Card>

        <Card title="Humans the bot has never met" sub="They talk to your team only — enrol them to make them reachable by a flow" icon="customers" flush>
          <div className="table-wrap" style={{ maxHeight: 260, overflowY: 'auto' }}>
            <table className="table">
              <thead><tr><th>Person</th><th className="num">Orders</th><th /></tr></thead>
              <tbody>
                {s.people.filter((p) => !p.automation.subscribed).slice(0, 12).map((p) => (
                  <tr key={p.id} data-testid={`sub-unenrolled-${p.id}`}>
                    <td><span className="person"><Avatar name={p.name} hue={p.avatarHue} size="sm" /><span className="person__name">{p.name}</span></span></td>
                    <td className="num">{s.orders.filter((o) => o.personId === p.id && o.status !== 'cancelled').length}</td>
                    <td>
                      <Button size="sm" icon="plus" testId={`sub-enrol-${p.id}`}
                        onClick={() => { bridge.enrolSubscriber(p.id); toast(`${p.name} enrolled as a subscriber.`, 'ok') }}>Enrol</Button>
                    </td>
                  </tr>
                ))}
                {s.people.every((p) => p.automation.subscribed)
                  ? <tr><td colSpan={3} className="table__empty">Everyone is already a subscriber.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card flush>
        <div className="table-wrap">
          <table className="table">
            <thead><tr>
              <Th label="Subscriber" k="name" sort={sort} onSort={onSort} />
              <Th label="Channel" />
              <Th label="Labels" k="labels" sort={sort} onSort={onSort} numeric />
              <Th label="Custom fields" />
              <Th label="Subscribed" k="since" sort={sort} onSort={onSort} />
              <Th label="Last bot contact" k="last" sort={sort} onSort={onSort} />
              <Th label="Window" />
              <Th label="" />
            </tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={8} className="table__empty">No subscriber matches.</td></tr> : rows.slice(0, 60).map((p) => {
                const ch = s.channels.find((c) => c.id === p.channelId)
                const inWin = insideWindow(p.automation.lastBotInteractionAt)
                return (
                  <tr key={p.id} data-testid={`sub-row-${p.id}`}>
                    <td>
                      <span className="person">
                        <Avatar name={p.name} hue={p.avatarHue} size="sm" />
                        <span style={{ minWidth: 0 }}>
                          <span className="person__name">{p.name}</span>
                          {p.automation.optedOut ? <span className="person__sub">opted out</span> : null}
                        </span>
                      </span>
                    </td>
                    <td>{ch ? <ChannelIcon kind={ch.kind} size={14} /> : '—'}</td>
                    <td>
                      <span className="row row--wrap" style={{ gap: 4 }}>
                        {p.automation.labelIds.map((l) => {
                          const lb = s.botLabels.find((x) => x.id === l)
                          return lb ? <span key={l} className="chip mono" style={{ color: lb.color, borderColor: lb.color }}>{lb.name}</span> : null
                        })}
                        {p.automation.labelIds.length === 0 ? <span className="muted">—</span> : null}
                      </span>
                    </td>
                    <td className="muted mono" style={{ fontSize: 11.5 }}>
                      {Object.entries(p.automation.customFields).map(([k, v]) => `${k}=${v}`).join(' ') || '—'}
                    </td>
                    <td className="muted nowrap">{p.automation.subscribedAt ? timeAgo(p.automation.subscribedAt) : '—'}</td>
                    <td className="muted nowrap">{p.automation.lastBotInteractionAt ? timeAgo(p.automation.lastBotInteractionAt) : 'never'}</td>
                    <td><Chip tone={inWin ? 'ok' : 'warn'} dot>{inWin ? 'open' : 'closed'}</Chip></td>
                    <td>
                      <Button size="sm" variant="ghost" icon="chevronRight" title={`Open ${p.name}`} testId={`sub-open-${p.id}`}
                        onClick={() => navigate('/automation/subscribers', { person: p.id })} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {open ? <SubscriberDrawer key={open.id} id={open.id} onClose={() => navigate('/automation/subscribers')} /> : null}
    </>
  )
}

function SubscriberDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useApp()
  const p = s.people.find((x) => x.id === id)
  const [fieldKey, setFieldKey] = useState('')
  const [fieldVal, setFieldVal] = useState('')
  if (!p) return null
  const conv = s.conversations.find((c) => c.personId === p.id)
  const inWin = insideWindow(p.automation.lastBotInteractionAt)

  return (
    <Drawer
      title={p.name}
      sub={p.automation.subscribed ? `Subscriber since ${p.automation.subscribedAt ? timeAgo(p.automation.subscribedAt) : 'unknown'}` : 'Not a subscriber'}
      onClose={onClose}
      testId="sub-drawer"
      footer={<Button onClick={onClose} testId="sub-drawer-close">Close</Button>}
    >
      <div className="row"><Avatar name={p.name} hue={p.avatarHue} size="lg" />
        <dl className="kv-grid" style={{ flex: 1 }}>
          <dt>Window</dt><dd>{inWin ? 'open — reachable without a tag' : 'closed — needs a message tag'}</dd>
          <dt>Last bot contact</dt><dd>{p.automation.lastBotInteractionAt ? timeAgo(p.automation.lastBotInteractionAt) : 'never'}</dd>
        </dl>
      </div>

      <Switch
        checked={p.automation.optedOut}
        label="Opted out of bot messages"
        sub="A subscriber who opted out is excluded from every push and sequence."
        testId="sub-optout"
        onChange={(v) => { automation.setSubscriberOptOut(p.id, v); toast(v ? 'Marked as opted out.' : 'Opt-out cleared.', 'ok') }}
      />

      <div>
        <div className="rail__sec-title">Labels</div>
        <div className="row row--wrap" style={{ gap: 5 }}>
          {s.botLabels.map((l) => (
            <Chip key={l.id} pressed={p.automation.labelIds.includes(l.id)} testId={`sub-togglelabel-${l.id}`}
              onClick={() => { automation.togglePersonLabel(p.id, l.id); toast(`Label "${l.name}" toggled.`) }}>{l.name}</Chip>
          ))}
        </div>
      </div>

      <div>
        <div className="rail__sec-title">Custom fields</div>
        <dl className="kv-grid" style={{ marginBottom: 9 }}>
          {Object.entries(p.automation.customFields).map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}><dt className="mono">{k}</dt><dd className="mono">{v}</dd></div>
          ))}
          {Object.keys(p.automation.customFields).length === 0 ? <dt className="muted">none yet</dt> : null}
        </dl>
        <div className="row" style={{ alignItems: 'flex-end', gap: 7 }}>
          <Field label="Key"><Input value={fieldKey} onChange={setFieldKey} placeholder="city" testId="sub-fieldkey" /></Field>
          <Field label="Value"><Input value={fieldVal} onChange={setFieldVal} placeholder="Cebu" testId="sub-fieldval" /></Field>
          <Button size="sm" icon="plus" testId="sub-addfield" onClick={() => {
            if (!fieldKey.trim() || !fieldVal.trim()) { toast('Both a key and a value are needed.', 'bad'); return }
            automation.setCustomField(p.id, fieldKey.trim(), fieldVal.trim())
            setFieldKey(''); setFieldVal(''); toast('Custom field set.', 'ok')
          }}>Set</Button>
        </div>
      </div>

      <div className="facet" data-ws="commerce">
        <div className="facet__head">
          <Icon name="commerce" size={14} /><span className="facet__title">Commerce facet</span>
          <span className="spacer" />
          <a className="chip" href={href('/commerce/customers', { person: p.id })} data-testid="sub-open-customer">Open customer</a>
        </div>
        <p style={{ margin: 0, fontSize: 12.5, color: 'var(--fg-1)' }}>
          {s.orders.filter((o) => o.personId === p.id && o.status !== 'cancelled').length} orders; spend and notes live on the Commerce record. Labels here do not change them.
        </p>
      </div>

      {conv ? (
        <a className="disambig__cross" href={href('/commerce/conversations', { c: conv.id })} data-to="commerce" data-testid="sub-open-thread">
          <Icon name="inbox" size={13} /> Open their live thread in the Commerce inbox <Icon name="arrowRight" size={13} />
        </a>
      ) : null}
    </Drawer>
  )
}

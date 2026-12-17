import { useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, Field, Input, Modal, PageHead, Select, Switch, Th,
  localDateTimeValue, num, pct, toast, useConfirm,
} from '../ui/primitives'
import { automation } from '../state/actions'
import { useApp } from '../state/store'
import { href, navigate, useLocation } from '../shell/router'
import { downloadCsv, toCsv } from '../commerce/Orders'
import { insideWindow, subscriberReach } from './audience'
import type { BotBroadcast } from '../state/types'

const TAGS: Array<{ value: BotBroadcast['messageTag']; label: string }> = [
  { value: 'NONE', label: 'No tag — only valid inside the 24-hour window' },
  { value: 'CONFIRMED_EVENT_UPDATE', label: 'CONFIRMED_EVENT_UPDATE — reminders for a booked event' },
  { value: 'POST_PURCHASE_UPDATE', label: 'POST_PURCHASE_UPDATE — order and delivery news' },
  { value: 'ACCOUNT_UPDATE', label: 'ACCOUNT_UPDATE — account status changes' },
]

export function BotBroadcastScreen() {
  const s = useApp()
  const loc = useLocation()
  const [composing, setComposing] = useState(loc.query.get('new') === '1')
  const confirm = useConfirm()

  const segments = s.segments.filter((x) => x.owner === 'automation')
  const sent = s.botBroadcasts.filter((b) => b.status === 'sent')
  const delivered = sent.reduce((a, b) => a + b.delivered, 0)
  const opened = sent.reduce((a, b) => a + b.opened, 0)
  const clicked = sent.reduce((a, b) => a + b.clicked, 0)

  return (
    <>
      <PageHead
        title="Bot broadcast"
        sub="A one-off push that drops SUBSCRIBERS into a flow. Bound by Messenger's 24-hour window."
        actions={<Button variant="primary" icon="plus" testId="bb-new" onClick={() => setComposing(true)}>New bot broadcast</Button>}
      />

      <Disambig ws="automation" crossTo={{ label: 'Want to write copy to CUSTOMERS instead? Open Marketing broadcast', href: href('/commerce/broadcast'), to: 'commerce' }}>
        <p>
          <strong>This is the Automation broadcast.</strong> The payload is a <strong>flow</strong>, not free text. The audience is
          <strong> bot subscribers</strong>, not CRM customers. Delivery obeys the 24-hour standard-messaging window; outside it you must attach a message tag.
        </p>
        <p>
          The Commerce workspace has its own broadcast: your own copy, to a customer segment, across channels.
          Same word, different machine.
        </p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Card><div className="stat"><div className="stat__label"><Icon name="megaphone" size={13} />Pushes</div><div className="stat__value">{num(s.botBroadcasts.length)}</div><div className="stat__foot">{sent.length} sent</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="send" size={13} />Delivered</div><div className="stat__value">{num(delivered)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="eye" size={13} />Open rate</div><div className="stat__value">{pct(opened, delivered)}</div><div className="stat__foot">bot pushes read higher than email</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="target" size={13} />Click rate</div><div className="stat__value">{pct(clicked, delivered)}</div></div></Card>
      </div>

      <Card title="Pushes" sub="Newest first" icon="megaphone" flush
        actions={<Button size="sm" icon="download" testId="bb-export" onClick={() => {
          downloadCsv('botvox-bot-broadcasts.csv', toCsv(['title', 'flow', 'segment', 'message_tag', 'inside_24h', 'status', 'reach', 'delivered', 'opened', 'clicked'],
            s.botBroadcasts.map((b) => [
              b.title, s.flows.find((f) => f.id === b.flowId)?.name ?? '',
              s.segments.find((x) => x.id === b.segmentId)?.name ?? '',
              b.messageTag, String(b.insideWindow24h), b.status,
              String(b.reach), String(b.delivered), String(b.opened), String(b.clicked),
            ])))
          toast('Exported bot pushes.', 'ok')
        }}>Export CSV</Button>}
      >
        <div className="table-wrap">
          <table className="table">
            <thead><tr>
              <Th label="Push" /><Th label="Flow sent" /><Th label="Subscriber segment" /><Th label="Window / tag" /><Th label="Status" />
              <Th label="Reach" numeric /><Th label="Delivered" numeric /><Th label="Opened" numeric /><Th label="Clicked" numeric /><Th label="" />
            </tr></thead>
            <tbody>
              {s.botBroadcasts.length === 0 ? <tr><td colSpan={10} className="table__empty">No push yet.</td></tr> : s.botBroadcasts.map((b) => {
                const f = s.flows.find((x) => x.id === b.flowId)
                const seg = s.segments.find((x) => x.id === b.segmentId)
                const compliant = b.insideWindow24h || b.messageTag !== 'NONE'
                return (
                  <tr key={b.id} data-testid={`bb-row-${b.id}`}>
                    <td><strong>{b.title}</strong></td>
                    <td>{f ? <a href={href('/automation/flows', { flow: f.id })} data-testid={`bb-flow-${b.id}`}>{f.name}</a> : <span className="muted">missing flow</span>}</td>
                    <td>{seg?.name ?? '—'}{seg ? <div className="muted" style={{ fontSize: 11 }}>{seg.description}</div> : null}</td>
                    <td>
                      {b.insideWindow24h
                        ? <Chip tone="ok" dot>inside 24h</Chip>
                        : <Chip tone={compliant ? 'warn' : 'bad'} dot>{b.messageTag === 'NONE' ? 'blocked: no tag' : b.messageTag}</Chip>}
                    </td>
                    <td><Chip tone={b.status === 'sent' ? 'ok' : b.status === 'scheduled' ? 'info' : undefined}>{b.status}</Chip></td>
                    <td className="num">{num(b.reach)}</td>
                    <td className="num">{num(b.delivered)}</td>
                    <td className="num">{b.delivered ? `${num(b.opened)} (${pct(b.opened, b.delivered)})` : '—'}</td>
                    <td className="num">{b.delivered ? `${num(b.clicked)} (${pct(b.clicked, b.delivered)})` : '—'}</td>
                    <td>
                      <span className="row" style={{ gap: 4 }}>
                        {b.status === 'draft' || b.status === 'scheduled' ? (
                          <Button
                            size="sm" variant="primary" icon="send" testId={`bb-send-${b.id}`}
                            disabled={!compliant}
                            title={compliant ? 'Send this push' : 'Outside the 24-hour window a message tag is required'}
                            onClick={() => confirm.ask(
                              'Send this bot push?',
                              `"${b.title}" drops ${num(b.reach)} subscribers into the flow "${f?.name ?? 'unknown'}". Nothing leaves this browser.`,
                              'Send push',
                              () => { automation.sendBotBroadcast(b.id); toast(`"${b.title}" sent.`, 'ok') },
                            )}
                          >Send</Button>
                        ) : null}
                        <Button size="sm" variant="danger" icon="trash" title="Delete push" testId={`bb-delete-${b.id}`}
                          onClick={() => confirm.ask('Delete push?', `"${b.title}" will be removed.`, 'Delete', () => {
                            automation.deleteBotBroadcast(b.id); toast('Push deleted.', 'ok')
                          })} />
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div style={{ height: 14 }} />
      <Card title="Subscriber segments" sub="Audiences built from BOT facts — labels, window state, quiz completion" icon="users" flush>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Segment</th><th>Rule</th><th className="num">Subscribers</th><th /></tr></thead>
            <tbody>
              {segments.map((seg) => (
                <tr key={seg.id}>
                  <td><strong>{seg.name}</strong></td>
                  <td className="muted">{seg.description}</td>
                  <td className="num">{num(seg.count)}</td>
                  <td><Chip tone="automation">Automation</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="muted" style={{ fontSize: 11.5, marginTop: 10 }}>
        Customer segments built on spend and orders live in{' '}
        <a href={href('/commerce/broadcast')} data-testid="bb-goto-commerce">Commerce → Marketing broadcast</a>.
      </p>

      {composing ? <ComposeModal onClose={() => { setComposing(false); navigate('/automation/broadcast') }} /> : null}
      {confirm.node}
    </>
  )
}

function ComposeModal({ onClose }: { onClose: () => void }) {
  const s = useApp()
  const segments = s.segments.filter((x) => x.owner === 'automation')
  const [title, setTitle] = useState('')
  const [flowId, setFlowId] = useState(s.flows.find((f) => f.status === 'live')?.id ?? s.flows[0]?.id ?? '')
  const [segmentId, setSegmentId] = useState(segments[0]?.id ?? '')
  const [messageTag, setMessageTag] = useState<BotBroadcast['messageTag']>('NONE')
  const [inside, setInside] = useState(true)
  const [schedule, setSchedule] = useState(false)
  const [when, setWhen] = useState(localDateTimeValue(new Date(Date.now() + 864e5)))
  const [err, setErr] = useState('')

  const seg = segments.find((x) => x.id === segmentId)
  const flow = s.flows.find((f) => f.id === flowId)
  const compliant = inside || messageTag !== 'NONE'
  const labelIdByName = new Map(s.botLabels.map((l) => [l.name, l.id]))
  // Reach is computed from the real subscriber list, excluding opted-out, and narrowed
  // further when the push is restricted to the 24-hour window.
  const baseReach = subscriberReach(seg, s.people, labelIdByName)
  const reach = inside
    ? Math.min(baseReach, s.people.filter((p) => p.automation.subscribed && !p.automation.optedOut && insideWindow(p.automation.lastBotInteractionAt)).length)
    : baseReach

  const create = (send: boolean) => {
    if (title.trim().length < 3) { setErr('Give the push a title.'); return }
    if (!flowId) { setErr('Pick the flow to send.'); return }
    if (!segmentId) { setErr('Pick a subscriber segment.'); return }
    if (!compliant) { setErr('Outside the 24-hour window Messenger requires a message tag. Pick one, or restrict to the window.'); return }
    if (send && flow && flow.status !== 'live') { setErr(`"${flow.name}" is ${flow.status}. Only a live flow can be pushed.`); return }
    const id = automation.createBotBroadcast({
      title: title.trim(), flowId, segmentId, messageTag, insideWindow24h: inside,
      status: send ? 'sending' : schedule ? 'scheduled' : 'draft',
      reach,
      scheduledFor: schedule ? new Date(when).toISOString() : null,
    })
    // Same end state as the row Send button; a modal send used to record "sent" with zero delivered.
    if (send) automation.sendBotBroadcast(id)
    toast(send ? `Pushed to ${num(reach)} subscribers.` : schedule ? 'Push scheduled.' : 'Draft saved.', 'ok')
    onClose()
  }

  return (
    <Modal
      title="New bot broadcast"
      sub="Automation broadcast — a flow, to subscribers, under Messenger's rules."
      onClose={onClose}
      wide
      testId="bb-modal"
      footer={<>
        <Button onClick={onClose} testId="bb-modal-cancel">Cancel</Button>
        <Button icon="doc" onClick={() => create(false)} testId="bb-modal-draft">Save draft</Button>
        <Button variant="primary" icon="send" onClick={() => create(true)} testId="bb-modal-send" disabled={!compliant}>Send now</Button>
      </>}
    >
      <div className="disambig" style={{ marginBottom: 0 }}>
        <span className="disambig__ico"><Icon name="automation" size={16} /></span>
        <div className="disambig__body">
          <p>You are composing an <strong>Automation</strong> push: a flow to subscribers. To write your own copy to customers, close this and use Marketing broadcast.</p>
        </div>
      </div>
      <Field label="Push title"><Input value={title} onChange={setTitle} placeholder="Drop reminder → size finder flow" testId="bb-title" /></Field>
      <Field label="Flow to send" hint={flow ? `${flow.nodes.length} nodes · status ${flow.status}` : undefined}>
        <Select value={flowId} onChange={setFlowId} testId="bb-flow"
          options={s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))} />
      </Field>
      <Field label="Subscriber segment" hint={seg ? `${seg.description} — ${num(reach)} reachable now (opted-out excluded)` : undefined}>
        <Select value={segmentId} onChange={setSegmentId} testId="bb-segment"
          options={segments.map((x) => ({ value: x.id, label: `${x.name} (${x.count})` }))} />
      </Field>
      <Switch
        checked={inside}
        label="Restrict to subscribers inside the 24-hour window"
        sub="Messenger only allows a promotional message within 24h of the person's last interaction."
        testId="bb-window"
        onChange={setInside}
      />
      <Field label="Message tag" hint={inside ? 'Not needed inside the window.' : 'Required outside the window.'}>
        <Select value={messageTag} onChange={setMessageTag} testId="bb-tag" disabled={inside}
          options={TAGS} />
      </Field>
      <Field label="Schedule">
        <div className="row">
          <Chip pressed={!schedule} testId="bb-send-now" onClick={() => setSchedule(false)}>Send immediately</Chip>
          <Chip pressed={schedule} testId="bb-send-later" onClick={() => setSchedule(true)}>Schedule</Chip>
        </div>
      </Field>
      {schedule ? <Field label="Send at"><Input value={when} onChange={setWhen} type="datetime-local" testId="bb-when" /></Field> : null}
      {!compliant ? (
        <p className="field__err" data-testid="bb-compliance">
          Outside the 24-hour window a message tag is required. Pick a tag or switch the window restriction back on.
        </p>
      ) : null}
      {err ? <p className="field__err" data-testid="bb-error">{err}</p> : null}
      <dl className="kv-grid">
        <dt>Reach right now</dt>
        <dd data-testid="bb-reach">{num(reach)} subscribers{seg && reach !== seg.count ? <span className="muted"> (segment lists {num(seg.count)}; opted-out and out-of-window people are excluded)</span> : null}</dd>
        <dt>Payload</dt><dd>{flow?.name ?? 'no flow'}</dd>
        <dt>Compliance</dt><dd>{inside ? 'inside 24h window' : `tag ${messageTag}`}</dd>
      </dl>
    </Modal>
  )
}

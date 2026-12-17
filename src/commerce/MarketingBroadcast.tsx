import { useState } from 'react'
import { ChannelIcon, Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, Field, Input, Modal, PageHead, Select, Textarea, Th,
  dateStr, localDateTimeValue, num, pct, toast, useConfirm,
} from '../ui/primitives'
import { commerce } from '../state/actions'
import { blockedReason, can } from '../state/permissions'
import { useApp } from '../state/store'
import { href, navigate, useLocation } from '../shell/router'
import { downloadCsv, toCsv } from './Orders'
import type { ChannelKind } from '../state/types'

const ALL_KINDS: ChannelKind[] = ['messenger', 'instagram', 'whatsapp', 'tiktok', 'zalo']

export function MarketingBroadcastScreen() {
  const s = useApp()
  const loc = useLocation()
  const [composing, setComposing] = useState(loc.query.get('new') === '1')
  const confirm = useConfirm()

  const maySend = can(s, 'broadcast')
  const segments = s.segments.filter((x) => x.owner === 'commerce')
  const sent = s.marketingBroadcasts.filter((b) => b.status === 'sent')
  const totalDelivered = sent.reduce((a, b) => a + b.delivered, 0)
  const totalOpened = sent.reduce((a, b) => a + b.opened, 0)
  const totalClicked = sent.reduce((a, b) => a + b.clicked, 0)

  return (
    <>
      <PageHead
        title="Marketing broadcast"
        sub="A message YOU write, sent to a CUSTOMER segment, on the channels you tick."
        actions={
          <Button
            variant="primary" icon="plus" testId="mb-new"
            disabled={!maySend}
            title={maySend ? 'Compose a marketing broadcast' : blockedReason(s, 'broadcast')}
            onClick={() => setComposing(true)}
          >
            New broadcast
          </Button>
        }
      />

      <Disambig ws="commerce" crossTo={{ label: 'Want the bot to push a FLOW instead? Open Bot broadcast', href: href('/automation/broadcast'), to: 'automation' }}>
        <p><strong>This is the Commerce broadcast.</strong> You write the copy. It goes to a customer segment across the channels you pick. Audience comes from CRM facts: spend, orders, recency.</p>
        <p>
          The Automation workspace has its own broadcast. That one sends a <strong>flow</strong> to <strong>bot subscribers</strong>
          {' '}and obeys Messenger's 24-hour window and message tags. Different audience, different payload, different rules.
        </p>
        <p data-testid="mb-schedule-note">
          <strong>Scheduling records a time; it does not fire on its own.</strong> BOTVOX has no server or timer, so a
          scheduled campaign is marked <em>due</em> once its moment passes and still needs Send pressing. Said here
          rather than discovered on a Monday.
        </p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Card><div className="stat"><div className="stat__label"><Icon name="megaphone" size={13} />Campaigns</div><div className="stat__value">{num(s.marketingBroadcasts.length)}</div><div className="stat__foot">{sent.length} sent</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="send" size={13} />Delivered</div><div className="stat__value">{num(totalDelivered)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="eye" size={13} />Open rate</div><div className="stat__value">{pct(totalOpened, totalDelivered)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="target" size={13} />Click rate</div><div className="stat__value">{pct(totalClicked, totalDelivered)}</div></div></Card>
      </div>

      <Card title="Campaigns" sub="Newest first" icon="megaphone" flush
        actions={<Button size="sm" icon="download" testId="mb-export" onClick={() => {
          downloadCsv('botvox-marketing-broadcasts.csv', toCsv(['title', 'segment', 'channels', 'status', 'audience', 'delivered', 'opened', 'clicked'],
            s.marketingBroadcasts.map((b) => [
              b.title, s.segments.find((x) => x.id === b.segmentId)?.name ?? '', b.channelKinds.join('|'),
              b.status, String(b.audience), String(b.delivered), String(b.opened), String(b.clicked),
            ])))
          toast('Exported campaigns.', 'ok')
        }}>Export CSV</Button>}
      >
        <div className="table-wrap">
          <table className="table">
            <thead><tr>
              <Th label="Campaign" /><Th label="Audience segment" /><Th label="Channels" /><Th label="Status" />
              <Th label="Reach" numeric /><Th label="Delivered" numeric /><Th label="Opened" numeric /><Th label="Clicked" numeric />
              <Th label="" />
            </tr></thead>
            <tbody>
              {s.marketingBroadcasts.length === 0 ? (
                <tr><td colSpan={9} className="table__empty">No campaign yet.</td></tr>
              ) : s.marketingBroadcasts.map((b) => {
                const seg = s.segments.find((x) => x.id === b.segmentId)
                return (
                  <tr key={b.id} data-testid={`mb-row-${b.id}`}>
                    <td>
                      <strong>{b.title}</strong>
                      <div className="muted" style={{ fontSize: 11.5, maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.body}</div>
                    </td>
                    <td>{seg?.name ?? '—'}{seg ? <div className="muted" style={{ fontSize: 11 }}>{seg.description}</div> : null}</td>
                    <td><span className="row" style={{ gap: 3 }}>{b.channelKinds.map((k) => <ChannelIcon key={k} kind={k} size={14} />)}</span></td>
                    <td>
                      <Chip tone={b.status === 'sent' ? 'ok' : b.status === 'sending' ? 'warn' : b.status === 'scheduled' ? 'info' : undefined}>{b.status}</Chip>
                      {b.status === 'scheduled' && b.scheduledFor ? (
                        Date.parse(b.scheduledFor) <= Date.now()
                          ? <Chip tone="warn" dot testId={`mb-due-${b.id}`}>due now</Chip>
                          : <div className="muted" style={{ fontSize: 11 }}>{dateStr(b.scheduledFor)}</div>
                      ) : null}
                    </td>
                    <td className="num">{num(b.audience)}</td>
                    <td className="num">{num(b.delivered)}</td>
                    <td className="num">{b.delivered ? `${num(b.opened)} (${pct(b.opened, b.delivered)})` : '—'}</td>
                    <td className="num">{b.delivered ? `${num(b.clicked)} (${pct(b.clicked, b.delivered)})` : '—'}</td>
                    <td>
                      <span className="row" style={{ gap: 4 }}>
                        {b.status === 'draft' || b.status === 'scheduled' ? (
                          <Button size="sm" variant="primary" icon="send" testId={`mb-send-${b.id}`}
                            onClick={() => confirm.ask('Send this broadcast?', `"${b.title}" goes to ${num(b.audience)} customers. This demo fills delivery numbers locally and makes no network call.`, 'Send now', () => {
                              commerce.sendMarketingBroadcast(b.id); toast(`"${b.title}" sent.`, 'ok')
                            })}>Send</Button>
                        ) : null}
                        {b.status === 'sending' ? (
                          <Button size="sm" icon="pause" testId={`mb-pause-${b.id}`}
                            onClick={() => { commerce.setMarketingStatus(b.id, 'paused'); toast('Paused.') }}>Pause</Button>
                        ) : null}
                        {b.status === 'paused' ? (
                          <Button size="sm" icon="play" testId={`mb-resume-${b.id}`}
                            onClick={() => { commerce.setMarketingStatus(b.id, 'sending'); toast('Resumed.') }}>Resume</Button>
                        ) : null}
                        <Button size="sm" variant="danger" icon="trash" title="Delete campaign" testId={`mb-delete-${b.id}`}
                          onClick={() => confirm.ask('Delete campaign?', `"${b.title}" will be removed.`, 'Delete', () => {
                            commerce.deleteMarketingBroadcast(b.id); toast('Campaign deleted.', 'ok')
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
      <Card title="Customer segments" sub="Audiences built from CRM facts — these are NOT bot segments" icon="customers" flush>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Segment</th><th>Rule</th><th className="num">People</th><th /></tr></thead>
            <tbody>
              {segments.map((seg) => (
                <tr key={seg.id}>
                  <td><strong>{seg.name}</strong></td>
                  <td className="muted">{seg.description}</td>
                  <td className="num">{num(seg.count)}</td>
                  <td><Chip tone="commerce">Commerce</Chip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="muted" style={{ fontSize: 11.5, marginTop: 10 }}>
        Bot segments (labels, 24-hour window, quiz completion) live in{' '}
        <a href={href('/automation/broadcast')} data-testid="mb-goto-bot">Automation → Bot broadcast</a>.
      </p>

      {composing ? <ComposeModal onClose={() => { setComposing(false); navigate('/commerce/broadcast') }} /> : null}
      {confirm.node}
    </>
  )
}

function ComposeModal({ onClose }: { onClose: () => void }) {
  const s = useApp()
  const segments = s.segments.filter((x) => x.owner === 'commerce')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [segmentId, setSegmentId] = useState(segments[0]?.id ?? '')
  const [kinds, setKinds] = useState<ChannelKind[]>(['messenger'])
  const [schedule, setSchedule] = useState(false)
  const [when, setWhen] = useState(localDateTimeValue(new Date(Date.now() + 864e5)))
  const [err, setErr] = useState('')

  const seg = segments.find((x) => x.id === segmentId)
  const audience = seg?.count ?? 0

  const create = (send: boolean) => {
    if (title.trim().length < 3) { setErr('Give the campaign a title.'); return }
    if (body.trim().length < 5) { setErr('Write the message body.'); return }
    if (kinds.length === 0) { setErr('Tick at least one channel.'); return }
    if (!segmentId) { setErr('Pick an audience segment.'); return }
    const id = commerce.createMarketingBroadcast({
      title: title.trim(),
      body: body.trim(),
      segmentId,
      channelKinds: kinds,
      status: send ? 'sending' : schedule ? 'scheduled' : 'draft',
      audience,
      scheduledFor: schedule ? new Date(when).toISOString() : null,
    })
    // Composing and pressing Send must reach the same end state as the row Send button,
    // otherwise the campaign sits at "sending" with zero delivered for ever.
    if (send) commerce.sendMarketingBroadcast(id)
    toast(send ? `Sent to ${num(audience)} customers.` : schedule ? 'Broadcast scheduled.' : 'Draft saved.', 'ok')
    onClose()
  }

  return (
    <Modal
      title="New marketing broadcast"
      sub="Commerce broadcast — your copy, to customers, across channels."
      onClose={onClose}
      wide
      testId="mb-modal"
      footer={<>
        <Button onClick={onClose} testId="mb-modal-cancel">Cancel</Button>
        <Button icon="doc" onClick={() => create(false)} testId="mb-modal-draft">Save draft</Button>
        <Button variant="primary" icon="send" onClick={() => create(true)} testId="mb-modal-send">Send now</Button>
      </>}
    >
      <div className="disambig" style={{ marginBottom: 0 }}>
        <span className="disambig__ico"><Icon name="commerce" size={16} /></span>
        <div className="disambig__body">
          <p>You are composing a <strong>Commerce</strong> broadcast: free text to customers. If you meant to trigger a bot flow for subscribers, close this and use Bot broadcast.</p>
        </div>
      </div>
      <Field label="Campaign title"><Input value={title} onChange={setTitle} placeholder="December drop — 40 pieces live 8PM" testId="mb-title" /></Field>
      <Field label="Message" hint={`${body.length} characters`}>
        <Textarea value={body} onChange={setBody} rows={4} placeholder="Doors open 8PM. Reply DROP for the early link." testId="mb-body" />
      </Field>
      <Field label="Audience segment" hint={seg ? `${seg.description} — ${num(audience)} people` : undefined}>
        <Select value={segmentId} onChange={setSegmentId} testId="mb-segment"
          options={segments.map((x) => ({ value: x.id, label: `${x.name} (${x.count})` }))} />
      </Field>
      <Field label="Channels" hint="A customer on more than one channel is messaged once per channel.">
        <div className="row row--wrap" style={{ gap: 6 }}>
          {ALL_KINDS.map((k) => (
            <Chip key={k} pressed={kinds.includes(k)} testId={`mb-kind-${k}`}
              onClick={() => setKinds((xs) => xs.includes(k) ? xs.filter((x) => x !== k) : [...xs, k])}>
              <ChannelIcon kind={k} size={12} />{k}
            </Chip>
          ))}
        </div>
      </Field>
      <Field label="Schedule">
        <div className="row">
          <Chip pressed={!schedule} testId="mb-send-now" onClick={() => setSchedule(false)}>Send immediately</Chip>
          <Chip pressed={schedule} testId="mb-send-later" onClick={() => setSchedule(true)}>Schedule</Chip>
        </div>
      </Field>
      {schedule ? <Field label="Send at"><Input value={when} onChange={setWhen} type="datetime-local" testId="mb-when" /></Field> : null}
      {err ? <p className="field__err" data-testid="mb-error">{err}</p> : null}
      <dl className="kv-grid">
        <dt>Estimated reach</dt><dd data-testid="mb-reach">{num(audience)} customers</dd>
        <dt>Channels</dt><dd>{kinds.length ? kinds.join(', ') : 'none picked'}</dd>
      </dl>
    </Modal>
  )
}

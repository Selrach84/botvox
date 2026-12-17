import { useMemo, useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Avatar, Button, Card, Chip, Disambig, Field, Input, Modal, PageHead, Select, Th, dateStr, num, timeAgo, toast, useSort,
} from '../ui/primitives'
import { commerce } from '../state/actions'
import { useApp } from '../state/store'
import { href } from '../shell/router'
import { downloadCsv, toCsv } from './Orders'

const fmtDuration = (sec: number): string =>
  sec <= 0 ? '—' : `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, '0')}s`

export function CallCenter() {
  const s = useApp()
  const [outcome, setOutcome] = useState<'all' | 'answered' | 'missed' | 'voicemail'>('all')
  const [dir, setDir] = useState<'all' | 'inbound' | 'outbound'>('all')
  const [dialing, setDialing] = useState(false)
  const { sort, onSort } = useSort<'at' | 'duration'>('at')

  const rows = useMemo(() => {
    const f = s.calls.filter((c) => (outcome === 'all' || c.outcome === outcome) && (dir === 'all' || c.direction === dir))
    return [...f].sort((a, b) => {
      const va = sort.key === 'duration' ? a.durationSec : Date.parse(a.at)
      const vb = sort.key === 'duration' ? b.durationSec : Date.parse(b.at)
      return va < vb ? -sort.dir : va > vb ? sort.dir : 0
    })
  }, [s.calls, outcome, dir, sort])

  const answered = s.calls.filter((c) => c.outcome === 'answered')
  const avg = answered.length === 0 ? 0 : Math.round(answered.reduce((a, c) => a + c.durationSec, 0) / answered.length)

  return (
    <>
      <PageHead
        title="Call center"
        sub="Voice contact logged against the same customer records as the inbox."
        actions={
          <>
            <Button size="sm" icon="download" testId="calls-export" onClick={() => {
              downloadCsv('botvox-calls.csv', toCsv(['customer', 'direction', 'outcome', 'duration_sec', 'agent', 'at'],
                rows.map((c) => [
                  s.people.find((p) => p.id === c.personId)?.name ?? '',
                  c.direction, c.outcome, String(c.durationSec),
                  s.agents.find((a) => a.id === c.agentId)?.name ?? '', c.at,
                ])))
              toast(`Exported ${rows.length} calls.`, 'ok')
            }}>Export CSV</Button>
            <Button variant="primary" icon="phone" testId="calls-new" onClick={() => setDialing(true)}>Place a call</Button>
          </>
        }
      />

      <Disambig ws="commerce">
        <p><strong>Calls are human work.</strong> A bot never dials. Every row here was made or taken by a teammate.</p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Card><div className="stat"><div className="stat__label"><Icon name="phone" size={13} />Total calls</div><div className="stat__value">{num(s.calls.length)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="check" size={13} />Answered</div><div className="stat__value">{num(answered.length)}</div><div className="stat__foot">{s.calls.length ? Math.round((answered.length / s.calls.length) * 100) : 0}% pick-up</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="clock" size={13} />Average length</div><div className="stat__value">{fmtDuration(avg)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="warning" size={13} />Missed</div><div className="stat__value">{num(s.calls.filter((c) => c.outcome === 'missed').length)}</div></div></Card>
      </div>

      <div className="toolbar">
        <Select value={dir} onChange={setDir} testId="calls-direction"
          options={[{ value: 'all' as const, label: 'All directions' }, { value: 'inbound' as const, label: 'Inbound' }, { value: 'outbound' as const, label: 'Outbound' }]} />
        <Select value={outcome} onChange={setOutcome} testId="calls-outcome"
          options={[
            { value: 'all' as const, label: 'All outcomes' }, { value: 'answered' as const, label: 'Answered' },
            { value: 'missed' as const, label: 'Missed' }, { value: 'voicemail' as const, label: 'Voicemail' },
          ]} />
        <span className="toolbar__spacer" />
        <span className="muted" style={{ fontSize: 12 }} data-testid="calls-count">{num(rows.length)} shown</span>
      </div>

      <Card flush>
        <div className="table-wrap">
          <table className="table">
            <thead><tr>
              <Th label="Customer" /><Th label="Direction" /><Th label="Outcome" />
              <Th label="Duration" k="duration" sort={sort} onSort={onSort} numeric />
              <Th label="Agent" />
              <Th label="When" k="at" sort={sort} onSort={onSort} />
              <Th label="" />
            </tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={7} className="table__empty">No call matches.</td></tr> : rows.map((c) => {
                const p = s.people.find((x) => x.id === c.personId)
                const ag = s.agents.find((x) => x.id === c.agentId)
                const conv = s.conversations.find((x) => x.personId === c.personId)
                return (
                  <tr key={c.id} data-testid={`call-row-${c.id}`}>
                    <td>{p ? <span className="person"><Avatar name={p.name} hue={p.avatarHue} size="sm" /><span className="person__name">{p.name}</span></span> : '—'}</td>
                    <td><Chip tone={c.direction === 'inbound' ? 'info' : undefined}>{c.direction}</Chip></td>
                    <td><Chip tone={c.outcome === 'answered' ? 'ok' : c.outcome === 'missed' ? 'bad' : 'warn'}>{c.outcome}</Chip></td>
                    <td className="num">{fmtDuration(c.durationSec)}</td>
                    <td>{ag?.name ?? '—'}</td>
                    <td className="muted nowrap" title={dateStr(c.at)}>{timeAgo(c.at)}</td>
                    <td>
                      {conv ? (
                        <a className="chip" href={href('/commerce/conversations', { c: conv.id })} data-testid={`call-thread-${c.id}`}>Thread</a>
                      ) : null}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {dialing ? <DialModal onClose={() => setDialing(false)} /> : null}
    </>
  )
}

function DialModal({ onClose }: { onClose: () => void }) {
  const s = useApp()
  const [personId, setPersonId] = useState(s.people[0]?.id ?? '')
  const [direction, setDirection] = useState<'inbound' | 'outbound'>('outbound')
  const [outcome, setOutcome] = useState<'answered' | 'missed' | 'voicemail'>('answered')
  const [minutes, setMinutes] = useState('3')
  const me = s.agents.find((a) => a.role === 'owner') ?? s.agents[0]
  const person = s.people.find((p) => p.id === personId)

  return (
    <Modal
      title="Place a call"
      sub="Logged locally against the customer record. No telephony provider is contacted."
      onClose={onClose}
      testId="dial-modal"
      footer={
        <>
          <Button onClick={onClose} testId="dial-cancel">Cancel</Button>
          <Button variant="primary" icon="phone" testId="dial-start" onClick={() => {
            if (!person || !me) return
            const secs = Math.round((Number(minutes) || 0) * 60)
            commerce.logCall(person.id, direction, me.id, outcome, secs)
            toast(
              outcome === 'answered'
                ? `${fmtDuration(secs)} call with ${person.name} logged.`
                : `Call with ${person.name} logged as ${outcome}.`,
              'ok',
            )
            onClose()
          }}>Log call</Button>
        </>
      }
    >
      <Select value={personId} onChange={setPersonId} testId="dial-person"
        options={s.people.map((p) => ({ value: p.id, label: `${p.name} · ${p.phone}` }))} />
      <Select value={direction} onChange={setDirection} testId="dial-direction"
        options={[{ value: 'outbound' as const, label: 'Outbound' }, { value: 'inbound' as const, label: 'Inbound' }]} />
      <Field label="Outcome" hint="A missed or voicemail call records no duration and no agent.">
        <Select value={outcome} onChange={setOutcome} testId="dial-outcome"
          options={[
            { value: 'answered' as const, label: 'Answered' },
            { value: 'missed' as const, label: 'Missed' },
            { value: 'voicemail' as const, label: 'Voicemail' },
          ]} />
      </Field>
      {outcome === 'answered' ? (
        <Field label="Length, in minutes" hint="Feeds the average-length and pick-up figures above.">
          <Input value={minutes} onChange={setMinutes} type="number" min={0} testId="dial-minutes" />
        </Field>
      ) : null}
      {person ? <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>Dialing {person.phone}</p> : null}
    </Modal>
  )
}

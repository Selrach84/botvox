import { useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, EmptyState, Field, Input, Modal, PageHead, Select, Switch, num, toast, useConfirm,
} from '../ui/primitives'
import { automation } from '../state/actions'
import { useApp } from '../state/store'
import { href } from '../shell/router'

export function Sequences() {
  const s = useApp()
  const [creating, setCreating] = useState(false)
  const [adding, setAdding] = useState<string | null>(null)
  const confirm = useConfirm()

  return (
    <>
      <PageHead
        title="Sequences"
        sub="A timed drip: enrol once, then the bot runs flow, wait, flow on a clock."
        actions={<Button variant="primary" icon="plus" testId="sq-new" onClick={() => setCreating(true)}>New sequence</Button>}
      />

      <Disambig ws="automation" crossTo={{ label: 'A one-off push is Bot broadcast, not a sequence', href: href('/automation/broadcast'), to: 'automation' }}>
        <p><strong>A sequence runs over time.</strong> Someone is enrolled, then receives each step after its delay.</p>
        <p>A broadcast fires once to everyone in a segment. If you want "send this now", use Bot broadcast instead.</p>
      </Disambig>

      <div className="grid grid--2">
        {s.sequences.length === 0 ? (
          <EmptyState
            icon="sequence"
            title="No sequence yet"
            body="A sequence enrols a subscriber once, then runs flow, wait, flow on a clock. For a one-off push to a whole segment, use Bot broadcast instead."
            action={<Button variant="primary" icon="plus" testId="sq-empty-new" onClick={() => setCreating(true)}>New sequence</Button>}
          />
        ) : s.sequences.map((sq) => {
          const totalHours = sq.steps.reduce((a, st) => a + st.delayHours, 0)
          return (
            <Card key={sq.id} title={sq.name} icon="sequence"
              sub={`${sq.steps.length} steps · ${totalHours}h end to end · ${num(sq.enrolled)} enrolled`}
              actions={
                <span className="row" style={{ gap: 6 }}>
                  <Switch checked={sq.enabled} testId={`sq-toggle-${sq.id}`}
                    onChange={(v) => { automation.updateSequence(sq.id, { enabled: v }); toast(`"${sq.name}" ${v ? 'enabled' : 'paused'}.`) }} />
                  <Button size="sm" variant="danger" icon="trash" title="Delete sequence" testId={`sq-delete-${sq.id}`}
                    onClick={() => confirm.ask('Delete sequence?', `"${sq.name}" and its ${sq.steps.length} steps will be removed.`, 'Delete', () => {
                      automation.deleteSequence(sq.id); toast('Sequence deleted.', 'ok')
                    })} />
                </span>
              }
            >
              <ol className="col" style={{ gap: 8 }}>
                {sq.steps.map((st, i) => {
                  const f = s.flows.find((x) => x.id === st.flowId)
                  return (
                    <li key={st.id} className="row" data-testid={`sq-step-${st.id}`}>
                      <Chip tone="accent">{i + 1}</Chip>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ fontSize: 13 }}>{f?.name ?? 'missing flow'}</strong>
                        <span className="muted" style={{ display: 'block', fontSize: 11.5 }}>
                          {st.delayHours === 0 ? 'immediately on enrolment' : `${st.delayHours}h after the previous step`}
                          {f && f.status !== 'live' ? ` · flow is ${f.status}` : ''}
                        </span>
                      </span>
                      {f ? <a className="chip" href={href('/automation/flows', { flow: f.id })} data-testid={`sq-openflow-${st.id}`}>Open flow</a> : null}
                      <Button size="sm" variant="ghost" icon="x" title="Remove step" testId={`sq-remove-${st.id}`}
                        onClick={() => { automation.removeSequenceStep(sq.id, st.id); toast('Step removed.') }} />
                    </li>
                  )
                })}
                {sq.steps.length === 0 ? <li className="muted" style={{ fontSize: 12.5 }}>No steps yet — add the first one.</li> : null}
              </ol>
              <Button size="sm" block icon="plus" testId={`sq-addstep-${sq.id}`} onClick={() => setAdding(sq.id)}>Add a step</Button>
            </Card>
          )
        })}
      </div>

      {creating ? <NewSequenceModal onClose={() => setCreating(false)} /> : null}
      {adding ? <AddStepModal sequenceId={adding} onClose={() => setAdding(null)} /> : null}
      {confirm.node}
    </>
  )
}

function NewSequenceModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  return (
    <Modal title="New sequence" sub="Starts empty and paused; add steps, then switch it on." onClose={onClose} testId="sq-modal"
      footer={<>
        <Button onClick={onClose} testId="sq-modal-cancel">Cancel</Button>
        <Button variant="primary" icon="check" testId="sq-modal-create" onClick={() => {
          if (name.trim().length < 2) { setErr('Give the sequence a name.'); return }
          automation.createSequence(name.trim()); toast(`"${name.trim()}" created.`, 'ok'); onClose()
        }}>Create</Button>
      </>}
    >
      <Field label="Sequence name"><Input value={name} onChange={setName} placeholder="New subscriber onboarding" testId="sq-name" /></Field>
      {err ? <p className="field__err" data-testid="sq-error">{err}</p> : null}
    </Modal>
  )
}

function AddStepModal({ sequenceId, onClose }: { sequenceId: string; onClose: () => void }) {
  const s = useApp()
  const [flowId, setFlowId] = useState(s.flows[0]?.id ?? '')
  const [delay, setDelay] = useState('24')
  const [err, setErr] = useState('')
  const sq = s.sequences.find((x) => x.id === sequenceId)

  return (
    <Modal title="Add a step" sub={sq ? `To "${sq.name}"` : undefined} onClose={onClose} testId="sq-step-modal"
      footer={<>
        <Button onClick={onClose} testId="sq-step-cancel">Cancel</Button>
        <Button variant="primary" icon="check" testId="sq-step-add" onClick={() => {
          const h = Number(delay)
          if (!flowId) { setErr('Pick a flow.'); return }
          if (!Number.isFinite(h) || h < 0) { setErr('Delay must be zero or more hours.'); return }
          automation.addSequenceStep(sequenceId, flowId, h)
          toast('Step added.', 'ok'); onClose()
        }}>Add step</Button>
      </>}
    >
      <Field label="Run this flow">
        <Select value={flowId} onChange={setFlowId} testId="sq-step-flow"
          options={s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))} />
      </Field>
      <Field label="Delay, in hours" hint="Zero means it runs the moment someone is enrolled.">
        <Input value={delay} onChange={setDelay} type="number" min={0} testId="sq-step-delay" />
      </Field>
      {err ? <p className="field__err" data-testid="sq-step-error">{err}</p> : null}
      <p className="muted" style={{ fontSize: 11.5, margin: 0, display: 'flex', gap: 6 }}>
        <Icon name="info" size={13} /> Delays are relative to the previous step, exactly as the source product behaves.
      </p>
    </Modal>
  )
}

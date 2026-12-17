import { useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, EmptyState, Field, Input, Modal, PageHead, Select, Switch, num, pct, toast, useConfirm,
} from '../ui/primitives'
import { automation } from '../state/actions'
import { useApp } from '../state/store'
import { href } from '../shell/router'
import type { GrowthToolKind } from '../state/types'

const KIND_LABEL: Record<GrowthToolKind, string> = {
  refLink: 'Ref link',
  mme: 'm.me link',
  checkbox: 'Checkbox plugin',
  chatWidget: 'Website chat widget',
  jsonApi: 'JSON API entry point',
}

const KIND_BLURB: Record<GrowthToolKind, string> = {
  refLink: 'A tracked link that opens Messenger and starts a flow with a ref parameter.',
  mme: 'A short m.me address that drops the visitor straight into a flow.',
  checkbox: 'A tick box on your own checkout that opts the buyer into the bot.',
  chatWidget: 'The chat bubble you embed on a website.',
  jsonApi: 'A webhook another system calls to enrol someone and run a flow.',
}

const snippet = (kind: GrowthToolKind, id: string, flowId: string): string => {
  switch (kind) {
    case 'refLink': return `https://m.me/manilathrift?ref=${id}`
    case 'mme': return `https://m.me/manilathrift?ref=flow_${flowId}`
    case 'checkbox': return `<div class="fb-messenger-checkbox" data-ref="${id}" data-page-id="manilathrift"></div>`
    case 'chatWidget': return `<script src="https://cdn.example.com/botvox-widget.js" data-ref="${id}" async></script>`
    case 'jsonApi': return `POST /botvox/v1/enrol\n{ "ref": "${id}", "flow": "${flowId}", "psid": "<subscriber id>" }`
  }
}

export function GrowthTools() {
  const s = useApp()
  const [creating, setCreating] = useState(false)
  const confirm = useConfirm()

  const totalClicks = s.growthTools.reduce((a, g) => a + g.clicks, 0)
  const totalOptIns = s.growthTools.reduce((a, g) => a + g.optIns, 0)

  return (
    <>
      <PageHead
        title="Growth tools"
        sub="Every door into the bot: links, buttons, widgets and the API entry point."
        actions={<Button variant="primary" icon="plus" testId="gt-new" onClick={() => setCreating(true)}>New growth tool</Button>}
      />

      <Disambig ws="automation">
        <p><strong>Growth tools create subscribers.</strong> Each one enrols a person and starts a flow.</p>
        <p>They do not create Commerce customers. A person becomes a customer when they order — that record is created in Commerce.</p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Card><div className="stat"><div className="stat__label"><Icon name="growth" size={13} />Tools</div><div className="stat__value">{num(s.growthTools.length)}</div><div className="stat__foot">{s.growthTools.filter((g) => g.enabled).length} enabled</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="link" size={13} />Clicks</div><div className="stat__value">{num(totalClicks)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="users" size={13} />Opt-ins</div><div className="stat__value">{num(totalOptIns)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="target" size={13} />Conversion</div><div className="stat__value">{pct(totalOptIns, totalClicks)}</div></div></Card>
      </div>

      <div className="grid grid--2">
        {s.growthTools.map((g) => {
          const flow = s.flows.find((f) => f.id === g.flowId)
          const code = snippet(g.kind, g.id, g.flowId)
          return (
            <Card key={g.id} title={g.name} icon="growth" sub={KIND_LABEL[g.kind]}
              actions={
                <Switch checked={g.enabled} testId={`gt-toggle-${g.id}`}
                  onChange={(v) => { automation.updateGrowthTool(g.id, { enabled: v }); toast(`"${g.name}" ${v ? 'enabled' : 'disabled'}.`) }} />
              }
            >
              <p className="muted" style={{ margin: '0 0 9px', fontSize: 12 }}>{KIND_BLURB[g.kind]}</p>
              <dl className="kv-grid" style={{ marginBottom: 9 }}>
                <dt>Starts flow</dt>
                <dd>{flow ? <a href={href('/automation/flows', { flow: flow.id })} data-testid={`gt-flow-${g.id}`}>{flow.name}</a> : <span className="muted">missing</span>}</dd>
                <dt>Clicks</dt><dd>{num(g.clicks)}</dd>
                <dt>Opt-ins</dt><dd>{num(g.optIns)} ({pct(g.optIns, g.clicks)})</dd>
              </dl>
              <div className="code-box" data-testid={`gt-code-${g.id}`}>{code}</div>
              <div className="row" style={{ marginTop: 9, gap: 6 }}>
                <Button size="sm" icon="copy" testId={`gt-copy-${g.id}`} onClick={() => {
                  navigator.clipboard?.writeText(code).then(
                    () => toast('Copied to the clipboard.', 'ok'),
                    () => toast('Clipboard is blocked — select the text instead.', 'warn'),
                  )
                }}>Copy</Button>
                <Button size="sm" icon="refresh" testId={`gt-reset-${g.id}`}
                  onClick={() => { automation.updateGrowthTool(g.id, { clicks: 0, optIns: 0 }); toast('Counters reset.', 'ok') }}>Reset counters</Button>
                <span className="spacer" />
                <Button size="sm" variant="danger" icon="trash" title="Delete tool" testId={`gt-delete-${g.id}`}
                  onClick={() => confirm.ask('Delete growth tool?', `"${g.name}" stops enrolling anyone.`, 'Delete', () => {
                    automation.deleteGrowthTool(g.id); toast('Growth tool deleted.', 'ok')
                  })} />
              </div>
            </Card>
          )
        })}
        {s.growthTools.length === 0 ? (
          <EmptyState
            icon="growth"
            title="No growth tool yet"
            body="Growth tools are the doors into the bot: a tracked link, an m.me address, a checkout tick box, a website widget or the API entry point. Each one enrols a subscriber and starts a flow."
            action={<Button variant="primary" icon="plus" testId="gt-empty-new" onClick={() => setCreating(true)}>New growth tool</Button>}
          />
        ) : null}
      </div>

      {creating ? <NewToolModal onClose={() => setCreating(false)} /> : null}
      {confirm.node}
    </>
  )
}

function NewToolModal({ onClose }: { onClose: () => void }) {
  const s = useApp()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<GrowthToolKind>('refLink')
  const [flowId, setFlowId] = useState(s.flows[0]?.id ?? '')
  const [err, setErr] = useState('')

  return (
    <Modal
      title="New growth tool" sub={KIND_BLURB[kind]} onClose={onClose} testId="gt-modal"
      footer={<>
        <Button onClick={onClose} testId="gt-modal-cancel">Cancel</Button>
        <Button variant="primary" icon="check" testId="gt-modal-create" onClick={() => {
          if (name.trim().length < 2) { setErr('Give the tool a name.'); return }
          if (!flowId) { setErr('Pick the flow it starts.'); return }
          automation.createGrowthTool({ name: name.trim(), kind, flowId, enabled: true })
          toast(`"${name.trim()}" created.`, 'ok'); onClose()
        }}>Create</Button>
      </>}
    >
      <Field label="Name"><Input value={name} onChange={setName} placeholder="TikTok bio link" testId="gt-name" /></Field>
      <Field label="Kind">
        <Select value={kind} onChange={setKind} testId="gt-kind"
          options={(Object.keys(KIND_LABEL) as GrowthToolKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
      </Field>
      <Field label="Starts flow">
        <Select value={flowId} onChange={setFlowId} testId="gt-flow-select"
          options={s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))} />
      </Field>
      {err ? <p className="field__err" data-testid="gt-error">{err}</p> : null}
      <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>
        <Chip tone="automation">Automation</Chip> Every opt-in becomes a subscriber, not a customer.
      </p>
    </Modal>
  )
}

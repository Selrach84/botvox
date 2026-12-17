import { useMemo, useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, Field, Input, Modal, PageHead, Select, Switch, Th,
  num, toast, useConfirm, useSort,
} from '../ui/primitives'
import { automation } from '../state/actions'
import { useApp } from '../state/store'
import { href, navigate, useLocation } from '../shell/router'
import type { Trigger } from '../state/types'

export function Triggers() {
  const s = useApp()
  const loc = useLocation()
  const [q, setQ] = useState('')
  const [only, setOnly] = useState<'all' | 'on' | 'off'>('all')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<string | null>(loc.query.get('trigger'))
  const { sort, onSort } = useSort<'keyword' | 'hits' | 'type'>('hits')
  const confirm = useConfirm()

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    const f = s.triggers.filter((t) =>
      (only === 'all' || (only === 'on' ? t.enabled : !t.enabled)) &&
      (!term || t.keyword.toLowerCase().includes(term)))
    return [...f].sort((a, b) => {
      const va = sort.key === 'hits' ? a.hits : sort.key === 'type' ? a.matchType : a.keyword.toLowerCase()
      const vb = sort.key === 'hits' ? b.hits : sort.key === 'type' ? b.matchType : b.keyword.toLowerCase()
      return va < vb ? -sort.dir : va > vb ? sort.dir : 0
    })
  }, [s.triggers, q, only, sort])

  const edit = editing ? s.triggers.find((t) => t.id === editing) ?? null : null

  return (
    <>
      <PageHead
        title="Triggers"
        sub="A keyword a subscriber types, and the flow it starts. Match order is: exact, then contains, then regex."
        actions={<Button variant="primary" icon="plus" testId="tr-new" onClick={() => setCreating(true)}>New trigger</Button>}
      />

      <Disambig ws="automation">
        <p><strong>Triggers fire on a direct message.</strong> They start a flow for the person who typed the keyword.</p>
        <p>
          A keyword typed in a <em>post comment</em> is a different mechanism — that is{' '}
          <a href={href('/automation/comment-rules')} data-testid="tr-goto-comments">Comment rules</a>, still in Automation but with public-reply and auto-hide behaviour.
        </p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Card><div className="stat"><div className="stat__label"><Icon name="trigger" size={13} />Triggers</div><div className="stat__value">{num(s.triggers.length)}</div><div className="stat__foot">{s.triggers.filter((t) => t.enabled).length} enabled</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="lightning" size={13} />Total hits</div><div className="stat__value">{num(s.triggers.reduce((a, t) => a + t.hits, 0))}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="target" size={13} />Top keyword</div><div className="stat__value" style={{ fontSize: 18 }}>{[...s.triggers].sort((a, b) => b.hits - a.hits)[0]?.keyword ?? '—'}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="flow" size={13} />Flows targeted</div><div className="stat__value">{num(new Set(s.triggers.map((t) => t.flowId)).size)}</div></div></Card>
      </div>

      <div className="toolbar">
        <Input value={q} onChange={setQ} placeholder="Search keyword…" type="search" testId="tr-search" />
        <Select value={only} onChange={setOnly} testId="tr-filter"
          options={[{ value: 'all' as const, label: 'All triggers' }, { value: 'on' as const, label: 'Enabled only' }, { value: 'off' as const, label: 'Disabled only' }]} />
        <span className="toolbar__spacer" />
        <span className="muted" style={{ fontSize: 12 }} data-testid="tr-count">{num(rows.length)} shown</span>
      </div>

      <Card flush>
        <div className="table-wrap">
          <table className="table">
            <thead><tr>
              <Th label="Keyword" k="keyword" sort={sort} onSort={onSort} />
              <Th label="Match" k="type" sort={sort} onSort={onSort} />
              <Th label="Starts flow" />
              <Th label="Hits" k="hits" sort={sort} onSort={onSort} numeric />
              <Th label="Enabled" />
              <Th label="" />
            </tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td colSpan={6} className="table__empty">No trigger matches.</td></tr> : rows.map((t) => {
                const f = s.flows.find((x) => x.id === t.flowId)
                return (
                  <tr key={t.id} data-testid={`tr-row-${t.id}`}>
                    <td className="mono"><strong>{t.keyword}</strong></td>
                    <td><Chip tone={t.matchType === 'regex' ? 'warn' : undefined}>{t.matchType}</Chip></td>
                    <td>
                      {f ? (
                        <a href={href('/automation/flows', { flow: f.id })} data-testid={`tr-flow-${t.id}`}>{f.name}</a>
                      ) : <span className="muted">missing flow</span>}
                      {f && f.status !== 'live' ? <Chip tone="warn" >flow is {f.status}</Chip> : null}
                    </td>
                    <td className="num">{num(t.hits)}</td>
                    <td>
                      <Switch checked={t.enabled} testId={`tr-toggle-${t.id}`}
                        onChange={(v) => { automation.updateTrigger(t.id, { enabled: v }); toast(`"${t.keyword}" ${v ? 'enabled' : 'disabled'}.`) }} />
                    </td>
                    <td>
                      <span className="row" style={{ gap: 4 }}>
                        <Button size="sm" variant="ghost" icon="edit" title="Edit" testId={`tr-edit-${t.id}`} onClick={() => setEditing(t.id)} />
                        <Button size="sm" variant="danger" icon="trash" title="Delete" testId={`tr-delete-${t.id}`}
                          onClick={() => confirm.ask('Delete trigger?', `"${t.keyword}" will stop starting its flow.`, 'Delete', () => {
                            automation.deleteTrigger(t.id); toast('Trigger deleted.', 'ok')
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

      {creating ? <TriggerModal onClose={() => setCreating(false)} /> : null}
      {edit ? <TriggerModal key={edit.id} trigger={edit} onClose={() => { setEditing(null); navigate('/automation/triggers') }} /> : null}
      {confirm.node}
    </>
  )
}

function TriggerModal({ trigger, onClose }: { trigger?: Trigger; onClose: () => void }) {
  const s = useApp()
  const [keyword, setKeyword] = useState(trigger?.keyword ?? '')
  const [matchType, setMatchType] = useState<Trigger['matchType']>(trigger?.matchType ?? 'contains')
  const [flowId, setFlowId] = useState(trigger?.flowId ?? s.flows[0]?.id ?? '')
  const [enabled, setEnabled] = useState(trigger?.enabled ?? true)
  const [err, setErr] = useState('')

  const save = () => {
    if (keyword.trim().length < 1) { setErr('A keyword is required.'); return }
    if (matchType === 'regex') {
      try { new RegExp(keyword) } catch { setErr('That is not a valid regular expression.'); return }
    }
    if (!flowId) { setErr('Pick the flow this starts.'); return }
    if (trigger) {
      automation.updateTrigger(trigger.id, { keyword: keyword.trim(), matchType, flowId, enabled })
      toast('Trigger saved.', 'ok')
    } else {
      automation.createTrigger({ keyword: keyword.trim(), matchType, flowId, enabled })
      toast('Trigger created.', 'ok')
    }
    onClose()
  }

  return (
    <Modal
      title={trigger ? 'Edit trigger' : 'New trigger'}
      onClose={onClose}
      testId="tr-modal"
      footer={<>
        <Button onClick={onClose} testId="tr-modal-cancel">Cancel</Button>
        <Button variant="primary" icon="check" onClick={save} testId="tr-modal-save">{trigger ? 'Save' : 'Create'}</Button>
      </>}
    >
      <Field label="Keyword" hint={matchType === 'regex' ? 'A JavaScript regular expression, checked before saving.' : 'Case-insensitive.'}>
        <Input value={keyword} onChange={setKeyword} placeholder="restock" testId="tr-keyword" />
      </Field>
      <Field label="Match type">
        <Select value={matchType} onChange={setMatchType} testId="tr-matchtype"
          options={[
            { value: 'exact' as const, label: 'Exact — the whole message equals the keyword' },
            { value: 'contains' as const, label: 'Contains — the keyword appears anywhere' },
            { value: 'regex' as const, label: 'Regex — a pattern' },
          ]} />
      </Field>
      <Field label="Starts this flow">
        <Select value={flowId} onChange={setFlowId} testId="tr-flow"
          options={s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))} />
      </Field>
      <Switch checked={enabled} label="Enabled" testId="tr-enabled" onChange={setEnabled} />
      {err ? <p className="field__err" data-testid="tr-error">{err}</p> : null}
    </Modal>
  )
}

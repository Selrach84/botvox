import { useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, Field, Input, Modal, PageHead, Select, num, toast, useConfirm,
} from '../ui/primitives'
import { automation } from '../state/actions'
import { useApp } from '../state/store'
import { href } from '../shell/router'
import type { MenuItem } from '../state/types'

export function PersistentMenu() {
  const s = useApp()
  const [creating, setCreating] = useState<{ parentId: string | null } | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const confirm = useConfirm()

  const top = s.menuItems.filter((m) => m.parentId === null)
  const edit = editing ? s.menuItems.find((m) => m.id === editing) ?? null : null

  return (
    <>
      <PageHead
        title="Persistent menu"
        sub="The always-visible menu under the Messenger composer. Up to three top-level entries, each with a submenu."
        actions={<Button variant="primary" icon="plus" testId="pm-new" onClick={() => setCreating({ parentId: null })}>Add entry</Button>}
      />

      <Disambig ws="automation">
        <p><strong>The menu is bot surface.</strong> Every entry opens a flow, a postback or a URL — never a human inbox action.</p>
        <p>Messenger shows at most three top-level entries. BOTVOX warns, and still lets you stage more as drafts.</p>
      </Disambig>

      {top.length > 3 ? (
        <div className="disambig" style={{ borderLeftColor: 'var(--warn)' }}>
          <span className="disambig__ico" style={{ color: 'var(--warn)' }}><Icon name="warning" size={17} /></span>
          <div className="disambig__body">
            <p data-testid="pm-warning"><strong>{top.length} top-level entries.</strong> Messenger shows the first three; the rest never appear.</p>
          </div>
        </div>
      ) : null}

      <div className="grid grid--2">
        <Card title="Menu structure" sub={`${num(top.length)} top-level · ${num(s.menuItems.length - top.length)} nested`} icon="menu">
          <div className="col" style={{ gap: 7 }}>
            {top.map((m, i) => {
              const kids = s.menuItems.filter((k) => k.parentId === m.id)
              return (
                <div key={m.id}>
                  <div className="row" data-testid={`pm-item-${m.id}`}>
                    <Chip tone={i < 3 ? 'accent' : 'warn'}>{i + 1}</Chip>
                    <span style={{ flex: 1, fontWeight: 600 }}>{m.label}</span>
                    <Chip>{m.type}</Chip>
                    <Button size="sm" variant="ghost" icon="edit" title="Edit entry" testId={`pm-edit-${m.id}`} onClick={() => setEditing(m.id)} />
                    <Button size="sm" variant="ghost" icon="plus" title="Add a submenu entry" testId={`pm-addchild-${m.id}`} onClick={() => setCreating({ parentId: m.id })} />
                    <Button size="sm" variant="danger" icon="trash" title="Delete entry" testId={`pm-delete-${m.id}`}
                      onClick={() => confirm.ask('Delete menu entry?', `"${m.label}" and its ${kids.length} submenu entries will be removed.`, 'Delete', () => {
                        automation.deleteMenuItem(m.id); toast('Entry deleted.', 'ok')
                      })} />
                  </div>
                  {kids.map((k) => (
                    <div key={k.id} className="row" style={{ paddingLeft: 26, marginTop: 5 }} data-testid={`pm-item-${k.id}`}>
                      <Icon name="chevronRight" size={13} />
                      <span style={{ flex: 1, fontSize: 12.5 }}>{k.label}</span>
                      <Chip>{k.type}</Chip>
                      <Button size="sm" variant="ghost" icon="edit" title="Edit entry" testId={`pm-edit-${k.id}`} onClick={() => setEditing(k.id)} />
                      <Button size="sm" variant="danger" icon="trash" title="Delete entry" testId={`pm-delete-${k.id}`}
                        onClick={() => { automation.deleteMenuItem(k.id); toast('Entry deleted.', 'ok') }} />
                    </div>
                  ))}
                </div>
              )
            })}
            {top.length === 0 ? <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>The menu is empty.</p> : null}
          </div>
        </Card>

        <Card title="Preview" sub="How it reads inside Messenger" icon="eye">
          <div style={{ background: 'var(--bg-3)', border: '1px solid var(--line)', borderRadius: 12, padding: 12 }}>
            <div className="muted" style={{ fontSize: 11, marginBottom: 9 }}>Menu</div>
            <div className="col" style={{ gap: 2 }}>
              {top.slice(0, 3).map((m) => {
                const kids = s.menuItems.filter((k) => k.parentId === m.id)
                return (
                  <div key={m.id}>
                    <div style={{ padding: '9px 11px', background: 'var(--bg-1)', borderRadius: 8, fontSize: 13, fontWeight: 600, display: 'flex', gap: 8, alignItems: 'center' }}>
                      {m.label}
                      {kids.length > 0 ? <><span className="spacer" /><Icon name="chevronRight" size={13} /></> : null}
                    </div>
                    {kids.map((k) => (
                      <div key={k.id} style={{ padding: '7px 11px 7px 24px', fontSize: 12.5, color: 'var(--fg-1)' }}>{k.label}</div>
                    ))}
                  </div>
                )
              })}
              {top.length === 0 ? <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>Nothing to show.</p> : null}
            </div>
          </div>
          <p className="muted" style={{ fontSize: 11.5, marginTop: 10, marginBottom: 0 }}>
            Flow targets open on the <a href={href('/automation/flows')} data-testid="pm-goto-flows">flow canvas</a>.
          </p>
        </Card>
      </div>

      {creating ? <MenuModal parentId={creating.parentId} onClose={() => setCreating(null)} /> : null}
      {edit ? <MenuModal key={edit.id} item={edit} onClose={() => setEditing(null)} /> : null}
      {confirm.node}
    </>
  )
}

function MenuModal({ item, parentId, onClose }: { item?: MenuItem; parentId?: string | null; onClose: () => void }) {
  const s = useApp()
  const [label, setLabel] = useState(item?.label ?? '')
  const [type, setType] = useState<MenuItem['type']>(item?.type ?? 'flow')
  const [target, setTarget] = useState(item?.target ?? (s.flows[0]?.id ?? ''))
  const [err, setErr] = useState('')

  const save = () => {
    if (label.trim().length < 1) { setErr('Give the entry a label.'); return }
    if (label.trim().length > 30) { setErr('Messenger truncates labels over 30 characters.'); return }
    if (!target.trim()) { setErr('Pick or type a target.'); return }
    if (type === 'url' && !/^https?:\/\//.test(target.trim())) { setErr('A URL target must start with http:// or https://'); return }
    if (item) { automation.updateMenuItem(item.id, { label: label.trim(), type, target: target.trim() }); toast('Entry saved.', 'ok') }
    else { automation.addMenuItem({ label: label.trim(), type, target: target.trim(), parentId: parentId ?? null }); toast('Entry added.', 'ok') }
    onClose()
  }

  return (
    <Modal
      title={item ? 'Edit menu entry' : parentId ? 'Add submenu entry' : 'Add menu entry'} onClose={onClose} testId="pm-modal"
      footer={<>
        <Button onClick={onClose} testId="pm-modal-cancel">Cancel</Button>
        <Button variant="primary" icon="check" onClick={save} testId="pm-modal-save">{item ? 'Save' : 'Add'}</Button>
      </>}
    >
      <Field label="Label" hint={`${label.length}/30 characters`}>
        <Input value={label} onChange={setLabel} placeholder="Shop the drop" testId="pm-label" />
      </Field>
      <Field label="Opens">
        <Select value={type} onChange={(v) => { setType(v); setTarget(v === 'flow' ? (s.flows[0]?.id ?? '') : '') }} testId="pm-type"
          options={[
            { value: 'flow' as const, label: 'A bot flow' },
            { value: 'postback' as const, label: 'A postback payload' },
            { value: 'url' as const, label: 'A web URL' },
          ]} />
      </Field>
      {type === 'flow' ? (
        <Field label="Flow">
          <Select value={target} onChange={setTarget} testId="pm-target-flow"
            options={s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))} />
        </Field>
      ) : (
        <Field label={type === 'url' ? 'URL' : 'Postback payload'}>
          <Input value={target} onChange={setTarget} placeholder={type === 'url' ? 'https://example.com/size-guide' : 'TRACK_ORDER'} testId="pm-target" />
        </Field>
      )}
      {err ? <p className="field__err" data-testid="pm-error">{err}</p> : null}
    </Modal>
  )
}

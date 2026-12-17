import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Button, Chip, Disambig, Field, Input, Modal, Select, Textarea, num, pct, toast, useConfirm,
} from '../ui/primitives'
import { automation } from '../state/actions'
import { useApp } from '../state/store'
import { href, navigate, useLocation } from '../shell/router'
import type { Flow, FlowNode, FlowNodeKind } from '../state/types'

const KINDS: Array<{ kind: FlowNodeKind; label: string; icon: string }> = [
  { kind: 'trigger', label: 'Trigger', icon: 'trigger' },
  { kind: 'message', label: 'Message', icon: 'comment' },
  { kind: 'quickReply', label: 'Quick reply', icon: 'list' },
  { kind: 'condition', label: 'Condition', icon: 'swap' },
  { kind: 'action', label: 'Action', icon: 'lightning' },
  { kind: 'delay', label: 'Delay', icon: 'clock' },
]

const NODE_W = 226

export function FlowBuilder() {
  const s = useApp()
  const loc = useLocation()
  const confirm = useConfirm()
  const canvasRef = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [linkFrom, setLinkFrom] = useState<{ nodeId: string; option: number | null } | null>(null)
  const [creating, setCreating] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const dragRef = useRef<{ id: string; dx: number; dy: number; x: number; y: number } | null>(null)
  // Live drag position, kept out of the store: committing on every pointermove meant one
  // JSON.stringify of the whole app state (and a localStorage write) per mouse pixel.
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number } | null>(null)

  const flowId = loc.query.get('flow') ?? s.flows[0]?.id ?? ''
  const flow = s.flows.find((f) => f.id === flowId) ?? null
  const node = flow && selected ? flow.nodes.find((n) => n.id === selected) ?? null : null

  // The pointerup handler is registered once and must still know which flow it is editing.
  const flowIdRef = useRef(flowId)
  flowIdRef.current = flowId

  useEffect(() => { setSelected(null); setLinkFrom(null) }, [flowId])

  const onPointerMove = useCallback((e: PointerEvent) => {
    const d = dragRef.current
    const el = canvasRef.current
    if (!d || !el) return
    const rect = el.getBoundingClientRect()
    d.x = Math.max(0, Math.round(e.clientX - rect.left + el.scrollLeft - d.dx))
    d.y = Math.max(0, Math.round(e.clientY - rect.top + el.scrollTop - d.dy))
    setGhost({ id: d.id, x: d.x, y: d.y })
  }, [])

  const onPointerUp = useCallback(() => {
    const d = dragRef.current
    // One commit, at the end of the gesture.
    if (d && flowIdRef.current) automation.moveNode(flowIdRef.current, d.id, d.x, d.y)
    dragRef.current = null
    setGhost(null)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
  }, [onPointerMove])

  const startDrag = (e: React.PointerEvent, n: FlowNode) => {
    const el = canvasRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    dragRef.current = {
      id: n.id,
      dx: e.clientX - rect.left + el.scrollLeft - n.x,
      dy: e.clientY - rect.top + el.scrollTop - n.y,
      x: n.x,
      y: n.y,
    }
    setSelected(n.id)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
  }

  const clickPort = (nodeId: string, option: number | null) => {
    if (!flow) return
    if (!linkFrom) {
      setLinkFrom({ nodeId, option })
      toast('Now click the target node\u2019s left port to connect.')
      return
    }
    if (linkFrom.nodeId === nodeId) { setLinkFrom(null); toast('A node cannot connect to itself.', 'bad'); return }
    automation.connectNodes(flow.id, linkFrom.nodeId, nodeId, linkFrom.option)
    setLinkFrom(null)
    toast('Connected.', 'ok')
  }

  if (!flow) {
    return (
      <div className="page">
        <p className="muted">No flow exists yet.</p>
        <Button variant="primary" icon="plus" testId="fb-create-first" onClick={() => setCreating(true)}>Create the first flow</Button>
        {creating ? <NewFlowModal onClose={() => setCreating(false)} /> : null}
      </div>
    )
  }

  return (
    <div className="canvas-wrap" data-testid="flow-builder">
      {/* -------- toolbar -------- */}
      <div style={{ padding: '12px 16px 0', flex: '0 0 auto' }}>
        <div className="toolbar" style={{ marginBottom: 10 }}>
          <Select
            value={flow.id}
            onChange={(v) => navigate('/automation/flows', { flow: v })}
            testId="fb-flow-select"
            options={s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))}
          />
          <Chip tone={flow.status === 'live' ? 'ok' : flow.status === 'paused' ? 'warn' : undefined} dot>{flow.status}</Chip>
          <Select
            value={flow.status}
            onChange={(v) => { automation.setFlowStatus(flow.id, v); toast(`Flow is now ${v}.`, 'ok') }}
            testId="fb-status"
            options={[{ value: 'live' as const, label: 'Live' }, { value: 'paused' as const, label: 'Paused' }, { value: 'draft' as const, label: 'Draft' }]}
          />
          <span className="toolbar__spacer" />
          <span className="muted" style={{ fontSize: 12 }} data-testid="fb-stats">
            {flow.nodes.length} nodes · {flow.edges.length} links · {num(flow.stats.entered)} entered · {pct(flow.stats.completed, flow.stats.entered)} completed
          </span>
          <Button size="sm" icon="edit" testId="fb-rename" onClick={() => setRenaming(flow.name)}>Rename</Button>
          <Button size="sm" icon="copy" testId="fb-duplicate" onClick={() => { automation.duplicateFlow(flow.id); toast('Flow duplicated as a draft.', 'ok') }}>Duplicate</Button>
          <Button size="sm" icon="plus" testId="fb-new-flow" onClick={() => setCreating(true)}>New flow</Button>
          <Button size="sm" variant="danger" icon="trash" title="Delete this flow" testId="fb-delete-flow"
            onClick={() => confirm.ask('Delete this flow?', `"${flow.name}" and every trigger pointing at it will be removed.`, 'Delete flow', () => {
              automation.deleteFlow(flow.id); toast('Flow deleted.', 'ok'); navigate('/automation/flows')
            })} />
        </div>

        <Disambig ws="automation" crossTo={{ label: 'A thread a flow is driving can be taken over in the Commerce inbox', href: href('/commerce/conversations'), to: 'commerce' }}>
          <p><strong>The flow builder is bot work.</strong> Nodes here decide what the bot says when nobody is watching.</p>
          <p>It never changes an order, a price or stock. A human replying in the inbox stops the flow for that thread.</p>
        </Disambig>

        <div className="toolbar" style={{ marginBottom: 10 }}>
          <span className="field__label">Add a node:</span>
          {KINDS.map((k) => (
            <Button
              key={k.kind} size="sm" icon={k.icon} testId={`fb-add-${k.kind}`}
              onClick={() => {
                const el = canvasRef.current
                const x = (el?.scrollLeft ?? 0) + 60 + ((flow.nodes.length * 37) % 420)
                const y = (el?.scrollTop ?? 0) + 60 + ((flow.nodes.length * 53) % 320)
                automation.addNode(flow.id, k.kind, x, y)
                toast(`${k.label} node added — drag it, then wire its ports.`, 'ok')
              }}
            >
              {k.label}
            </Button>
          ))}
          <span className="toolbar__spacer" />
          {linkFrom ? (
            <Chip tone="warn">
              Linking from a port — click a target’s left port, or
              <button type="button" className="toast__action" data-testid="fb-cancel-link" onClick={() => setLinkFrom(null)}>cancel</button>
            </Chip>
          ) : null}
        </div>
      </div>

      {/* -------- canvas -------- */}
      <div className="canvas" ref={canvasRef} data-testid="fb-canvas">
        <div className="canvas__inner">
          <svg className="canvas__svg">
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--accent)" />
              </marker>
            </defs>
            {flow.edges.map((e) => {
              const a = flow.nodes.find((n) => n.id === e.from)
              const b = flow.nodes.find((n) => n.id === e.to)
              if (!a || !b) return null
              const x1 = a.x + NODE_W, y1 = a.y + 28
              const x2 = b.x, y2 = b.y + 22
              const mid = (x1 + x2) / 2
              return (
                <g key={e.id}>
                  <path
                    d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
                    stroke="var(--accent)" strokeWidth="2" fill="none" markerEnd="url(#arrow)" opacity="0.8"
                  />
                  {e.viaOption !== null ? (
                    <text x={mid} y={(y1 + y2) / 2 - 5} fill="var(--fg-2)" fontSize="10" textAnchor="middle">
                      {a.options[e.viaOption] ?? `option ${e.viaOption + 1}`}
                    </text>
                  ) : null}
                </g>
              )
            })}
          </svg>

          {flow.nodes.map((n) => (
            <div
              key={n.id}
              className="fnode"
              data-kind={n.kind}
              data-selected={selected === n.id}
              data-linking={linkFrom?.nodeId === n.id}
              data-testid={`fb-node-${n.id}`}
              style={ghost?.id === n.id ? { left: ghost.x, top: ghost.y } : { left: n.x, top: n.y }}
              onClick={(e) => { e.stopPropagation(); setSelected(n.id) }}
            >
              <div className="fnode__head" onPointerDown={(e) => startDrag(e, n)}>
                <Icon name={KINDS.find((k) => k.kind === n.kind)?.icon ?? 'box'} size={13} />
                <span className="fnode__kind">{n.kind}</span>
                <span className="fnode__title">{n.title}</span>
              </div>
              <div className="fnode__body">{n.body || <span className="muted">no content yet</span>}</div>
              {n.options.length > 0 ? (
                <div className="fnode__opts">
                  {n.options.map((o, i) => (
                    <div key={`${n.id}-o${i}`} className="fnode__opt">
                      <span>{n.kind === 'delay' ? `wait ${o}h` : o}</span>
                      <button
                        type="button" className="fnode__port" title={`Connect from "${o}"`}
                        data-testid={`fb-port-out-${n.id}-${i}`}
                        onClick={(e) => { e.stopPropagation(); clickPort(n.id, i) }}
                      />
                    </div>
                  ))}
                </div>
              ) : null}
              <button
                type="button" className="fnode__port fnode__port--in" title="Connect into this node"
                data-testid={`fb-port-in-${n.id}`}
                onClick={(e) => { e.stopPropagation(); clickPort(n.id, null) }}
              />
              <button
                type="button" className="fnode__port fnode__port--out" title="Connect from this node"
                data-testid={`fb-port-out-${n.id}`}
                onClick={(e) => { e.stopPropagation(); clickPort(n.id, null) }}
              />
            </div>
          ))}
        </div>

        <div className="canvas__hint">
          <span><kbd>drag</kbd> a node header to move it</span>
          <span><kbd>click</kbd> a port, then another, to connect</span>
          <span>{flow.nodes.length} nodes placed</span>
        </div>
      </div>

      {node ? (
        <NodeEditor
          key={node.id}
          flow={flow}
          node={node}
          onClose={() => setSelected(null)}
          onDelete={() => confirm.ask('Delete this node?', `"${node.title}" and its links will be removed.`, 'Delete node', () => {
            automation.deleteNode(flow.id, node.id); setSelected(null); toast('Node deleted.', 'ok')
          })}
        />
      ) : null}
      {creating ? <NewFlowModal onClose={() => setCreating(false)} /> : null}
      {renaming !== null ? (
        <Modal
          title="Rename flow"
          sub="The name appears in triggers, sequences, growth tools, pushes and the menu."
          onClose={() => setRenaming(null)}
          testId="fb-rename-modal"
          footer={<>
            <Button onClick={() => setRenaming(null)} testId="fb-rename-cancel">Cancel</Button>
            <Button variant="primary" icon="check" testId="fb-rename-save" onClick={() => {
              const name = renaming.trim()
              if (name.length < 2) { toast('Give the flow a name of at least two characters.', 'bad'); return }
              automation.renameFlow(flow.id, name)
              toast(`Renamed to "${name}".`, 'ok')
              setRenaming(null)
            }}>Save name</Button>
          </>}
        >
          <Field label="Flow name">
            <Input value={renaming} onChange={setRenaming} testId="fb-rename-input" />
          </Field>
        </Modal>
      ) : null}
      {confirm.node}
    </div>
  )
}

function NodeEditor({ flow, node, onClose, onDelete }: {
  flow: Flow; node: FlowNode; onClose: () => void; onDelete: () => void
}) {
  const [title, setTitle] = useState(node.title)
  const [body, setBody] = useState(node.body)
  const [options, setOptions] = useState<string[]>(node.options)
  const [newOpt, setNewOpt] = useState('')
  const incoming = flow.edges.filter((e) => e.to === node.id)
  const outgoing = flow.edges.filter((e) => e.from === node.id)

  return (
    <Modal
      title={`Edit node: ${node.kind}`}
      sub={`In flow "${flow.name}"`}
      onClose={onClose}
      testId="fb-node-editor"
      footer={<>
        <Button variant="danger" icon="trash" onClick={onDelete} testId="fb-node-delete">Delete node</Button>
        <span className="spacer" />
        <Button onClick={onClose} testId="fb-node-cancel">Cancel</Button>
        <Button variant="primary" icon="check" testId="fb-node-save" onClick={() => {
          automation.updateNode(flow.id, node.id, { title: title.trim() || node.kind, body, options })
          toast('Node saved.', 'ok')
          onClose()
        }}>Save node</Button>
      </>}
    >
      <Field label="Title"><Input value={title} onChange={setTitle} testId="fb-node-title" /></Field>
      <Field
        label={node.kind === 'condition' ? 'Condition expression' : node.kind === 'action' ? 'Action' : 'Message text'}
        hint={node.kind === 'message' ? 'What the bot actually sends.' : undefined}
      >
        <Textarea value={body} onChange={setBody} rows={3} testId="fb-node-body" />
      </Field>

      {node.kind === 'quickReply' || node.kind === 'condition' || node.kind === 'delay' || node.kind === 'action' ? (
        <Field label={node.kind === 'delay' ? 'Wait, in hours' : node.kind === 'condition' ? 'Branches' : node.kind === 'action' ? 'Action target' : 'Buttons'}>
          <div className="col" style={{ gap: 6 }}>
            {options.map((o, i) => (
              <div key={`opt-${i}`} className="row">
                <Input value={o} onChange={(v) => setOptions((xs) => xs.map((x, j) => (j === i ? v : x)))} testId={`fb-node-opt-${i}`} />
                <Button size="sm" variant="ghost" icon="x" title="Remove" testId={`fb-node-opt-remove-${i}`}
                  onClick={() => setOptions((xs) => xs.filter((_, j) => j !== i))} />
              </div>
            ))}
            <div className="row">
              <Input value={newOpt} onChange={setNewOpt} placeholder="Add an option…" testId="fb-node-opt-new"
                onEnter={() => { if (newOpt.trim()) { setOptions((xs) => [...xs, newOpt.trim()]); setNewOpt('') } }} />
              <Button size="sm" icon="plus" testId="fb-node-opt-add"
                onClick={() => { if (newOpt.trim()) { setOptions((xs) => [...xs, newOpt.trim()]); setNewOpt('') } }}>Add</Button>
            </div>
          </div>
        </Field>
      ) : null}

      <div>
        <div className="rail__sec-title">Links</div>
        <p className="muted" style={{ fontSize: 12, margin: '0 0 7px' }}>
          {incoming.length} in · {outgoing.length} out
        </p>
        <div className="col" style={{ gap: 5 }}>
          {outgoing.map((e) => {
            const target = flow.nodes.find((n) => n.id === e.to)
            return (
              <div key={e.id} className="row" style={{ fontSize: 12.5 }}>
                <Icon name="arrowRight" size={13} />
                <span style={{ flex: 1 }}>
                  {e.viaOption !== null ? <Chip>{node.options[e.viaOption] ?? `option ${e.viaOption + 1}`}</Chip> : <Chip>default</Chip>}
                  {' → '}{target?.title ?? 'missing node'}
                </span>
                <Button size="sm" variant="ghost" icon="x" title="Remove link" testId={`fb-unlink-${e.id}`}
                  onClick={() => { automation.disconnect(flow.id, e.id); toast('Link removed.') }} />
              </div>
            )
          })}
          {outgoing.length === 0 ? <p className="muted" style={{ fontSize: 12, margin: 0 }}>No outgoing link. The flow ends here.</p> : null}
        </div>
      </div>
    </Modal>
  )
}

function NewFlowModal({ onClose }: { onClose: () => void }) {
  const s = useApp()
  const [name, setName] = useState('')
  const [channelId, setChannelId] = useState(s.channels.find((c) => c.botCapable && c.connected)?.id ?? '')
  const [err, setErr] = useState('')
  const botChannels = s.channels.filter((c) => c.botCapable)

  return (
    <Modal
      title="New flow" sub="Starts as a draft with one trigger node." onClose={onClose} testId="fb-new-flow-modal"
      footer={<>
        <Button onClick={onClose} testId="fb-new-flow-cancel">Cancel</Button>
        <Button variant="primary" icon="check" testId="fb-new-flow-create" onClick={() => {
          if (name.trim().length < 2) { setErr('Give the flow a name.'); return }
          if (!channelId) { setErr('Pick a bot-capable channel.'); return }
          automation.createFlow(name.trim(), channelId)
          toast(`"${name.trim()}" created as a draft.`, 'ok')
          onClose()
        }}>Create flow</Button>
      </>}
    >
      <Field label="Flow name"><Input value={name} onChange={setName} placeholder="Abandoned cart rescue" testId="fb-new-flow-name" /></Field>
      <Field label="Channel" hint="Only channels with a bot API can run a flow.">
        <Select value={channelId} onChange={setChannelId} testId="fb-new-flow-channel"
          options={botChannels.map((c) => ({ value: c.id, label: `${c.name}${c.connected ? '' : ' (disconnected)'}` }))} />
      </Field>
      {err ? <p className="field__err" data-testid="fb-new-flow-error">{err}</p> : null}
    </Modal>
  )
}

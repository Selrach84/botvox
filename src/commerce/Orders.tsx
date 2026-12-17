import { useMemo, useState } from 'react'
import { ChannelIcon, Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, Drawer, Field, Input, Modal, PageHead, Segmented, Select,
  Textarea, Th, dateStr, num, peso, timeAgo, toast, useConfirm, useSort,
} from '../ui/primitives'
import { ORDER_FLOW, canMoveOrder, commerce } from '../state/actions'
import { blockedReason, can, inScope } from '../state/permissions'
import { useApp } from '../state/store'
import { href, navigate, useLocation } from '../shell/router'
import { customerStats, orderSubtotal, orderTotal } from './money'
import type { Order, OrderStatus } from '../state/types'

const STAGES: OrderStatus[] = [...ORDER_FLOW, 'cancelled']

const TONE: Record<OrderStatus, 'ok' | 'warn' | 'bad' | 'info' | 'accent'> = {
  new: 'info', confirmed: 'accent', packed: 'warn', shipped: 'info', completed: 'ok', cancelled: 'bad',
}

/** One step along the pipeline, or null when the rule forbids it. */
const nextStage = (from: OrderStatus): OrderStatus | null => {
  const i = ORDER_FLOW.indexOf(from)
  const to = i >= 0 ? ORDER_FLOW[i + 1] : undefined
  return to && canMoveOrder(from, to) ? to : null
}
const prevStage = (from: OrderStatus): OrderStatus | null => {
  const i = ORDER_FLOW.indexOf(from)
  const to = i > 0 ? ORDER_FLOW[i - 1] : undefined
  return to && canMoveOrder(from, to) ? to : null
}

export function Orders() {
  const s = useApp()
  const loc = useLocation()
  const [view, setView] = useState<'table' | 'kanban'>('table')
  const [status, setStatus] = useState<'all' | OrderStatus>('all')
  const [q, setQ] = useState('')
  const [dragging, setDragging] = useState<string | null>(null)
  const [dropCol, setDropCol] = useState<string | null>(null)
  const { sort, onSort } = useSort<'code' | 'customer' | 'total' | 'created' | 'status'>('created')
  const confirm = useConfirm()

  const openId = loc.query.get('order')
  const creating = loc.query.get('new') === '1'
  const presetPerson = loc.query.get('person') ?? ''

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    const filtered = s.orders.filter((o) => {
      if (!inScope(o.channelId, s.prefs.channelScope)) return false
      if (status !== 'all' && o.status !== status) return false
      if (!term) return true
      const p = s.people.find((x) => x.id === o.personId)
      return o.code.toLowerCase().includes(term) || (p?.name.toLowerCase().includes(term) ?? false)
    })
    const key = sort.key
    return [...filtered].sort((a, b) => {
      let va: string | number = 0
      let vb: string | number = 0
      if (key === 'code') { va = a.code; vb = b.code }
      else if (key === 'customer') {
        va = s.people.find((x) => x.id === a.personId)?.name ?? ''
        vb = s.people.find((x) => x.id === b.personId)?.name ?? ''
      } else if (key === 'total') { va = orderTotal(a, s.products); vb = orderTotal(b, s.products) }
      else if (key === 'status') { va = STAGES.indexOf(a.status); vb = STAGES.indexOf(b.status) }
      else { va = Date.parse(a.createdAt); vb = Date.parse(b.createdAt) }
      if (va < vb) return -sort.dir
      if (va > vb) return sort.dir
      return 0
    })
  }, [s, status, q, sort])

  const open = openId ? s.orders.find((o) => o.id === openId) ?? null : null
  const totals = useMemo(() => ({
    value: s.orders.filter((o) => o.status !== 'cancelled').reduce((a, o) => a + orderTotal(o, s.products), 0),
    shown: rows.reduce((a, o) => a + orderTotal(o, s.products), 0),
  }), [s, rows])

  const mayEdit = can(s, 'orders')

  const move = (o: Order, to: OrderStatus) => {
    if (!mayEdit) { toast(blockedReason(s, 'orders'), 'bad'); return }
    if (!canMoveOrder(o.status, to)) {
      toast(`${o.code} cannot move ${o.status} → ${to}. Forward, one step back, or cancel.`, 'bad')
      return
    }
    commerce.setOrderStatus(o.id, to)
    toast(`${o.code} → ${to}`, 'ok')
  }

  return (
    <>
      <PageHead
        title="Orders"
        sub="The Pancake-POS pipeline. Drag a card or use the stage menu; the rules below are enforced, not suggested."
        actions={
          <>
            <Segmented
              testId="orders-view" value={view} onChange={setView}
              options={[{ value: 'table', label: 'Table', icon: 'list' }, { value: 'kanban', label: 'Pipeline', icon: 'grid' }]}
            />
            <Button
              variant="primary" icon="plus" testId="orders-new"
              disabled={!mayEdit}
              title={mayEdit ? 'Create an order' : blockedReason(s, 'orders')}
              onClick={() => navigate('/commerce/orders', { new: '1' })}
            >
              New order
            </Button>
          </>
        }
      />

      <Disambig ws="commerce">
        <p><strong>Orders are what a human sold.</strong> A bot never changes an order stage — only a teammate here does.</p>
        <p>
          Pipeline rule: forward to any later stage, back exactly one step, or cancel.
          A completed or cancelled order is final.
        </p>
      </Disambig>

      <div className="toolbar">
        <Input value={q} onChange={setQ} placeholder="Search code or customer…" type="search" testId="orders-search" />
        <Select
          value={status} onChange={setStatus} testId="orders-status"
          options={[{ value: 'all' as const, label: 'All stages' }, ...STAGES.map((st) => ({ value: st, label: st }))]}
        />
        <span className="toolbar__spacer" />
        <span className="muted" style={{ fontSize: 12 }} data-testid="orders-summary">
          {num(rows.length)} of {num(s.orders.length)} · {peso(totals.shown)} shown · {peso(totals.value)} pipeline
        </span>
        <Button
          size="sm" icon="download" testId="orders-export"
          onClick={() => {
            const csv = toCsv(
              ['code', 'customer', 'channel', 'items', 'total', 'status', 'created'],
              rows.map((o) => [
                o.code,
                s.people.find((x) => x.id === o.personId)?.name ?? '',
                s.channels.find((x) => x.id === o.channelId)?.kind ?? '',
                String(o.items.reduce((a, i) => a + i.qty, 0)),
                String(orderTotal(o, s.products)),
                o.status,
                o.createdAt,
              ]),
            )
            downloadCsv('botvox-orders.csv', csv)
            toast(`Exported ${rows.length} orders to CSV.`, 'ok')
          }}
        >
          Export CSV
        </Button>
      </div>

      {view === 'table' ? (
        <Card flush>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <Th label="Code" k="code" sort={sort} onSort={onSort} />
                  <Th label="Customer" k="customer" sort={sort} onSort={onSort} />
                  <Th label="Channel" />
                  <Th label="Items" />
                  <Th label="Total" k="total" sort={sort} onSort={onSort} numeric />
                  <Th label="Stage" k="status" sort={sort} onSort={onSort} />
                  <Th label="Created" k="created" sort={sort} onSort={onSort} />
                  <Th label="" />
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={8} className="table__empty">No order matches that filter.</td></tr>
                ) : rows.map((o) => {
                  const p = s.people.find((x) => x.id === o.personId)
                  const ch = s.channels.find((x) => x.id === o.channelId)
                  return (
                    <tr key={o.id} data-testid={`order-row-${o.id}`}>
                      <td className="mono"><strong>{o.code}</strong></td>
                      <td>{p?.name ?? '—'}</td>
                      <td>{ch ? <span className="row"><ChannelIcon kind={ch.kind} size={13} />{ch.kind}</span> : '—'}</td>
                      <td className="num">{o.items.reduce((a, i) => a + i.qty, 0)}</td>
                      <td className="num">{peso(orderTotal(o, s.products))}</td>
                      <td>
                        <Select
                          value={o.status}
                          onChange={(v: OrderStatus) => move(o, v)}
                          testId={`order-stage-${o.id}`}
                          options={STAGES.map((st) => ({
                            value: st,
                            label: canMoveOrder(o.status, st) || st === o.status ? st : `${st} (blocked)`,
                          }))}
                        />
                      </td>
                      <td className="muted nowrap">{timeAgo(o.createdAt)}</td>
                      <td>
                        <Button size="sm" variant="ghost" icon="chevronRight" title={`Open ${o.code}`} testId={`order-open-${o.id}`}
                          onClick={() => navigate('/commerce/orders', { order: o.id })} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="kanban" data-testid="orders-kanban">
          {STAGES.map((st) => {
            const items = rows.filter((o) => o.status === st)
            return (
              <div
                key={st}
                className="kanban__col"
                data-dropping={dropCol === st}
                data-testid={`kanban-col-${st}`}
                onDragOver={(e) => { e.preventDefault(); setDropCol(st) }}
                onDragLeave={() => setDropCol((c) => (c === st ? null : c))}
                onDrop={(e) => {
                  e.preventDefault()
                  setDropCol(null)
                  const id = dragging ?? e.dataTransfer.getData('text/plain')
                  const o = s.orders.find((x) => x.id === id)
                  if (o) move(o, st)
                  setDragging(null)
                }}
              >
                <div className="kanban__head">
                  <span className="kanban__title">{st}</span>
                  <span className="spacer" />
                  <Chip tone={TONE[st]}>{items.length}</Chip>
                </div>
                <div className="kanban__body">
                  {items.map((o) => {
                    const p = s.people.find((x) => x.id === o.personId)
                    return (
                      <div key={`wrap-${o.id}`} className="kanban__cardwrap">
                      <button
                        key={o.id}
                        type="button"
                        className="kanban__card"
                        draggable
                        data-testid={`kanban-card-${o.id}`}
                        onDragStart={(e) => { setDragging(o.id); e.dataTransfer.setData('text/plain', o.id) }}
                        onDragEnd={() => setDragging(null)}
                        onClick={() => navigate('/commerce/orders', { order: o.id })}
                      >
                        <span className="kanban__card-top">
                          <Icon name="drag" size={13} />
                          <span className="kanban__code">{o.code}</span>
                          <span className="spacer" />
                          <span style={{ fontWeight: 700, fontSize: 12.5 }}>{peso(orderTotal(o, s.products))}</span>
                        </span>
                        <span style={{ display: 'block', fontSize: 12.5 }}>{p?.name ?? '—'}</span>
                        <span className="muted" style={{ fontSize: 11 }}>{o.items.reduce((a, i) => a + i.qty, 0)} items · {timeAgo(o.createdAt)}</span>
                      </button>
                      {/* Dragging is a mouse gesture. These do the same job with a tap, so the
                          pipeline is usable on a phone rather than decorative. */}
                      <span className="kanban__step">
                        <Button
                          size="sm" variant="ghost" icon="chevronLeft" title={`Move ${o.code} back one stage`}
                          testId={`kanban-back-${o.id}`}
                          disabled={!mayEdit || prevStage(o.status) === null}
                          onClick={() => { const t = prevStage(o.status); if (t) move(o, t) }}
                        />
                        <span className="muted" style={{ fontSize: 10.5, flex: 1, textAlign: 'center' }}>move stage</span>
                        <Button
                          size="sm" variant="ghost" icon="chevronRight" title={`Move ${o.code} forward one stage`}
                          testId={`kanban-fwd-${o.id}`}
                          disabled={!mayEdit || nextStage(o.status) === null}
                          onClick={() => { const t = nextStage(o.status); if (t) move(o, t) }}
                        />
                      </span>
                      </div>
                    )
                  })}
                  {items.length === 0 ? (
                    <span className="muted" style={{ fontSize: 11.5, padding: 8 }}>
                      Drop an order here, or step one across with the arrows on its card
                    </span>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {open ? <OrderDrawer order={open} onClose={() => navigate('/commerce/orders')} onMove={move} confirmAsk={confirm.ask} /> : null}
      {creating ? <NewOrderModal presetPerson={presetPerson} onClose={() => navigate('/commerce/orders')} /> : null}
      {confirm.node}
    </>
  )
}

function OrderDrawer({ order, onClose, onMove, confirmAsk }: {
  order: Order
  onClose: () => void
  onMove: (o: Order, to: OrderStatus) => void
  confirmAsk: (t: string, b: string, c: string, run: () => void) => void
}) {
  const s = useApp()
  const p = s.people.find((x) => x.id === order.personId)
  const ch = s.channels.find((x) => x.id === order.channelId)
  const [note, setNote] = useState(order.note)
  const [shipping, setShipping] = useState(String(order.shippingFee))
  const [discount, setDiscount] = useState(String(order.discount))

  return (
    <Drawer
      title={order.code}
      sub={`${p?.name ?? 'Unknown'} · ${ch?.kind ?? 'channel'} · ${dateStr(order.createdAt)}`}
      onClose={onClose}
      testId="order-drawer"
      footer={
        <>
          <Button
            variant="danger" icon="trash" testId="order-delete"
            onClick={() => confirmAsk('Delete this order?', `${order.code} will be removed. This cannot be undone.`, 'Delete order', () => {
              commerce.deleteOrder(order.id)
              toast(`${order.code} deleted`, 'ok')
              onClose()
            })}
          >
            Delete
          </Button>
          <span className="spacer" />
          <Button
            variant="primary" icon="check" testId="order-save"
            onClick={() => {
              commerce.updateOrder(order.id, {
                note,
                shippingFee: Math.max(0, Number(shipping) || 0),
                discount: Math.max(0, Number(discount) || 0),
              })
              toast('Order saved', 'ok')
            }}
          >
            Save changes
          </Button>
        </>
      }
    >
      <div>
        <div className="rail__sec-title">Stage</div>
        <div className="row row--wrap" style={{ gap: 5 }}>
          {STAGES.map((st) => (
            <Chip
              key={st}
              pressed={order.status === st}
              tone={order.status === st ? TONE[st] : undefined}
              testId={`order-move-${st}`}
              onClick={() => onMove(order, st)}
            >
              {st}
            </Chip>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 11.5, marginTop: 7 }}>
          {order.status === 'completed' || order.status === 'cancelled'
            ? 'This order is final — no further moves are allowed.'
            : `Allowed from "${order.status}": ${STAGES.filter((st) => canMoveOrder(order.status, st)).join(', ') || 'nothing'}.`}
        </p>
      </div>

      <div>
        <div className="rail__sec-title">Items</div>
        <table className="table">
          <thead><tr><th>Product</th><th className="num">Qty</th><th className="num">Unit</th><th className="num">Line</th></tr></thead>
          <tbody>
            {order.items.map((it, i) => {
              const prod = s.products.find((x) => x.id === it.productId)
              return (
                <tr key={`${it.productId}-${i}`}>
                  <td>{prod?.name ?? it.productId}</td>
                  <td className="num">{it.qty}</td>
                  <td className="num">{peso(it.unitPrice)}</td>
                  <td className="num">{peso(it.unitPrice * it.qty)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid--2" style={{ gap: 10 }}>
        <Field label="Shipping fee">
          <Input value={shipping} onChange={setShipping} type="number" testId="order-shipping" />
        </Field>
        <Field label="Discount">
          <Input value={discount} onChange={setDiscount} type="number" testId="order-discount" />
        </Field>
      </div>

      <dl className="kv-grid">
        <dt>Subtotal</dt><dd>{peso(orderSubtotal(order, s.products))}</dd>
        <dt>Shipping</dt><dd>{peso(Number(shipping) || 0)}</dd>
        <dt>Discount</dt><dd>−{peso(Number(discount) || 0)}</dd>
        <dt><strong>Total</strong></dt>
        <dd><strong>{peso(Math.max(0, orderSubtotal(order, s.products) + (Number(shipping) || 0) - (Number(discount) || 0)))}</strong></dd>
      </dl>

      <Field label="Order note">
        <Textarea value={note} onChange={setNote} rows={3} placeholder="Packing instructions, address notes…" testId="order-note" />
      </Field>

      {order.conversationId ? (
        <a className="disambig__cross" href={href('/commerce/conversations', { c: order.conversationId })} data-testid="order-open-thread">
          <Icon name="inbox" size={13} /> Open the conversation this was sold in <Icon name="arrowRight" size={13} />
        </a>
      ) : null}
    </Drawer>
  )
}

function NewOrderModal({ presetPerson, onClose }: { presetPerson: string; onClose: () => void }) {
  const s = useApp()
  const [personId, setPersonId] = useState(presetPerson || s.people[0]?.id || '')
  const [productId, setProductId] = useState(s.products[0]?.id ?? '')
  const [qty, setQty] = useState('1')
  const [items, setItems] = useState<Array<{ productId: string; qty: number; unitPrice: number }>>([])
  const [shipping, setShipping] = useState('120')
  const [discount, setDiscount] = useState('0')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')

  const person = s.people.find((p) => p.id === personId)
  const subtotal = items.reduce((a, i) => a + i.unitPrice * i.qty, 0)
  const total = Math.max(0, subtotal + (Number(shipping) || 0) - (Number(discount) || 0))

  const addItem = () => {
    const prod = s.products.find((p) => p.id === productId)
    const n = Number(qty)
    if (!prod) { setErr('Pick a product first.'); return }
    if (!Number.isFinite(n) || n < 1) { setErr('Quantity must be 1 or more.'); return }
    // Check the WHOLE cart, not just this line: 5 + 5 of a 7-stock item used to pass twice.
    const alreadyInCart = items.filter((i) => i.productId === prod.id).reduce((a, i) => a + i.qty, 0)
    if (alreadyInCart + n > prod.stock) {
      setErr(`Only ${prod.stock} of "${prod.name}" left in stock${alreadyInCart > 0 ? ` and ${alreadyInCart} are already in this order` : ''}.`)
      return
    }
    setErr('')
    setItems((xs) => [...xs, { productId: prod.id, qty: n, unitPrice: prod.price }])
    setQty('1')
  }

  const create = () => {
    if (!person) { setErr('Pick a customer.'); return }
    if (items.length === 0) { setErr('Add at least one item.'); return }
    commerce.createOrder({
      personId: person.id,
      channelId: person.channelId,
      items,
      shippingFee: Math.max(0, Number(shipping) || 0),
      discount: Math.max(0, Number(discount) || 0),
      note,
    })
    for (const it of items) commerce.adjustStock(it.productId, -it.qty)
    toast(`Order created for ${person.name} — stock reduced.`, 'ok')
    onClose()
  }

  return (
    <Modal
      title="New order"
      sub="Creating an order here also reduces product stock, exactly like the POS does."
      onClose={onClose}
      wide
      testId="new-order-modal"
      footer={
        <>
          <Button onClick={onClose} testId="new-order-cancel">Cancel</Button>
          <Button variant="primary" icon="check" onClick={create} testId="new-order-create">Create order</Button>
        </>
      }
    >
      <Field label="Customer">
        <Select
          value={personId} onChange={setPersonId} testId="new-order-person"
          options={s.people.map((p) => ({ value: p.id, label: `${p.name} · ${customerStats(p, s.orders, s.products).orderCount} orders` }))}
        />
      </Field>

      <div className="row" style={{ alignItems: 'flex-end', gap: 8 }}>
        <Field label="Product"><Select
          value={productId} onChange={setProductId} testId="new-order-product"
          options={s.products.filter((p) => p.active).map((p) => ({ value: p.id, label: `${p.name} · ${peso(p.price)} · ${p.stock} left` }))}
        /></Field>
        <div style={{ width: 90 }}>
          <Field label="Qty"><Input value={qty} onChange={setQty} type="number" min={1} testId="new-order-qty" /></Field>
        </div>
        <Button icon="plus" onClick={addItem} testId="new-order-add">Add</Button>
      </div>

      {err ? <p className="field__err" data-testid="new-order-error">{err}</p> : null}

      {items.length > 0 ? (
        <table className="table">
          <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Line</th><th /></tr></thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={`${it.productId}-${i}`}>
                <td>{s.products.find((p) => p.id === it.productId)?.name ?? it.productId}</td>
                <td className="num">{it.qty}</td>
                <td className="num">{peso(it.unitPrice * it.qty)}</td>
                <td>
                  <Button size="sm" variant="ghost" icon="x" title="Remove item" testId={`new-order-remove-${i}`}
                    onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>No items yet.</p>}

      <div className="grid grid--2" style={{ gap: 10 }}>
        <Field label="Shipping fee"><Input value={shipping} onChange={setShipping} type="number" testId="new-order-shipping" /></Field>
        <Field label="Discount"><Input value={discount} onChange={setDiscount} type="number" testId="new-order-discount" /></Field>
      </div>

      <Field label="Note"><Textarea value={note} onChange={setNote} rows={2} testId="new-order-note" /></Field>

      <dl className="kv-grid">
        <dt>Subtotal</dt><dd data-testid="new-order-subtotal">{peso(subtotal)}</dd>
        <dt><strong>Total</strong></dt><dd><strong data-testid="new-order-total">{peso(total)}</strong></dd>
      </dl>
    </Modal>
  )
}

export function toCsv(headers: string[], rows: string[][]): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
  return [headers.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n')
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

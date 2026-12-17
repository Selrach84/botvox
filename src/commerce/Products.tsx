import { useMemo, useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, Drawer, Field, Input, Modal, PageHead, Segmented, Select, Switch,
  Th, num, peso, toast, useConfirm, useSort,
} from '../ui/primitives'
import { commerce } from '../state/actions'
import { useApp } from '../state/store'
import { navigate, useLocation } from '../shell/router'
import { downloadCsv, toCsv } from './Orders'

export function Products() {
  const s = useApp()
  const loc = useLocation()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [stock, setStock] = useState<'all' | 'in' | 'out'>('all')
  const [view, setView] = useState<'table' | 'cards'>('table')
  const [creating, setCreating] = useState(false)
  const { sort, onSort } = useSort<'name' | 'sku' | 'price' | 'stock' | 'category'>('name', 1)
  const confirm = useConfirm()

  const categories = useMemo(() => Array.from(new Set(s.products.map((p) => p.category))).sort(), [s.products])

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    const f = s.products.filter((p) => {
      if (cat !== 'all' && p.category !== cat) return false
      if (stock === 'in' && p.stock === 0) return false
      if (stock === 'out' && p.stock > 0) return false
      if (!term) return true
      return p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term)
    })
    return [...f].sort((a, b) => {
      const k = sort.key
      const va = k === 'price' ? a.price : k === 'stock' ? a.stock : String(a[k]).toLowerCase()
      const vb = k === 'price' ? b.price : k === 'stock' ? b.stock : String(b[k]).toLowerCase()
      if (va < vb) return -sort.dir
      if (va > vb) return sort.dir
      return 0
    })
  }, [s.products, q, cat, stock, sort])

  const openId = loc.query.get('product')
  const open = openId ? s.products.find((p) => p.id === openId) ?? null : null
  const stockValue = s.products.reduce((a, p) => a + p.price * p.stock, 0)

  return (
    <>
      <PageHead
        title="Products"
        sub="The POS catalogue behind every order line. Stock here moves when an order is created."
        actions={
          <>
            <Segmented testId="products-view" value={view} onChange={setView}
              options={[{ value: 'table', label: 'Table', icon: 'list' }, { value: 'cards', label: 'Cards', icon: 'grid' }]} />
            <Button variant="primary" icon="plus" testId="products-new" onClick={() => setCreating(true)}>Add product</Button>
          </>
        }
      />

      <Disambig ws="commerce">
        <p><strong>Products belong to Commerce only.</strong> A bot flow can mention a product, but stock is changed here or by an order.</p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Card><div className="stat"><div className="stat__label"><Icon name="product" size={13} />Catalogue</div><div className="stat__value">{num(s.products.length)}</div><div className="stat__foot">{s.products.filter((p) => p.active).length} active</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="box" size={13} />Units in stock</div><div className="stat__value">{num(s.products.reduce((a, p) => a + p.stock, 0))}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="wallet" size={13} />Stock value</div><div className="stat__value">{peso(stockValue)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="warning" size={13} />Out of stock</div><div className="stat__value">{num(s.products.filter((p) => p.stock === 0).length)}</div></div></Card>
      </div>

      <div className="toolbar">
        <Input value={q} onChange={setQ} placeholder="Search name or SKU…" type="search" testId="products-search" />
        <Select value={cat} onChange={setCat} testId="products-category"
          options={[{ value: 'all', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]} />
        <Select value={stock} onChange={setStock} testId="products-stock"
          options={[{ value: 'all' as const, label: 'Any stock' }, { value: 'in' as const, label: 'In stock' }, { value: 'out' as const, label: 'Out of stock' }]} />
        <span className="toolbar__spacer" />
        <span className="muted" style={{ fontSize: 12 }} data-testid="products-count">{num(rows.length)} shown</span>
        <Button size="sm" icon="download" testId="products-export" onClick={() => {
          downloadCsv('botvox-products.csv', toCsv(['sku', 'name', 'category', 'price', 'stock', 'active'],
            rows.map((p) => [p.sku, p.name, p.category, String(p.price), String(p.stock), String(p.active)])))
          toast(`Exported ${rows.length} products.`, 'ok')
        }}>Export CSV</Button>
      </div>

      {view === 'table' ? (
        <Card flush>
          <div className="table-wrap">
            <table className="table">
              <thead><tr>
                <Th label="SKU" k="sku" sort={sort} onSort={onSort} />
                <Th label="Product" k="name" sort={sort} onSort={onSort} />
                <Th label="Category" k="category" sort={sort} onSort={onSort} />
                <Th label="Price" k="price" sort={sort} onSort={onSort} numeric />
                <Th label="Stock" k="stock" sort={sort} onSort={onSort} numeric />
                <Th label="Adjust" />
                <Th label="Active" />
                <Th label="" />
              </tr></thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={8} className="table__empty">Nothing matches.</td></tr> : rows.map((p) => (
                  <tr key={p.id} data-testid={`product-row-${p.id}`}>
                    <td className="mono muted">{p.sku}</td>
                    <td><strong>{p.name}</strong></td>
                    <td><Chip>{p.category}</Chip></td>
                    <td className="num">{peso(p.price)}</td>
                    <td className="num">
                      <Chip tone={p.stock === 0 ? 'bad' : p.stock < 4 ? 'warn' : 'ok'}>{p.stock}</Chip>
                    </td>
                    <td>
                      <span className="row" style={{ gap: 4 }}>
                        <Button size="sm" variant="ghost" icon="minus" title="Decrease stock" testId={`product-dec-${p.id}`}
                          onClick={() => { commerce.adjustStock(p.id, -1); toast(`${p.name}: stock −1`) }} />
                        <Button size="sm" variant="ghost" icon="plus" title="Increase stock" testId={`product-inc-${p.id}`}
                          onClick={() => { commerce.adjustStock(p.id, 1); toast(`${p.name}: stock +1`) }} />
                      </span>
                    </td>
                    <td>
                      <Switch checked={p.active} testId={`product-active-${p.id}`}
                        onChange={(v) => { commerce.updateProduct(p.id, { active: v }); toast(`${p.name} ${v ? 'activated' : 'hidden'}`) }} />
                    </td>
                    <td>
                      <Button size="sm" variant="ghost" icon="chevronRight" title={`Open ${p.name}`} testId={`product-open-${p.id}`}
                        onClick={() => navigate('/commerce/products', { product: p.id })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid--4" data-testid="products-cards">
          {rows.map((p) => (
            <Card key={p.id}>
              <div style={{ height: 70, borderRadius: 8, marginBottom: 10, background: `linear-gradient(135deg, hsl(${p.hue} 60% 46%), hsl(${(p.hue + 50) % 360} 60% 36%))` }} />
              <div style={{ fontWeight: 650, fontSize: 13.5 }}>{p.name}</div>
              <div className="muted mono" style={{ fontSize: 11.5 }}>{p.sku}</div>
              <div className="row" style={{ marginTop: 8 }}>
                <strong>{peso(p.price)}</strong>
                <span className="spacer" />
                <Chip tone={p.stock === 0 ? 'bad' : 'ok'}>{p.stock} left</Chip>
              </div>
              <Button size="sm" block icon="edit" testId={`product-card-open-${p.id}`} onClick={() => navigate('/commerce/products', { product: p.id })}>Edit</Button>
            </Card>
          ))}
        </div>
      )}

      {open ? (
        <ProductDrawer
          key={open.id}
          id={open.id}
          onClose={() => navigate('/commerce/products')}
          onDelete={() => confirm.ask('Delete product?', `${open.name} will be removed from the catalogue.`, 'Delete', () => {
            commerce.deleteProduct(open.id); toast('Product deleted', 'ok'); navigate('/commerce/products')
          })}
        />
      ) : null}
      {creating ? <NewProductModal onClose={() => setCreating(false)} /> : null}
      {confirm.node}
    </>
  )
}

function ProductDrawer({ id, onClose, onDelete }: { id: string; onClose: () => void; onDelete: () => void }) {
  const s = useApp()
  const p = s.products.find((x) => x.id === id)
  const [name, setName] = useState(p?.name ?? '')
  const [sku, setSku] = useState(p?.sku ?? '')
  const [category, setCategory] = useState(p?.category ?? '')
  const [price, setPrice] = useState(String(p?.price ?? 0))
  const [stock, setStock] = useState(String(p?.stock ?? 0))
  const [err, setErr] = useState('')
  if (!p) return null

  const sold = s.orders.filter((o) => o.items.some((i) => i.productId === p.id))

  return (
    <Drawer
      title={p.name}
      sub={`${p.sku} · ${p.category}`}
      onClose={onClose}
      testId="product-drawer"
      footer={
        <>
          <Button variant="danger" icon="trash" onClick={onDelete} testId="product-delete">Delete</Button>
          <span className="spacer" />
          <Button variant="primary" icon="check" testId="product-save" onClick={() => {
            if (!name.trim()) { setErr('Name cannot be empty.'); return }
            const pr = Number(price); const st = Number(stock)
            if (!Number.isFinite(pr) || pr < 0) { setErr('Price must be zero or more.'); return }
            if (!Number.isFinite(st) || st < 0) { setErr('Stock must be zero or more.'); return }
            setErr('')
            commerce.updateProduct(p.id, { name: name.trim(), sku: sku.trim(), category: category.trim() || 'Uncategorised', price: pr, stock: st })
            toast('Product saved', 'ok')
          }}>Save</Button>
        </>
      }
    >
      <Field label="Name" error={err && !name.trim() ? err : undefined}><Input value={name} onChange={setName} testId="product-name" /></Field>
      <Field label="SKU"><Input value={sku} onChange={setSku} testId="product-sku" /></Field>
      <Field label="Category"><Input value={category} onChange={setCategory} testId="product-category" /></Field>
      <div className="grid grid--2" style={{ gap: 10 }}>
        <Field label="Price (PHP)"><Input value={price} onChange={setPrice} type="number" testId="product-price" /></Field>
        <Field label="Stock"><Input value={stock} onChange={setStock} type="number" testId="product-stock" /></Field>
      </div>
      {err ? <p className="field__err">{err}</p> : null}
      <div>
        <div className="rail__sec-title">Sold in {sold.length} orders</div>
        {sold.slice(0, 6).map((o) => (
          <div key={o.id} className="row" style={{ fontSize: 12.5, padding: '3px 0' }}>
            <span className="mono">{o.code}</span><span className="spacer" /><Chip>{o.status}</Chip>
          </div>
        ))}
        {sold.length === 0 ? <p className="muted" style={{ margin: 0, fontSize: 12 }}>Never ordered yet.</p> : null}
      </div>
    </Drawer>
  )
}

function NewProductModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [category, setCategory] = useState('')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('1')
  const [err, setErr] = useState('')
  return (
    <Modal
      title="Add product" onClose={onClose} testId="new-product-modal"
      footer={<>
        <Button onClick={onClose} testId="new-product-cancel">Cancel</Button>
        <Button variant="primary" icon="check" testId="new-product-create" onClick={() => {
          if (!name.trim()) { setErr('Give the product a name.'); return }
          const pr = Number(price)
          if (!Number.isFinite(pr) || pr <= 0) { setErr('Price must be greater than zero.'); return }
          commerce.createProduct({
            name: name.trim(),
            sku: sku.trim() || `MT-${Math.floor(Math.random() * 9000 + 1000)}`,
            category: category.trim() || 'Uncategorised',
            price: pr,
            stock: Math.max(0, Number(stock) || 0),
            hue: Math.floor(Math.random() * 360),
            active: true,
          })
          toast(`"${name.trim()}" added to the catalogue.`, 'ok')
          onClose()
        }}>Add product</Button>
      </>}
    >
      <Field label="Name"><Input value={name} onChange={setName} placeholder="Vintage Levi 501 Denim" testId="new-product-name" /></Field>
      <Field label="SKU" hint="Left blank, one is generated."><Input value={sku} onChange={setSku} testId="new-product-sku" /></Field>
      <Field label="Category"><Input value={category} onChange={setCategory} placeholder="Denim" testId="new-product-category" /></Field>
      <div className="grid grid--2" style={{ gap: 10 }}>
        <Field label="Price (PHP)"><Input value={price} onChange={setPrice} type="number" testId="new-product-price" /></Field>
        <Field label="Stock"><Input value={stock} onChange={setStock} type="number" testId="new-product-stock" /></Field>
      </div>
      {err ? <p className="field__err" data-testid="new-product-error">{err}</p> : null}
    </Modal>
  )
}

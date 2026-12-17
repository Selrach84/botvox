import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode, ChangeEvent } from 'react'
import { Icon, type IconName } from './icons'
import { getFormat } from '../state/store'
import type { Workspace } from '../state/types'

// ---------------------------------------------------------------- format

/**
 * Money, numbers and dates follow the currency and locale chosen in Commerce settings.
 * Plain functions rather than hooks because they are called inside render from dozens of
 * places; they read the current snapshot, and every caller re-renders when it changes.
 */
export const money = (n: number): string => {
  const f = getFormat()
  return `${f.symbol}${Math.round(n).toLocaleString(f.locale)}`
}

/** Kept under the old name so every call site reads the same. It is currency-aware now. */
export const peso = money

export const num = (n: number): string => n.toLocaleString(getFormat().locale)

export const pct = (a: number, b: number): string => (b === 0 ? '0%' : `${Math.round((a / b) * 100)}%`)

export function timeAgo(iso: string): string {
  const diff = Date.now() - Date.parse(iso)
  if (Number.isNaN(diff)) return '—'
  if (diff < 0) {
    const d = Math.abs(diff)
    if (d < 36e5) return `in ${Math.round(d / 6e4)}m`
    if (d < 864e5) return `in ${Math.round(d / 36e5)}h`
    return `in ${Math.round(d / 864e5)}d`
  }
  if (diff < 6e4) return 'just now'
  if (diff < 36e5) return `${Math.round(diff / 6e4)}m ago`
  if (diff < 864e5) return `${Math.round(diff / 36e5)}h ago`
  if (diff < 6048e5) return `${Math.round(diff / 864e5)}d ago`
  return new Date(iso).toLocaleDateString(getFormat().locale, { month: 'short', day: 'numeric' })
}

export const dateStr = (iso: string): string =>
  new Date(iso).toLocaleDateString(getFormat().locale, { year: 'numeric', month: 'short', day: 'numeric' })

export const clockStr = (iso: string): string =>
  new Date(iso).toLocaleTimeString(getFormat().locale, { hour: '2-digit', minute: '2-digit' })

/**
 * A value for `<input type="datetime-local">`. Slicing an ISO string gives UTC, so an
 * edited schedule drifted by the local offset every time it was re-saved.
 */
export const localDateTimeValue = (d: Date | string): string => {
  const x = typeof d === 'string' ? new Date(d) : d
  const p = (n: number) => String(n).padStart(2, '0')
  return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}T${p(x.getHours())}:${p(x.getMinutes())}`
}

export const initials = (name: string): string =>
  name.split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || '?'

// ---------------------------------------------------------------- buttons

type BtnVariant = 'default' | 'primary' | 'ghost' | 'danger'

export function Button({
  children, onClick, variant = 'default', size, icon, iconRight, disabled, type = 'button',
  title, block, testId, ariaPressed,
}: {
  children?: ReactNode
  onClick?: () => void
  variant?: BtnVariant
  size?: 'sm'
  icon?: IconName
  iconRight?: IconName
  disabled?: boolean
  type?: 'button' | 'submit'
  title?: string
  block?: boolean
  testId?: string
  ariaPressed?: boolean
}) {
  const cls = [
    'btn',
    variant !== 'default' ? `btn--${variant}` : '',
    size === 'sm' ? 'btn--sm' : '',
    !children ? 'btn--icon' : '',
    block ? 'btn--block' : '',
  ].filter(Boolean).join(' ')
  return (
    <button
      type={type}
      className={cls}
      onClick={onClick}
      disabled={disabled}
      title={title ?? (typeof children === 'string' ? children : undefined)}
      data-testid={testId}
      {...(ariaPressed === undefined ? {} : { 'aria-pressed': ariaPressed })}
      {...(!children && title ? { 'aria-label': title } : {})}
    >
      {icon ? <Icon name={icon} size={size === 'sm' ? 13 : 15} /> : null}
      {children}
      {iconRight ? <Icon name={iconRight} size={size === 'sm' ? 13 : 15} /> : null}
    </button>
  )
}

// ---------------------------------------------------------------- fields

export function Field({ label, hint, error, children, htmlFor }: {
  label?: string; hint?: string; error?: string; children: ReactNode; htmlFor?: string
}) {
  return (
    <div className="field">
      {label ? <label className="field__label" htmlFor={htmlFor}>{label}</label> : null}
      {children}
      {error ? <span className="field__err">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
    </div>
  )
}

export function Input({ value, onChange, placeholder, type = 'text', id, invalid, disabled, testId, onEnter, min, max }: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: 'text' | 'number' | 'email' | 'tel' | 'date' | 'time' | 'datetime-local' | 'search'
  id?: string
  invalid?: boolean
  disabled?: boolean
  testId?: string
  onEnter?: () => void
  min?: number
  max?: number
}) {
  return (
    <input
      className="input"
      id={id}
      type={type}
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      data-testid={testId}
      aria-invalid={invalid ? 'true' : undefined}
      min={min}
      max={max}
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      onKeyDown={onEnter ? (e) => { if (e.key === 'Enter') { e.preventDefault(); onEnter() } } : undefined}
    />
  )
}

export function Textarea({ value, onChange, placeholder, rows, id, testId, onSubmitKey }: {
  value: string; onChange: (v: string) => void; placeholder?: string; rows?: number
  id?: string; testId?: string; onSubmitKey?: () => void
}) {
  return (
    <textarea
      className="textarea"
      id={id}
      rows={rows}
      value={value}
      placeholder={placeholder}
      data-testid={testId}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onSubmitKey ? (e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onSubmitKey() }
      } : undefined}
    />
  )
}

export function Select<T extends string>({ value, onChange, options, id, testId, disabled }: {
  value: T
  onChange: (v: T) => void
  options: Array<{ value: T; label: string }>
  id?: string
  testId?: string
  disabled?: boolean
}) {
  return (
    <span className="select-wrap">
      <select
        className="select"
        id={id}
        value={value}
        disabled={disabled}
        data-testid={testId}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <Icon name="chevronDown" size={14} className="select-wrap__caret" />
    </span>
  )
}

export function Switch({ checked, onChange, label, sub, testId }: {
  checked: boolean; onChange: (v: boolean) => void; label?: string; sub?: string; testId?: string
}) {
  return (
    <button
      type="button"
      className="switch"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      onClick={() => onChange(!checked)}
    >
      <span className="switch__track"><span className="switch__thumb" /></span>
      {label ? <span className="switch__text">{label}{sub ? <span className="switch__sub">{sub}</span> : null}</span> : null}
    </button>
  )
}

export function Chip({ children, tone, dot, onClick, pressed, title, testId }: {
  children: ReactNode
  tone?: 'ok' | 'warn' | 'bad' | 'info' | 'accent' | 'commerce' | 'automation'
  dot?: boolean
  onClick?: () => void
  pressed?: boolean
  title?: string
  testId?: string
}) {
  const lineage = tone === 'commerce' || tone === 'automation'
  const cls = ['chip', dot ? 'chip--dot' : '', lineage ? `chip--${tone}` : ''].filter(Boolean).join(' ')
  const props = { className: cls, title, 'data-testid': testId, ...(lineage ? {} : { 'data-tone': tone }) }
  if (onClick) {
    return <button type="button" {...props} aria-pressed={pressed} onClick={onClick}>{children}</button>
  }
  return <span {...props}>{children}</span>
}

// ---------------------------------------------------------------- surfaces

export function Card({ title, sub, actions, children, flush, icon }: {
  title?: string; sub?: string; actions?: ReactNode; children: ReactNode; flush?: boolean; icon?: IconName
}) {
  return (
    <section className="card">
      {title ? (
        <header className="card__head">
          {icon ? <Icon name={icon} size={16} /> : null}
          <div>
            <div className="card__title">{title}</div>
            {sub ? <div className="card__sub">{sub}</div> : null}
          </div>
          <div className="card__spacer" />
          {actions}
        </header>
      ) : null}
      <div className={flush ? 'card__body card__body--flush' : 'card__body'}>{children}</div>
    </section>
  )
}

export function Stat({ label, value, delta, foot, icon }: {
  label: string; value: string; delta?: { dir: 'up' | 'down'; text: string }; foot?: string; icon?: IconName
}) {
  return (
    <section className="card">
      <div className="stat">
        <div className="stat__label">{icon ? <Icon name={icon} size={13} /> : null}{label}</div>
        <div className="stat__value">{value}</div>
        {(delta || foot) ? (
          <div className="stat__foot">
            {delta ? (
              <span className="stat__delta" data-dir={delta.dir}>
                <Icon name={delta.dir === 'up' ? 'chevronUp' : 'chevronDown'} size={12} />{delta.text}
              </span>
            ) : null}
            {foot ? <span>{foot}</span> : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}

export function Avatar({ name, hue, size = 'md' }: { name: string; hue: number; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      className={`avatar${size === 'sm' ? ' avatar--sm' : size === 'lg' ? ' avatar--lg' : ''}`}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 62% 48%), hsl(${(hue + 42) % 360} 62% 40%))` }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

export function Tabs<T extends string>({ tabs, active, onChange, idPrefix = 'tab' }: {
  tabs: Array<{ id: T; label: string }>; active: T; onChange: (id: T) => void; idPrefix?: string
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`${idPrefix}-${t.id}`}
          className="tabs__btn"
          aria-selected={active === t.id}
          data-testid={`${idPrefix}-${t.id}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

export function Segmented<T extends string>({ options, value, onChange, testId }: {
  options: Array<{ value: T; label: string; icon?: IconName }>; value: T; onChange: (v: T) => void; testId?: string
}) {
  return (
    <div className="seg" data-testid={testId}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="seg__btn"
          aria-pressed={value === o.value}
          data-testid={testId ? `${testId}-${o.value}` : undefined}
          onClick={() => onChange(o.value)}
        >
          {o.icon ? <Icon name={o.icon} size={13} /> : null}{o.label}
        </button>
      ))}
    </div>
  )
}

export function EmptyState({ icon = 'inbox', title, body, action }: {
  icon?: IconName; title: string; body?: string; action?: ReactNode
}) {
  return (
    <div className="empty">
      <div className="empty__ico"><Icon name={icon} size={34} /></div>
      <div className="empty__title">{title}</div>
      {body ? <p className="empty__body">{body}</p> : null}
      {action}
    </div>
  )
}

export function Bar({ value, max, tone }: { value: number; max: number; tone?: string }) {
  const w = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100))
  return (
    <div className="bar" role="presentation">
      <div className="bar__fill" style={{ width: `${w}%`, ...(tone ? { background: tone } : {}) }} />
    </div>
  )
}

// ---------------------------------------------------------------- overlays

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Dialog behaviour: close on Escape or scrim click, move focus in on open, TRAP Tab inside
 * while open, and hand focus back to whatever opened it on close.
 *
 * Escape is handled on the capture phase and stopped, so two stacked dialogs close one at a
 * time instead of both vanishing on a single press.
 */
function useDismiss(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const onKey = (e: KeyboardEvent) => {
      const box = ref.current
      if (!box) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); return }
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }

    document.addEventListener('keydown', onKey, true)
    ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => {
      document.removeEventListener('keydown', onKey, true)
      opener?.focus?.()
    }
  }, [onClose])
  return ref
}

export function Modal({ title, sub, onClose, children, footer, wide, testId }: {
  title: string; sub?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; testId?: string
}) {
  const ref = useDismiss(onClose)
  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={wide ? 'modal modal--wide' : 'modal'} role="dialog" aria-modal="true" aria-label={title} ref={ref} data-testid={testId}>
        <header className="modal__head">
          <div style={{ minWidth: 0 }}>
            <h2 className="modal__title">{title}</h2>
            {sub ? <div className="modal__sub">{sub}</div> : null}
          </div>
          <div className="card__spacer" />
          <Button variant="ghost" size="sm" icon="x" title="Close" onClick={onClose} testId="modal-close" />
        </header>
        <div className="modal__body">{children}</div>
        {footer ? <footer className="modal__foot">{footer}</footer> : null}
      </div>
    </div>
  )
}

export function Drawer({ title, sub, onClose, children, footer, testId }: {
  title: string; sub?: string; onClose: () => void; children: ReactNode; footer?: ReactNode; testId?: string
}) {
  const ref = useDismiss(onClose)
  return (
    <>
      <div className="drawer-scrim" onMouseDown={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title} ref={ref} data-testid={testId}>
        <header className="drawer__head">
          <div style={{ minWidth: 0 }}>
            <h2 className="modal__title">{title}</h2>
            {sub ? <div className="modal__sub">{sub}</div> : null}
          </div>
          <div className="card__spacer" />
          <Button variant="ghost" size="sm" icon="x" title="Close" onClick={onClose} testId="drawer-close" />
        </header>
        <div className="drawer__body">{children}</div>
        {footer ? <footer className="drawer__foot">{footer}</footer> : null}
      </aside>
    </>
  )
}

// ---------------------------------------------------------------- toasts

export interface Toast { id: number; text: string; tone?: 'ok' | 'bad' | 'warn'; action?: { label: string; run: () => void } }

let toasts: Toast[] = []
let toastSeq = 0
const toastListeners = new Set<() => void>()
const emitToasts = () => { for (const l of Array.from(toastListeners)) l() }

export function toast(text: string, tone?: Toast['tone'], action?: Toast['action']): void {
  toastSeq += 1
  const id = toastSeq
  toasts = [...toasts, { id, text, tone, action }]
  emitToasts()
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id)
    emitToasts()
  }, 4200)
}

export function ToastHost() {
  const list = useSyncExternalStore(
    (l) => { toastListeners.add(l); return () => { toastListeners.delete(l) } },
    () => toasts,
    () => toasts,
  )
  if (list.length === 0) return null
  return (
    <div className="toasts" aria-live="polite" data-testid="toasts">
      {list.map((t) => (
        <div key={t.id} className="toast" data-tone={t.tone}>
          <Icon name={t.tone === 'bad' ? 'warning' : t.tone === 'warn' ? 'info' : 'check'} size={15} />
          <span className="toast__txt">{t.text}</span>
          {t.action ? (
            <button type="button" className="toast__action" onClick={() => { t.action?.run(); toasts = toasts.filter((x) => x.id !== t.id); emitToasts() }}>
              {t.action.label}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- confirm

export function useConfirm() {
  const [req, setReq] = useState<{ title: string; body: string; confirmLabel: string; run: () => void } | null>(null)
  const ask = (title: string, body: string, confirmLabel: string, run: () => void) =>
    setReq({ title, body, confirmLabel, run })
  const node = req ? (
    <Modal
      title={req.title}
      onClose={() => setReq(null)}
      testId="confirm-dialog"
      footer={
        <>
          <Button onClick={() => setReq(null)} testId="confirm-cancel">Cancel</Button>
          <Button variant="danger" testId="confirm-ok" onClick={() => { req.run(); setReq(null) }}>{req.confirmLabel}</Button>
        </>
      }
    >
      <p style={{ margin: 0, color: 'var(--fg-1)' }}>{req.body}</p>
    </Modal>
  ) : null
  return { ask, node }
}

// ---------------------------------------------------------------- distinction

/**
 * The anti-confusion note. Every screen whose feature also exists in the OTHER workspace
 * renders one of these, saying what this screen is and linking to its sibling.
 */
export function Disambig({ ws, children, crossTo }: {
  ws: Workspace
  children: ReactNode
  crossTo?: { label: string; href: string; to: Workspace }
}) {
  return (
    <div className="disambig" data-testid="disambig">
      <span className="disambig__ico"><Icon name={ws === 'commerce' ? 'commerce' : 'automation'} size={17} /></span>
      <div className="disambig__body">
        {children}
        {crossTo ? (
          <a className="disambig__cross" href={crossTo.href} data-to={crossTo.to} data-testid="disambig-cross">
            <Icon name="swap" size={13} />
            {crossTo.label}
            <Icon name="arrowRight" size={13} />
          </a>
        ) : null}
      </div>
    </div>
  )
}

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <header className="page__head">
      <div className="page__head-txt">
        <h1 className="page__h1">{title}</h1>
        {sub ? <p className="page__sub">{sub}</p> : null}
      </div>
      {actions ? <div className="page__actions">{actions}</div> : null}
    </header>
  )
}

/** Sortable table header cell. */
export function Th<K extends string>({ label, k, sort, onSort, numeric }: {
  label: string; k?: K; sort?: { key: K; dir: 1 | -1 }; onSort?: (k: K) => void; numeric?: boolean
}) {
  if (!k || !onSort) return <th className={numeric ? 'num' : undefined}>{label}</th>
  const active = sort?.key === k
  return (
    <th className={numeric ? 'num' : undefined}>
      <button type="button" onClick={() => onSort(k)} data-testid={`sort-${k}`} aria-label={`Sort by ${label}`}>
        {label}
        {active ? <Icon name={sort.dir === 1 ? 'chevronUp' : 'chevronDown'} size={12} /> : null}
      </button>
    </th>
  )
}

export function useSort<K extends string>(initial: K, initialDir: 1 | -1 = -1) {
  const [sort, setSort] = useState<{ key: K; dir: 1 | -1 }>({ key: initial, dir: initialDir })
  const onSort = (k: K) => setSort((s) => (s.key === k ? { key: k, dir: (s.dir * -1) as 1 | -1 } : { key: k, dir: -1 }))
  return { sort, onSort }
}

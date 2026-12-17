import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../ui/icons'
import { Avatar } from '../ui/primitives'
import { ROUTES, WORKSPACES, type RouteDef } from './routes'
import { navigate } from './router'
import { useApp } from '../state/store'
import type { Workspace } from '../state/types'

interface Entry {
  key: string
  ws: Workspace | null
  group: string
  title: string
  desc: string
  icon?: RouteDef['icon']
  avatar?: { name: string; hue: number }
  run: () => void
}

/**
 * Cmd-K. Every result carries its workspace badge and a one-line description, because the
 * palette is exactly where a user is most likely to pick the WRONG half of the app: typing
 * "broadcast" must not return one ambiguous row, it must return two labelled ones.
 */
export function CommandPalette({ onClose, extraActions }: {
  onClose: () => void
  extraActions: Array<{ title: string; desc: string; icon: RouteDef['icon']; run: () => void }>
}) {
  const s = useApp()
  const [q, setQ] = useState('')
  const [cursor, setCursor] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const entries = useMemo<Entry[]>(() => {
    const out: Entry[] = []

    for (const r of ROUTES) {
      out.push({
        key: `route:${r.id}`,
        ws: r.ws,
        group: `${WORKSPACES[r.ws].label} \u00b7 screens`,
        title: r.label,
        desc: r.blurb,
        icon: r.icon,
        run: () => navigate(r.path),
      })
    }

    for (const a of extraActions) {
      out.push({ key: `act:${a.title}`, ws: null, group: 'Actions', title: a.title, desc: a.desc, icon: a.icon, run: a.run })
    }

    const term = q.trim().toLowerCase()
    if (term.length >= 2) {
      for (const c of s.conversations.slice(0, 200)) {
        const p = s.people.find((x) => x.id === c.personId)
        if (!p || !p.name.toLowerCase().includes(term)) continue
        out.push({
          key: `conv:${c.id}`, ws: 'commerce', group: 'Commerce \u00b7 conversations',
          title: p.name,
          desc: `${c.drivenBy === 'bot' ? 'Bot-driven thread' : 'Human thread'} \u00b7 ${c.messages.length} messages`,
          avatar: { name: p.name, hue: p.avatarHue },
          run: () => navigate('/commerce/conversations', { c: c.id }),
        })
      }
      for (const o of s.orders) {
        if (!o.code.toLowerCase().includes(term)) continue
        const p = s.people.find((x) => x.id === o.personId)
        out.push({
          key: `order:${o.id}`, ws: 'commerce', group: 'Commerce \u00b7 orders',
          title: o.code, desc: `${p?.name ?? 'Unknown'} \u00b7 ${o.status}`, icon: 'orders',
          run: () => navigate('/commerce/orders', { order: o.id }),
        })
      }
      for (const pd of s.products) {
        if (!pd.name.toLowerCase().includes(term) && !pd.sku.toLowerCase().includes(term)) continue
        out.push({
          key: `prod:${pd.id}`, ws: 'commerce', group: 'Commerce \u00b7 products',
          title: pd.name, desc: `${pd.sku} \u00b7 ${pd.stock} in stock`, icon: 'product',
          run: () => navigate('/commerce/products', { product: pd.id }),
        })
      }
      for (const f of s.flows) {
        if (!f.name.toLowerCase().includes(term)) continue
        out.push({
          key: `flow:${f.id}`, ws: 'automation', group: 'Automation \u00b7 flows',
          title: f.name, desc: `${f.status} \u00b7 ${f.nodes.length} nodes`, icon: 'flow',
          run: () => navigate('/automation/flows', { flow: f.id }),
        })
      }
      for (const t of s.triggers) {
        if (!t.keyword.toLowerCase().includes(term)) continue
        out.push({
          key: `trig:${t.id}`, ws: 'automation', group: 'Automation \u00b7 triggers (direct messages)',
          title: t.keyword, desc: `Direct-message keyword \u00b7 ${t.matchType} \u00b7 ${t.enabled ? 'enabled' : 'off'}`, icon: 'trigger',
          run: () => navigate('/automation/triggers', { trigger: t.id }),
        })
      }
      // The SAME word can drive a comment rule and a DM trigger. Both must surface, each
      // saying which engine it is, or the palette steers the user to the wrong one.
      for (const c of s.commentRules) {
        if (!c.keyword.toLowerCase().includes(term)) continue
        const post = s.posts.find((p) => p.id === c.postId)
        out.push({
          key: `crule:${c.id}`, ws: 'automation', group: 'Automation \u00b7 comment rules (post comments)',
          title: c.keyword,
          desc: `Post-comment keyword \u00b7 ${post ? post.text.slice(0, 40) : 'post missing'} \u00b7 ${c.enabled ? 'enabled' : 'off'}`,
          icon: 'comment',
          run: () => navigate('/automation/comment-rules', { post: c.postId }),
        })
      }
      // A person is a Customer in one half and a Subscriber in the other. Offer both,
      // badged, instead of only their conversation.
      for (const p of s.people) {
        if (!p.name.toLowerCase().includes(term)) continue
        out.push({
          key: `cust:${p.id}`, ws: 'commerce', group: 'Commerce \u00b7 customers',
          title: p.name, desc: `Customer record \u00b7 CRM spend, orders, tags and notes`,
          avatar: { name: p.name, hue: p.avatarHue },
          run: () => navigate('/commerce/customers', { person: p.id }),
        })
        if (p.automation.subscribed) {
          out.push({
            key: `sub:${p.id}`, ws: 'automation', group: 'Automation \u00b7 subscribers',
            title: p.name, desc: 'Subscriber record \u00b7 bot labels, custom fields, window state',
            avatar: { name: p.name, hue: p.avatarHue },
            run: () => navigate('/automation/subscribers', { person: p.id }),
          })
        }
      }
    }
    return out
  }, [q, s, extraActions])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return entries.filter((e) => e.key.startsWith('route:') || e.key.startsWith('act:'))
    const scored = entries
      .map((e) => {
        const t = e.title.toLowerCase()
        const d = e.desc.toLowerCase()
        let score = 0
        if (t === term) score = 100
        else if (t.startsWith(term)) score = 80
        else if (t.includes(term)) score = 60
        else if (d.includes(term)) score = 30
        return { e, score }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
    return scored.map((x) => x.e).slice(0, 40)
  }, [entries, q])

  useEffect(() => { setCursor(0) }, [q])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { ev.preventDefault(); onClose(); return }
      if (ev.key === 'ArrowDown') { ev.preventDefault(); setCursor((c) => Math.min(filtered.length - 1, c + 1)) }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); setCursor((c) => Math.max(0, c - 1)) }
      if (ev.key === 'Enter') {
        ev.preventDefault()
        const hit = filtered[cursor]
        if (hit) { hit.run(); onClose() }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [filtered, cursor, onClose])

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  const groups: Array<{ group: string; items: Entry[] }> = []
  for (const e of filtered) {
    const last = groups[groups.length - 1]
    if (last && last.group === e.group) last.items.push(e)
    else groups.push({ group: e.group, items: [e] })
  }

  let flat = -1
  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette" data-testid="palette">
        <div className="palette__input-row">
          <Icon name="search" size={18} />
          <input
            className="palette__input"
            placeholder="Jump to a screen, order, product, flow or keyword…"
            value={q}
            autoFocus
            data-testid="palette-input"
            onChange={(e) => setQ(e.target.value)}
          />
          <kbd style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-2)' }}>esc</kbd>
        </div>
        <div className="palette__list" ref={listRef}>
          {filtered.length === 0 ? (
            <div className="palette__empty">Nothing matches “{q}”.</div>
          ) : groups.map((g) => (
            <div key={g.group}>
              <div className="palette__group">{g.group}</div>
              {g.items.map((e) => {
                flat += 1
                const i = flat
                return (
                  <button
                    key={e.key}
                    type="button"
                    className="palette__item"
                    data-active={i === cursor}
                    data-testid={`palette-item-${e.key}`}
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => { e.run(); onClose() }}
                  >
                    {e.avatar
                      ? <Avatar name={e.avatar.name} hue={e.avatar.hue} size="sm" />
                      : <Icon name={e.icon ?? 'arrowRight'} size={16} />}
                    <span className="palette__txt">
                      <span className="palette__title">{e.title}</span>
                      <span className="palette__desc">{e.desc}</span>
                    </span>
                    {e.ws ? (
                      <span className={`chip chip--${e.ws}`}>{WORKSPACES[e.ws].label}</span>
                    ) : <span className="chip">Action</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <div className="palette__foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>⌘1</kbd> Commerce</span>
          <span><kbd>⌘2</kbd> Automation</span>
          <span style={{ marginLeft: 'auto' }}>Every result shows which half it lives in.</span>
        </div>
      </div>
    </div>
  )
}

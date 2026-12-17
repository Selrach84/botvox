import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { BrandMark, ChannelIcon, Icon } from '../ui/icons'
import { Avatar, Button, Modal, Select, Switch, num, timeAgo, toast, useConfirm } from '../ui/primitives'
import { shell } from '../state/actions'
import { resetState, useApp } from '../state/store'
import { WORKSPACES, groupsFor, type RouteDef } from './routes'
import { goWorkspace, href, navigate, useLocation } from './router'
import { CommandPalette } from './CommandPalette'
import { DistinctionModal } from './DistinctionModal'
import type { Workspace } from '../state/types'

export function Shell({ children }: { children: ReactNode }) {
  const s = useApp()
  const loc = useLocation()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [distinctionOpen, setDistinctionOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const confirm = useConfirm()

  const ws = loc.ws
  const theme = s.prefs.theme

  // Chrome re-tints from one place. Nothing else writes these attributes.
  useEffect(() => {
    const el = document.documentElement
    el.dataset['theme'] = theme
    el.dataset['workspace'] = ws
    el.dataset['density'] = s.prefs.density
  }, [theme, ws, s.prefs.density])

  // First run teaches the split, once.
  useEffect(() => {
    if (!s.prefs.seenDistinctionTour) setDistinctionOpen(true)
  }, [s.prefs.seenDistinctionTour])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(true); return }
      if (mod && (e.key === '1' || e.key === '2')) {
        // Switching workspace unmounts whatever is open. A half-written broadcast, order or
        // flow node must not vanish to a stray keystroke: if a dialog is up, say so and stay.
        if (document.querySelector('.scrim, .drawer')) {
          e.preventDefault()
          toast('Close this first — switching workspace would discard what you are editing.', 'warn')
          return
        }
        e.preventDefault()
        goWorkspace(e.key === '1' ? 'commerce' : 'automation')
        return
      }
      if (e.key === '/' && !isTyping(e.target)) { e.preventDefault(); setPaletteOpen(true) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => { setNavOpen(false) }, [loc.path])

  const counts = useMemo(() => ({
    'c.conversations': s.conversations.reduce((a, c) => a + (c.unread > 0 ? 1 : 0), 0),
    'c.orders': s.orders.filter((o) => o.status === 'new').length,
    'c.products': s.products.filter((p) => p.stock === 0).length,
    'c.broadcast': s.marketingBroadcasts.filter((b) => b.status === 'scheduled' || b.status === 'sending').length,
    'c.posts': s.posts.filter((p) => p.status === 'scheduled').length,
    'a.flows': s.flows.filter((f) => f.status === 'live').length,
    'a.triggers': s.triggers.filter((t) => t.enabled).length,
    'a.comments': s.commentRules.filter((c) => c.enabled).length,
    'a.broadcast': s.botBroadcasts.filter((b) => b.status === 'scheduled').length,
    'a.subscribers': s.people.filter((p) => p.automation.subscribed).length,
  } as Record<string, number>), [s])

  const mutedCounts = new Set(['a.flows', 'a.triggers', 'a.comments', 'a.subscribers'])

  const notifications = useMemo(() => {
    const items: Array<{ id: string; ws: Workspace; text: string; at: string; go: () => void }> = []
    for (const c of s.conversations.filter((x) => x.unread > 0).slice(0, 4)) {
      const p = s.people.find((x) => x.id === c.personId)
      items.push({
        id: `n-${c.id}`, ws: 'commerce',
        text: `${p?.name ?? 'A customer'} sent ${c.unread} unread message${c.unread > 1 ? 's' : ''}`,
        at: c.lastAt,
        go: () => navigate('/commerce/conversations', { c: c.id }),
      })
    }
    for (const o of s.orders.filter((x) => x.status === 'new').slice(0, 3)) {
      items.push({
        id: `n-${o.id}`, ws: 'commerce', text: `New order ${o.code} waiting to be confirmed`, at: o.createdAt,
        go: () => navigate('/commerce/orders', { order: o.id }),
      })
    }
    for (const b of s.botBroadcasts.filter((x) => x.status === 'scheduled')) {
      items.push({
        id: `n-${b.id}`, ws: 'automation', text: `Bot broadcast "${b.title}" is scheduled`, at: b.scheduledFor ?? b.createdAt,
        go: () => navigate('/automation/broadcast', { bb: b.id }),
      })
    }
    for (const p of s.products.filter((x) => x.stock === 0).slice(0, 2)) {
      items.push({
        id: `n-${p.id}`, ws: 'commerce', text: `${p.name} is out of stock`, at: new Date().toISOString(),
        go: () => navigate('/commerce/products', { product: p.id }),
      })
    }
    return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 8)
  }, [s])

  const me = s.agents.find((a) => a.role === 'owner') ?? s.agents[0]
  const scopeChannel = s.channels.find((c) => c.id === s.prefs.channelScope) ?? null

  const paletteActions = useMemo(() => [
    {
      title: theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      desc: 'Flip the whole app between the two themes.',
      icon: (theme === 'dark' ? 'sun' : 'moon') as RouteDef['icon'],
      run: () => shell.setPrefs({ theme: theme === 'dark' ? 'light' : 'dark' }),
    },
    {
      title: s.prefs.density === 'compact' ? 'Use comfortable density' : 'Use compact density',
      desc: 'Tighten or relax row heights and type size.',
      icon: 'sliders' as RouteDef['icon'],
      run: () => shell.setPrefs({ density: s.prefs.density === 'compact' ? 'comfortable' : 'compact' }),
    },
    {
      title: "What's the difference between the two halves?",
      desc: 'Open the explainer that separates Commerce from Automation.',
      icon: 'question' as RouteDef['icon'],
      run: () => setDistinctionOpen(true),
    },
    {
      title: 'Reset demo data',
      desc: 'Rebuild the seeded world from scratch and clear local changes.',
      icon: 'refresh' as RouteDef['icon'],
      // One keystroke in the palette used to wipe both workspaces with no way back.
      run: () => confirm.ask(
        'Reset demo data?',
        'Every local change in BOTH workspaces is discarded and the seeded world is rebuilt. This cannot be undone.',
        'Reset everything',
        () => { resetState(); toast('Demo data rebuilt.', 'ok') },
      ),
    },
  ], [theme, s.prefs.density, confirm])

  return (
    <div className="app">
      {/* ---- ribbon: always says which half you are in ---- */}
      <div className="ribbon" data-testid="ribbon">
        <span className="ribbon__dot" />
        <span data-testid="ribbon-ws">{WORKSPACES[ws].label}</span>
        <span className="ribbon__sep">/</span>
        <span className="ribbon__role">{WORKSPACES[ws].tagline}</span>
        <span className="ribbon__sep">·</span>
        <span className="ribbon__role">{WORKSPACES[ws].lineage}</span>
        <span className="ribbon__spacer" />
        {s.prefs.viewAsRole !== 'owner' ? (
          <button
            type="button"
            className="ribbon__help"
            data-testid="ribbon-role"
            title="Permissions are being enforced for this role. Click to change it."
            onClick={() => navigate('/commerce/settings')}
          >
            <Icon name="shield" size={12} /> acting as {s.prefs.viewAsRole}
          </button>
        ) : null}
        <button type="button" className="ribbon__help" data-testid="ribbon-help" onClick={() => setDistinctionOpen(true)}>
          <Icon name="question" size={12} /> What’s the difference?
        </button>
      </div>

      {/* ---- sidebar ---- */}
      <aside className="sidebar" data-collapsed={s.prefs.sidebarCollapsed} data-open={navOpen} data-testid="sidebar">
        <div className="brand">
          <span className="brand__mark"><BrandMark size={25} /></span>
          {!s.prefs.sidebarCollapsed ? <span className="brand__name">BOT<em>VOX</em></span> : null}
        </div>

        <div className="wsw">
          <div className="wsw__label">Workspace</div>
          <div className="wsw__grid">
            {(['commerce', 'automation'] as const).map((w) => (
              <button
                key={w}
                type="button"
                className="wsw__btn"
                data-ws={w}
                aria-pressed={ws === w}
                data-testid={`ws-${w}`}
                title={`${WORKSPACES[w].label} \u2014 ${WORKSPACES[w].tagline}`}
                onClick={() => goWorkspace(w)}
              >
                <span className="wsw__ico"><Icon name={WORKSPACES[w].icon} size={18} /></span>
                <span className="wsw__txt">
                  <span className="wsw__title">{WORKSPACES[w].label}</span>
                  <span className="wsw__sub">{WORKSPACES[w].tagline}</span>
                </span>
                <span className="wsw__kbd">{w === 'commerce' ? '\u23181' : '\u23182'}</span>
              </button>
            ))}
          </div>
        </div>

        <nav className="nav" aria-label={`${WORKSPACES[ws].label} navigation`}>
          {groupsFor(ws).map((g) => (
            <div key={g.group}>
              <div className="nav__group">{g.group}</div>
              {g.items.map((r) => {
                const c = counts[r.id] ?? 0
                return (
                  <a
                    key={r.id}
                    className="nav__item"
                    href={href(r.path)}
                    aria-current={loc.path === r.path ? 'page' : undefined}
                    data-testid={`nav-${r.id}`}
                    title={r.blurb}
                  >
                    <span className="nav__item-ico"><Icon name={r.icon} size={16} /></span>
                    <span className="nav__label">{r.label}</span>
                    {c > 0 ? (
                      <span className="nav__count" data-tone={mutedCounts.has(r.id) ? 'muted' : undefined}>{num(c)}</span>
                    ) : null}
                  </a>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar__foot">
          <Button
            variant="ghost"
            size="sm"
            block
            icon={s.prefs.sidebarCollapsed ? 'chevronRight' : 'chevronLeft'}
            testId="sidebar-collapse"
            title={s.prefs.sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => shell.setPrefs({ sidebarCollapsed: !s.prefs.sidebarCollapsed })}
          >
            {s.prefs.sidebarCollapsed ? undefined : 'Collapse'}
          </Button>
        </div>
      </aside>

      {/* ---- topbar ---- */}
      <header className="topbar">
        <Button
          variant="ghost" size="sm" icon="menu" title="Open navigation" testId="nav-toggle"
          onClick={() => setNavOpen((v) => !v)}
        />
        <div className="topbar__crumbs">
          <span className="topbar__ws-chip" data-testid="topbar-ws">
            <Icon name={WORKSPACES[ws].icon} size={12} />{WORKSPACES[ws].label}
          </span>
          <span className="topbar__slash"><Icon name="chevronRight" size={13} /></span>
          <span className="topbar__title" data-testid="topbar-title">{loc.route.label}</span>
        </div>

        <div className="topbar__spacer" />

        {/* Channel scope really narrows Commerce: the inbox, orders, posts and the
            dashboard all read it. It is hidden in Automation, where flows are bound to a
            channel of their own and a second scope would only confuse. */}
        {ws === 'commerce' ? (
          <div className="row" style={{ gap: 6 }}>
            <span className="chip" data-tone={scopeChannel ? 'accent' : undefined} title="Everything in Commerce is filtered to this channel">
              {scopeChannel ? <ChannelIcon kind={scopeChannel.kind} size={13} /> : <Icon name="channels" size={12} />}
              <span className="nowrap">{scopeChannel ? scopeChannel.name : 'All channels'}</span>
            </span>
            <Select
              value={s.prefs.channelScope}
              onChange={(v) => {
                shell.setChannelScope(v)
                const c = s.channels.find((x) => x.id === v)
                toast(c ? `Commerce is now scoped to ${c.name}.` : 'Commerce is showing every channel.')
              }}
              testId="channel-scope"
              options={[
                { value: 'all', label: 'All channels' },
                ...s.channels.map((c) => ({ value: c.id, label: `${c.name}${c.connected ? '' : ' (disconnected)'}` })),
              ]}
            />
          </div>
        ) : null}

        <button type="button" className="search" onClick={() => setPaletteOpen(true)} data-testid="open-palette">
          <Icon name="search" size={15} />
          <span className="search__text">Search or jump to…</span>
          <kbd>⌘K</kbd>
        </button>

        <Button
          variant="ghost" size="sm" icon="bell" title="Notifications" testId="open-notifications"
          onClick={() => setNotifOpen(true)}
        />
        <Button
          variant="ghost" size="sm" icon={theme === 'dark' ? 'sun' : 'moon'}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} testId="toggle-theme"
          onClick={() => shell.setPrefs({ theme: theme === 'dark' ? 'light' : 'dark' })}
        />
        <button
          type="button"
          style={{ background: 'none', border: 0, padding: 0, borderRadius: '50%' }}
          title={me ? `${me.name} \u2014 ${me.role}` : 'Account'}
          data-testid="open-user-menu"
          onClick={() => setUserOpen(true)}
        >
          {me ? <Avatar name={me.name} hue={me.avatarHue} size="sm" /> : null}
        </button>
      </header>

      <main className="main">{children}</main>

      {/* ---- overlays ---- */}
      {confirm.node}
      {paletteOpen ? <CommandPalette onClose={() => setPaletteOpen(false)} extraActions={paletteActions} /> : null}
      {distinctionOpen ? (
        <DistinctionModal onClose={() => { setDistinctionOpen(false); shell.setPrefs({ seenDistinctionTour: true }) }} />
      ) : null}

      {notifOpen ? (
        <Modal title="Notifications" sub="Newest first, each tagged with the half it came from." onClose={() => setNotifOpen(false)} testId="notifications-modal">
          {notifications.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>Nothing waiting. Both halves are clear.</p>
          ) : (
            <div className="col" style={{ gap: 6 }}>
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className="palette__item"
                  data-testid={`notification-${n.id}`}
                  onClick={() => { n.go(); setNotifOpen(false) }}
                >
                  <Icon name={WORKSPACES[n.ws].icon} size={15} />
                  <span className="palette__txt">
                    <span className="palette__title">{n.text}</span>
                    <span className="palette__desc">{timeAgo(n.at)}</span>
                  </span>
                  <span className={`chip chip--${n.ws}`}>{WORKSPACES[n.ws].label}</span>
                </button>
              ))}
            </div>
          )}
        </Modal>
      ) : null}

      {userOpen && me ? (
        <Modal
          title={me.name}
          sub={`${me.role} \u00b7 ${s.commerceSettings.businessName}`}
          onClose={() => setUserOpen(false)}
          testId="user-modal"
          footer={<Button onClick={() => setUserOpen(false)} testId="user-close">Close</Button>}
        >
          <div className="row" style={{ gap: 12 }}>
            <Avatar name={me.name} hue={me.avatarHue} size="lg" />
            <div>
              <div style={{ fontWeight: 650 }}>{me.name}</div>
              <div className="muted" style={{ fontSize: 12.5 }}>{s.commerceSettings.timezone}</div>
            </div>
          </div>
          <Switch
            checked={theme === 'dark'}
            onChange={(v) => shell.setPrefs({ theme: v ? 'dark' : 'light' })}
            label="Dark theme"
            sub="Applies to both workspaces."
            testId="user-theme"
          />
          <Switch
            checked={s.prefs.density === 'compact'}
            onChange={(v) => shell.setPrefs({ density: v ? 'compact' : 'comfortable' })}
            label="Compact density"
            sub="Tighter rows for long lists."
            testId="user-density"
          />
          <Switch
            checked={s.prefs.locale === 'vi'}
            onChange={(v) => shell.setPrefs({ locale: v ? 'vi' : 'en' })}
            label="Vietnamese number and date format"
            sub="Both source products ship an English and a Vietnamese build."
            testId="user-locale"
          />
          <div>
            <div className="field__label" style={{ marginBottom: 6 }}>Team</div>
            <div className="col" style={{ gap: 6 }}>
              {s.agents.map((a) => (
                <div key={a.id} className="row">
                  <Avatar name={a.name} hue={a.avatarHue} size="sm" />
                  <span style={{ flex: 1 }}>{a.name}</span>
                  <span className="chip" data-tone={a.online ? 'ok' : undefined}>{a.online ? 'online' : 'away'}</span>
                  <span className="chip">{a.role}</span>
                </div>
              ))}
            </div>
          </div>
          <Button
            variant="danger"
            icon="refresh"
            testId="user-reset"
            onClick={() => {
              setUserOpen(false)
              confirm.ask(
                'Reset demo data?',
                'Every local change in BOTH workspaces is discarded and the seeded world is rebuilt. This cannot be undone.',
                'Reset everything',
                () => { resetState(); toast('Demo data rebuilt.', 'ok') },
              )
            }}
          >
            Reset demo data
          </Button>
        </Modal>
      ) : null}
    </div>
  )
}

function isTyping(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false
  const tag = t.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable
}

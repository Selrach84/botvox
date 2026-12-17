import { useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Avatar, Button, Card, Chip, Disambig, Field, Input, PageHead, Select, Switch, Tabs,
  toast, useConfirm,
} from '../ui/primitives'
import { commerce, shell } from '../state/actions'
import { blockedReason, can } from '../state/permissions'
import { resetState, useApp } from '../state/store'
import { href } from '../shell/router'
import type { Agent } from '../state/types'

type Tab = 'general' | 'tags' | 'helper' | 'display' | 'routing' | 'permissions' | 'ai' | 'data'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'tags', label: 'Conversation tags' },
  { id: 'helper', label: 'Replying helper' },
  { id: 'display', label: 'Display' },
  { id: 'routing', label: 'Round robin' },
  { id: 'permissions', label: 'Permissions' },
  { id: 'ai', label: 'AI assistant' },
  { id: 'data', label: 'Data' },
]

const ROLES: Agent['role'][] = ['owner', 'admin', 'agent', 'viewer']
const PERMS = ['inbox', 'orders', 'settings', 'broadcast'] as const

export function CommerceSettingsScreen() {
  const s = useApp()
  const [tab, setTab] = useState<Tab>('general')
  const cs = s.commerceSettings
  const confirm = useConfirm()

  const maySettings = can(s, 'settings')
  const [name, setName] = useState(cs.businessName)
  const [tz, setTz] = useState(cs.timezone)
  const [newTag, setNewTag] = useState('')
  const [newTagColor, setNewTagColor] = useState('#00b5a3')
  const [tplShort, setTplShort] = useState('')
  const [tplText, setTplText] = useState('')

  return (
    <>
      <PageHead title="Commerce settings" sub="Rules for the TEAM: who replies, how threads are tagged and routed, what each role may touch." />

      <Disambig ws="commerce" crossTo={{ label: 'Bot behaviour lives in Bot settings', href: href('/automation/settings'), to: 'automation' }}>
        <p><strong>These settings govern people.</strong> Tags, templates, routing and permissions for your teammates.</p>
        <p>Handover, working hours, AI reply and default flows are bot behaviour and live in Automation.</p>
      </Disambig>

      {!maySettings ? (
        <div className="disambig" style={{ borderLeftColor: 'var(--bad)' }} data-testid="cset-blocked">
          <span className="disambig__ico" style={{ color: 'var(--bad)' }}><Icon name="shield" size={17} /></span>
          <div className="disambig__body">
            <p><strong>{blockedReason(s, 'settings')}</strong></p>
            <p>
              Business details, tags, templates and routing are read-only for this role. Display options are
              personal, so they stay editable. Switch role under Permissions.
            </p>
          </div>
        </div>
      ) : null}

      <Tabs tabs={TABS} active={tab} onChange={setTab} idPrefix="cset-tab" />

      {tab === 'general' ? (
        <Card title="Business" icon="settings">
          <Field label="Business name"><Input value={name} onChange={setName} testId="cset-name" /></Field>
          <Field label="Timezone"><Input value={tz} onChange={setTz} testId="cset-tz" /></Field>
          <Field label="Currency">
            <Select value={cs.currency} onChange={(v) => { commerce.updateSettings({ currency: v }); toast('Currency updated.') }} testId="cset-currency"
              options={[{ value: 'PHP', label: 'PHP — Philippine peso' }, { value: 'VND', label: 'VND — Vietnamese dong' }, { value: 'USD', label: 'USD — US dollar' }]} />
          </Field>
          <div className="row">
            <Button variant="primary" icon="check" testId="cset-save" disabled={!maySettings} title={maySettings ? 'Save business details' : blockedReason(s, 'settings')} onClick={() => {
              commerce.updateSettings({ businessName: name.trim() || cs.businessName, timezone: tz.trim() || cs.timezone })
              toast('Business details saved.', 'ok')
            }}>Save</Button>
          </div>
        </Card>
      ) : null}

      {tab === 'tags' ? (
        <Card title="Conversation tags" sub="Used in the inbox and on customer records" icon="tag">
          <div className="row" style={{ alignItems: 'flex-end', gap: 8, marginBottom: 14 }}>
            <Field label="New tag name"><Input value={newTag} onChange={setNewTag} placeholder="Needs photos" testId="cset-tag-name" onEnter={() => {
              if (!newTag.trim()) return
              commerce.addTag(newTag.trim(), newTagColor); setNewTag(''); toast('Tag added.', 'ok')
            }} /></Field>
            <div style={{ width: 120 }}>
              <Field label="Colour"><Input value={newTagColor} onChange={setNewTagColor} testId="cset-tag-color" /></Field>
            </div>
            <Button icon="plus" testId="cset-tag-add" disabled={!maySettings} title={maySettings ? 'Add a tag' : blockedReason(s, 'settings')} onClick={() => {
              if (!newTag.trim()) { toast('Give the tag a name.', 'bad'); return }
              commerce.addTag(newTag.trim(), newTagColor); setNewTag(''); toast('Tag added.', 'ok')
            }}>Add tag</Button>
          </div>
          <table className="table">
            <thead><tr><th>Tag</th><th>Colour</th><th className="num">Threads using it</th><th /></tr></thead>
            <tbody>
              {s.conversationTags.map((t) => (
                <tr key={t.id} data-testid={`cset-tag-row-${t.id}`}>
                  <td><Input value={t.name} onChange={(v) => commerce.updateTag(t.id, { name: v })} testId={`cset-tag-rename-${t.id}`} /></td>
                  <td><span className="row"><span style={{ width: 16, height: 16, borderRadius: 4, background: t.color }} /><span className="mono">{t.color}</span></span></td>
                  <td className="num">{s.conversations.filter((c) => c.tagIds.includes(t.id)).length}</td>
                  <td>
                    <Button size="sm" variant="danger" icon="trash" title={`Delete ${t.name}`} testId={`cset-tag-delete-${t.id}`}
                      onClick={() => confirm.ask('Delete tag?', `"${t.name}" is removed from every thread that carries it.`, 'Delete tag', () => {
                        commerce.deleteTag(t.id); toast('Tag deleted.', 'ok')
                      })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}

      {tab === 'helper' ? (
        <Card title="Replying helper" sub="Shortcuts your agents can drop into a reply" icon="sparkle">
          <div className="row" style={{ alignItems: 'flex-end', gap: 8, marginBottom: 14 }}>
            <div style={{ width: 150 }}>
              <Field label="Shortcut"><Input value={tplShort} onChange={setTplShort} placeholder="/stock" testId="cset-tpl-shortcut" /></Field>
            </div>
            <Field label="Text"><Input value={tplText} onChange={setTplText} placeholder="Still available po! Reserve ko ba?" testId="cset-tpl-text" /></Field>
            <Button icon="plus" testId="cset-tpl-add" disabled={!maySettings} title={maySettings ? 'Add a template' : blockedReason(s, 'settings')} onClick={() => {
              if (!tplShort.trim() || !tplText.trim()) { toast('Both a shortcut and its text are needed.', 'bad'); return }
              commerce.addReplyTemplate(tplShort.trim(), tplText.trim())
              setTplShort(''); setTplText(''); toast('Template added.', 'ok')
            }}>Add</Button>
          </div>
          <table className="table">
            <thead><tr><th>Shortcut</th><th>Text</th><th /></tr></thead>
            <tbody>
              {cs.replyTemplates.map((t) => (
                <tr key={t.id} data-testid={`cset-tpl-row-${t.id}`}>
                  <td className="mono"><strong>{t.shortcut}</strong></td>
                  <td>{t.text}</td>
                  <td>
                    <Button size="sm" variant="danger" icon="trash" title="Delete template" testId={`cset-tpl-delete-${t.id}`}
                      onClick={() => { commerce.deleteReplyTemplate(t.id); toast('Template deleted.', 'ok') }} />
                  </td>
                </tr>
              ))}
              {cs.replyTemplates.length === 0 ? <tr><td colSpan={3} className="table__empty">No templates yet.</td></tr> : null}
            </tbody>
          </table>
        </Card>
      ) : null}

      {tab === 'display' ? (
        <Card title="Display" sub="Applies to both workspaces" icon="eye">
          <Switch checked={s.prefs.theme === 'dark'} label="Dark theme" sub="Light is the default on first run of the source products." testId="cset-theme"
            onChange={(v) => shell.setPrefs({ theme: v ? 'dark' : 'light' })} />
          <Switch checked={s.prefs.density === 'compact'} label="Compact density" sub="Tighter rows for long lists." testId="cset-density"
            onChange={(v) => shell.setPrefs({ density: v ? 'compact' : 'comfortable' })} />
          <Switch checked={s.prefs.sidebarCollapsed} label="Collapse the sidebar" sub="Icons only, more room for the inbox." testId="cset-sidebar"
            onChange={(v) => shell.setPrefs({ sidebarCollapsed: v })} />
          <Field label="Number and date format">
            <Select value={s.prefs.locale} onChange={(v) => shell.setPrefs({ locale: v })} testId="cset-locale"
              options={[{ value: 'en' as const, label: 'English (en-PH)' }, { value: 'vi' as const, label: 'Vietnamese (vi-VN)' }]} />
          </Field>
        </Card>
      ) : null}

      {tab === 'routing' ? (
        <Card title="Round robin" sub="Spread new threads across the agents you pick" icon="users">
          <Switch checked={cs.roundRobin.enabled} label="Round robin assignment" sub="Off means threads stay unassigned until someone claims them."
            testId="cset-rr-enabled"
            onChange={(v) => { commerce.updateSettings({ roundRobin: { ...cs.roundRobin, enabled: v } }); toast(v ? 'Round robin on.' : 'Round robin off.') }} />
          <Switch checked={cs.autoAssign} label="Auto-assign on first customer message" testId="cset-autoassign"
            onChange={(v) => { commerce.updateSettings({ autoAssign: v }); toast('Saved.') }} />
          <div>
            <div className="field__label" style={{ marginBottom: 7 }}>Agents in the rotation</div>
            <div className="col" style={{ gap: 6 }}>
              {s.agents.map((a) => {
                const inRota = cs.roundRobin.agentIds.includes(a.id)
                return (
                  <div key={a.id} className="row">
                    <Avatar name={a.name} hue={a.avatarHue} size="sm" />
                    <span style={{ flex: 1 }}>{a.name} <span className="muted">· {a.role}</span></span>
                    <Chip>{s.conversations.filter((c) => c.assigneeId === a.id).length} assigned</Chip>
                    <Switch checked={inRota} testId={`cset-rr-${a.id}`} label={inRota ? 'in rotation' : 'excluded'}
                      onChange={(v) => {
                        commerce.updateSettings({
                          roundRobin: {
                            ...cs.roundRobin,
                            agentIds: v ? [...cs.roundRobin.agentIds, a.id] : cs.roundRobin.agentIds.filter((x) => x !== a.id),
                          },
                        })
                        toast(`${a.name} ${v ? 'added to' : 'removed from'} the rotation.`)
                      }} />
                  </div>
                )
              })}
            </div>
          </div>
        </Card>
      ) : null}

      {tab === 'permissions' ? (
        <>
        <Card title="Act as a role" sub="The grid below governs the real app. Switch role here to see it bite." icon="eye">
          <Field
            label="Behave as"
            hint={s.prefs.viewAsRole === 'owner'
              ? 'Owner holds every permission, so nothing is blocked right now.'
              : `Controls this role may not use are disabled across the app, with the reason on hover.`}
          >
            <Select
              value={s.prefs.viewAsRole}
              onChange={(v) => { shell.setViewAsRole(v); toast(`Now acting as ${v}.`, 'ok') }}
              testId="cset-viewas"
              options={ROLES.map((r) => ({ value: r, label: r }))}
            />
          </Field>
          <div className="row row--wrap" style={{ gap: 6 }}>
            {PERMS.map((p) => (
              <Chip key={p} tone={cs.permissions[s.prefs.viewAsRole][p] ? 'ok' : 'bad'} dot>
                {p}: {cs.permissions[s.prefs.viewAsRole][p] ? 'allowed' : 'blocked'}
              </Chip>
            ))}
          </div>
        </Card>
        <div style={{ height: 14 }} />
        <Card title="Permissions" sub="What each role may do. Changes apply immediately to the app, not just to this table." icon="shield" flush>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Role</th>{PERMS.map((p) => <th key={p} style={{ textTransform: 'capitalize' }}>{p}</th>)}</tr></thead>
              <tbody>
                {ROLES.map((role) => (
                  <tr key={role} data-testid={`cset-perm-row-${role}`}>
                    <td><strong style={{ textTransform: 'capitalize' }}>{role}</strong></td>
                    {PERMS.map((p) => (
                      <td key={p}>
                        <Switch
                          checked={cs.permissions[role][p]}
                          testId={`cset-perm-${role}-${p}`}
                          label=""
                          onChange={(v) => {
                            if (role === 'owner' && !v) { toast('The owner keeps every permission.', 'bad'); return }
                            commerce.setPermission(role, p, v)
                            toast(`${role}: ${p} ${v ? 'allowed' : 'blocked'}`)
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        </>
      ) : null}

      {tab === 'ai' ? (
        <Card title="AI assistant" sub="Suggests a reply draft for an agent. It never sends on its own." icon="sparkle">
          <Switch checked={cs.aiAssistant.enabled} label="Enable reply suggestions" sub="Adds a Suggest a reply chip above the composer."
            testId="cset-ai-enabled"
            onChange={(v) => { commerce.updateSettings({ aiAssistant: { ...cs.aiAssistant, enabled: v } }); toast(v ? 'Suggestions on.' : 'Suggestions off.') }} />
          <Switch checked={cs.aiAssistant.autoSuggest} label="Pre-fill the composer automatically" sub="Still requires a human to press Send."
            testId="cset-ai-autosuggest"
            onChange={(v) => { commerce.updateSettings({ aiAssistant: { ...cs.aiAssistant, autoSuggest: v } }); toast('Saved.') }} />
          <Field label="Tone">
            <Select value={cs.aiAssistant.tone} onChange={(v) => { commerce.updateSettings({ aiAssistant: { ...cs.aiAssistant, tone: v } }); toast(`Tone set to ${v}.`) }}
              testId="cset-ai-tone"
              options={[{ value: 'friendly' as const, label: 'Friendly' }, { value: 'formal' as const, label: 'Formal' }, { value: 'short' as const, label: 'Short' }]} />
          </Field>
          <div className="disambig" style={{ marginBottom: 0 }}>
            <span className="disambig__ico"><Icon name="info" size={16} /></span>
            <div className="disambig__body">
              <p>This assistant drafts for a HUMAN. The bot's own AI reply — the one that answers without a person — is in <a href={href('/automation/settings')} data-testid="cset-ai-goto-bot">Bot settings</a>.</p>
            </div>
          </div>
        </Card>
      ) : null}

      {tab === 'data' ? (
        <Card title="Data" sub="Everything BOTVOX stores lives in this browser." icon="doc">
          <Field label="Where the data is" hint="localStorage key botvox.state.v1 — no server, no account, no network.">
            <pre className="code-box" data-testid="cset-data-summary" style={{ margin: 0 }}>
{`conversations  ${s.conversations.length}
messages       ${s.conversations.reduce((a, c) => a + c.messages.length, 0)}
orders         ${s.orders.length}
products       ${s.products.length}
people         ${s.people.length}
subscribers    ${s.people.filter((p) => p.automation.subscribed).length}
flows          ${s.flows.length}
flow nodes     ${s.flows.reduce((a, f) => a + f.nodes.length, 0)}
triggers       ${s.triggers.length}
comment rules  ${s.commentRules.length}`}
            </pre>
          </Field>
          <div className="row row--wrap">
            <Button icon="download" testId="cset-export-json" onClick={() => {
              const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a'); a.href = url; a.download = 'botvox-state.json'
              document.body.appendChild(a); a.click(); a.remove()
              setTimeout(() => URL.revokeObjectURL(url), 1000)
              toast('State exported as JSON.', 'ok')
            }}>Export everything as JSON</Button>
            <Button variant="danger" icon="refresh" testId="cset-reset" onClick={() => confirm.ask(
              'Reset demo data?',
              'Every local change in both workspaces is discarded and the seeded world is rebuilt.',
              'Reset everything',
              () => { resetState(); toast('Demo data rebuilt.', 'ok') },
            )}>Reset demo data</Button>
          </div>
        </Card>
      ) : null}

      {confirm.node}
    </>
  )
}

import { useState } from 'react'
import { Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, Field, Input, PageHead, Select, Switch, Tabs, Textarea, num, toast,
} from '../ui/primitives'
import { automation } from '../state/actions'
import { insideWorkingHours } from '../state/permissions'
import { useApp } from '../state/store'
import { href } from '../shell/router'

type Tab = 'handover' | 'hours' | 'ai' | 'defaults' | 'behaviour'

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'handover', label: 'Handover' },
  { id: 'hours', label: 'Working hours' },
  { id: 'ai', label: 'AI reply' },
  { id: 'defaults', label: 'Default flows' },
  { id: 'behaviour', label: 'Behaviour' },
]

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function BotSettingsScreen() {
  const s = useApp()
  const [tab, setTab] = useState<Tab>('handover')
  const bs = s.botSettings
  const open = insideWorkingHours(s)
  const [persona, setPersona] = useState(bs.aiReply.persona)

  return (
    <>
      <PageHead title="Bot settings" sub="Rules for the BOT: when it answers, when it steps aside, and which flow is its default." />

      <Disambig ws="automation" crossTo={{ label: 'Team rules — tags, routing, permissions — are in Commerce settings', href: href('/commerce/settings'), to: 'commerce' }}>
        <p><strong>These settings govern the bot.</strong> Handover, working hours, AI reply, welcome and fallback flows.</p>
        <p>Who on your team sees what, how threads are tagged and who they route to is Commerce work.</p>
      </Disambig>

      <Tabs tabs={TABS} active={tab} onChange={setTab} idPrefix="bset-tab" />

      {tab === 'handover' ? (
        <Card title="Handover protocol" sub="How the bot gives a thread to a human" icon="swap">
          <Switch
            checked={bs.handover.enabled}
            label="Enable handover"
            sub="Off means the bot keeps every thread and a human must take over manually from the inbox."
            testId="bset-handover-enabled"
            onChange={(v) => { automation.updateBotSettings({ handover: { ...bs.handover, enabled: v } }); toast(v ? 'Handover on.' : 'Handover off.') }}
          />
          <Field label="Hand threads to" hint="The surface a handed-over thread lands in.">
            <Select
              value={bs.handover.targetApp}
              onChange={(v) => { automation.updateBotSettings({ handover: { ...bs.handover, targetApp: v } }); toast('Handover target saved.') }}
              testId="bset-handover-target"
              options={[
                { value: 'BOTVOX Commerce inbox', label: 'BOTVOX Commerce inbox' },
                { value: 'Page Inbox', label: 'Facebook Page Inbox' },
                { value: 'None', label: 'Nowhere — keep it with the bot' },
              ]}
            />
          </Field>
          <div className="disambig" style={{ marginBottom: 0 }}>
            <span className="disambig__ico"><Icon name="info" size={16} /></span>
            <div className="disambig__body">
              <p>
                {num(s.conversations.filter((c) => c.drivenBy === 'bot').length)} threads are bot-driven right now.
                Any of them can be taken over from{' '}
                <a href={href('/commerce/conversations')} data-testid="bset-goto-inbox">the Commerce inbox</a>.
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      {tab === 'hours' ? (
        <Card title="Working hours" sub="Outside these hours the bot answers instead of waiting for a person" icon="clock">
          <Switch
            checked={bs.workingHours.enabled}
            label="Respect working hours"
            sub="Off means the bot behaves the same at every hour."
            testId="bset-hours-enabled"
            onChange={(v) => { automation.updateBotSettings({ workingHours: { ...bs.workingHours, enabled: v } }); toast('Saved.') }}
          />
          <div className="grid grid--2" style={{ gap: 10 }}>
            <Field label="Opens">
              <Input value={bs.workingHours.from} onChange={(v) => automation.updateBotSettings({ workingHours: { ...bs.workingHours, from: v } })} type="time" testId="bset-hours-from" />
            </Field>
            <Field label="Closes">
              <Input value={bs.workingHours.to} onChange={(v) => automation.updateBotSettings({ workingHours: { ...bs.workingHours, to: v } })} type="time" testId="bset-hours-to" />
            </Field>
          </div>
          <Field label="Days the team is on">
            <div className="row row--wrap" style={{ gap: 5 }}>
              {DAYS.map((d, i) => (
                <Chip
                  key={d}
                  pressed={bs.workingHours.days.includes(i)}
                  testId={`bset-day-${i}`}
                  onClick={() => {
                    const days = bs.workingHours.days.includes(i)
                      ? bs.workingHours.days.filter((x) => x !== i)
                      : [...bs.workingHours.days, i].sort((a, b) => a - b)
                    automation.updateBotSettings({ workingHours: { ...bs.workingHours, days } })
                    toast(`${d} ${days.includes(i) ? 'added' : 'removed'}.`)
                  }}
                >
                  {d}
                </Chip>
              ))}
            </div>
          </Field>
          <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>
            Timezone comes from Commerce settings: {s.commerceSettings.timezone}.
          </p>
        </Card>
      ) : null}

      {tab === 'ai' ? (
        <Card title="AI reply" sub="The bot answering on its own, with no person in the loop" icon="sparkle">
          <Switch
            checked={bs.aiReply.enabled}
            label="Let the bot answer with AI"
            sub="When no trigger matches, the bot composes an answer itself."
            testId="bset-ai-enabled"
            onChange={(v) => { automation.updateBotSettings({ aiReply: { ...bs.aiReply, enabled: v } }); toast(v ? 'AI reply on.' : 'AI reply off.') }}
          />
          <Field label="Persona" hint="How the bot describes itself.">
            <Textarea value={persona} onChange={setPersona} rows={2} testId="bset-ai-persona" />
          </Field>
          <Button variant="primary" icon="check" testId="bset-ai-save"
            onClick={() => { automation.updateBotSettings({ aiReply: { ...bs.aiReply, persona } }); toast('Persona saved.', 'ok') }}>
            Save persona
          </Button>
          <Switch
            checked={bs.aiReply.fallbackToHuman}
            label="Fall back to a human when unsure"
            sub="Recommended. Without it, an unsure bot still answers."
            testId="bset-ai-fallback"
            onChange={(v) => { automation.updateBotSettings({ aiReply: { ...bs.aiReply, fallbackToHuman: v } }); toast('Saved.') }}
          />
          <div className="disambig" style={{ marginBottom: 0 }}>
            <span className="disambig__ico"><Icon name="info" size={16} /></span>
            <div className="disambig__body">
              <p>
                This is the bot answering alone. The assistant that <em>drafts for an agent</em> is a different feature and lives in{' '}
                <a href={href('/commerce/settings')} data-testid="bset-goto-cset">Commerce settings → AI assistant</a>.
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      {tab === 'defaults' ? (
        <Card title="Default flows" sub="What runs when nothing more specific matches" icon="flow">
          <Field label="Welcome message" hint="Runs on a subscriber's very first message.">
            <Select
              value={bs.welcomeMessageFlowId}
              onChange={(v) => { automation.updateBotSettings({ welcomeMessageFlowId: v }); toast('Welcome flow set.', 'ok') }}
              testId="bset-welcome"
              options={s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))}
            />
          </Field>
          <Field label="Default reply" hint="Runs when no trigger matches and AI reply is off.">
            <Select
              value={bs.defaultReplyFlowId}
              onChange={(v) => { automation.updateBotSettings({ defaultReplyFlowId: v }); toast('Default flow set.', 'ok') }}
              testId="bset-default"
              options={s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))}
            />
          </Field>
          {[bs.welcomeMessageFlowId, bs.defaultReplyFlowId]
            .map((id) => s.flows.find((f) => f.id === id))
            .filter((f) => f && f.status !== 'live')
            .map((f) => (
              <p key={f?.id} className="field__err" data-testid={`bset-warn-${f?.id}`}>
                “{f?.name}” is {f?.status}. A non-live flow will not run.
              </p>
            ))}
        </Card>
      ) : null}

      {tab === 'behaviour' ? (
        <>
        <Card title="Right now" sub="What these settings mean at this exact moment" icon="clock">
          <dl className="kv-grid" data-testid="bset-live">
            <dt>Team hours</dt>
            <dd>
              {bs.workingHours.enabled
                ? open
                  ? `open — ${bs.workingHours.from} to ${bs.workingHours.to}, ${DAYS[new Date().getDay()]}`
                  : `closed — the bot is covering (${bs.workingHours.from} to ${bs.workingHours.to})`
                : 'not enforced — the bot behaves the same at every hour'}
            </dd>
            <dt>Handover</dt>
            <dd>{bs.handover.enabled ? `on — threads go to ${bs.handover.targetApp}` : 'off — the bot keeps every thread until a teammate takes it manually'}</dd>
            <dt>Bot-driven threads</dt>
            <dd>{num(s.conversations.filter((c) => c.drivenBy === 'bot').length)} right now</dd>
            <dt>Reply signals</dt>
            <dd>
              {[bs.typingIndicator ? 'typing indicator' : null, bs.markSeen ? 'read receipt' : null]
                .filter(Boolean)
                .join(' and ') || 'none — replies appear with no prior signal'}
            </dd>
          </dl>
          <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>
            The Commerce inbox repeats the handover and hours lines on any thread a bot is driving, so an agent
            sees the same facts where the work happens.
          </p>
        </Card>
        <div style={{ height: 14 }} />
        <Card title="Behaviour" sub="Small signals the bot sends while it works" icon="botsettings">
          <Switch checked={bs.typingIndicator} label="Show the typing indicator" sub="Makes a bot reply feel considered rather than instant."
            testId="bset-typing" onChange={(v) => { automation.updateBotSettings({ typingIndicator: v }); toast('Saved.') }} />
          <Switch checked={bs.markSeen} label="Mark messages as seen" sub="The subscriber sees a read receipt the moment the bot picks the message up."
            testId="bset-markseen" onChange={(v) => { automation.updateBotSettings({ markSeen: v }); toast('Saved.') }} />
          <dl className="kv-grid">
            <dt>Live flows</dt><dd>{num(s.flows.filter((f) => f.status === 'live').length)}</dd>
            <dt>Enabled triggers</dt><dd>{num(s.triggers.filter((t) => t.enabled).length)}</dd>
            <dt>Enabled comment rules</dt><dd>{num(s.commentRules.filter((c) => c.enabled).length)}</dd>
            <dt>Subscribers</dt><dd>{num(s.people.filter((p) => p.automation.subscribed).length)}</dd>
          </dl>
        </Card>
        </>
      ) : null}
    </>
  )
}

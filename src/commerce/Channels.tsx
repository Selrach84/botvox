import { useState } from 'react'
import { ChannelIcon, Icon } from '../ui/icons'
import { Button, Card, Chip, Disambig, Modal, PageHead, Switch, num, timeAgo, toast } from '../ui/primitives'
import { shell } from '../state/actions'
import { useApp } from '../state/store'
import { href } from '../shell/router'

export function Channels() {
  const s = useApp()
  const [connecting, setConnecting] = useState<string | null>(null)
  const target = connecting ? s.channels.find((c) => c.id === connecting) ?? null : null

  return (
    <>
      <PageHead
        title="Channels"
        sub="Every page and account BOTVOX reads. Both halves of the app depend on this list."
        actions={<Button icon="refresh" testId="channels-sync-all" onClick={() => {
          for (const c of s.channels) if (c.connected) shell.syncChannel(c.id)
          toast('All connected channels re-synced.', 'ok')
        }}>Sync all</Button>}
      />

      <Disambig ws="commerce">
        <p><strong>Channels are shared.</strong> Connecting a page here makes it available to the inbox AND to bot flows.</p>
        <p>Only channels marked bot-capable can carry a flow — TikTok, for example, has no Messenger-style bot API.</p>
      </Disambig>

      <div className="grid grid--3">
        {s.channels.map((c) => {
          const threads = s.conversations.filter((x) => x.channelId === c.id)
          const flows = s.flows.filter((f) => f.channelId === c.id)
          return (
            <Card key={c.id}>
              <div className="row" style={{ marginBottom: 10 }}>
                <ChannelIcon kind={c.kind} size={26} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 650 }}>{c.name}</div>
                  <div className="muted mono" style={{ fontSize: 11.5 }}>{c.handle}</div>
                </div>
                <Chip tone={c.connected ? 'ok' : 'bad'} dot>{c.connected ? 'live' : 'off'}</Chip>
              </div>

              <dl className="kv-grid" style={{ marginBottom: 10 }}>
                <dt>Followers</dt><dd>{num(c.followers)}</dd>
                <dt>Threads</dt><dd>{num(threads.length)}</dd>
                <dt>Bot flows</dt><dd>{c.botCapable ? num(flows.length) : 'not supported'}</dd>
                <dt>Last sync</dt><dd>{timeAgo(c.lastSyncAt)}</dd>
              </dl>

              <div className="row row--wrap" style={{ gap: 6 }}>
                <Switch
                  checked={c.connected}
                  label={c.connected ? 'Connected' : 'Disconnected'}
                  testId={`channel-toggle-${c.id}`}
                  onChange={() => { setConnecting(c.id) }}
                />
                <span className="spacer" />
                <Button size="sm" variant="ghost" icon="refresh" title="Re-sync" testId={`channel-sync-${c.id}`}
                  disabled={!c.connected}
                  onClick={() => { shell.syncChannel(c.id); toast(`${c.name} re-synced.`, 'ok') }} />
              </div>

              {c.botCapable ? (
                <a className="disambig__cross" href={href('/automation/flows')} data-to="automation" data-testid={`channel-flows-${c.id}`} style={{ marginTop: 10 }}>
                  <Icon name="automation" size={13} /> Flows on this channel <Icon name="arrowRight" size={13} />
                </a>
              ) : (
                <p className="muted" style={{ fontSize: 11.5, marginTop: 10, marginBottom: 0 }}>
                  No bot API on {c.kind}. Comments can still be answered by a human in the inbox.
                </p>
              )}
            </Card>
          )
        })}
      </div>

      {target ? (
        <Modal
          title={target.connected ? `Disconnect ${target.name}?` : `Connect ${target.name}`}
          sub={target.connected ? 'Threads stay, but nothing new arrives until you reconnect.' : 'This demo connects locally — no OAuth window opens and no network call is made.'}
          onClose={() => setConnecting(null)}
          testId="channel-modal"
          footer={
            <>
              <Button onClick={() => setConnecting(null)} testId="channel-modal-cancel">Cancel</Button>
              <Button
                variant={target.connected ? 'danger' : 'primary'}
                icon={target.connected ? 'logout' : 'link'}
                testId="channel-modal-confirm"
                onClick={() => {
                  shell.toggleChannelConnected(target.id)
                  toast(target.connected ? `${target.name} disconnected.` : `${target.name} connected.`, 'ok')
                  setConnecting(null)
                }}
              >
                {target.connected ? 'Disconnect' : 'Connect'}
              </Button>
            </>
          }
        >
          <dl className="kv-grid">
            <dt>Platform</dt><dd>{target.kind}</dd>
            <dt>Handle</dt><dd className="mono">{target.handle}</dd>
            <dt>Bot capable</dt><dd>{target.botCapable ? 'yes' : 'no'}</dd>
            <dt>Open threads</dt><dd>{num(s.conversations.filter((c) => c.channelId === target.id && c.status === 'open').length)}</dd>
          </dl>
        </Modal>
      ) : null}
    </>
  )
}

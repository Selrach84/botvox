import { useMemo, useState } from 'react'
import { ChannelIcon, Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, EmptyState, Field, Input, Modal, PageHead, Select, Switch, Textarea,
  num, toast, useConfirm,
} from '../ui/primitives'
import { automation } from '../state/actions'
import { useApp } from '../state/store'
import { href, useLocation } from '../shell/router'
import type { CommentRule } from '../state/types'

export function CommentRules() {
  const s = useApp()
  const loc = useLocation()
  const [postFilter, setPostFilter] = useState(loc.query.get('post') ?? 'all')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const confirm = useConfirm()

  const rows = useMemo(
    () => s.commentRules.filter((r) => postFilter === 'all' || r.postId === postFilter),
    [s.commentRules, postFilter],
  )
  const edit = editing ? s.commentRules.find((r) => r.id === editing) ?? null : null

  return (
    <>
      <PageHead
        title="Comment rules"
        sub="When someone comments a keyword, the bot answers publicly, sends a private reply, and can hide the comment."
        actions={<Button variant="primary" icon="plus" testId="cr-new" onClick={() => setCreating(true)}>New rule</Button>}
      />

      <Disambig ws="automation" crossTo={{ label: 'The posts themselves live in Commerce → Posts', href: href('/commerce/posts'), to: 'commerce' }}>
        <p><strong>Comment rules answer a post's comments automatically.</strong> They never edit the post.</p>
        <p>Writing, scheduling or deleting the post is Commerce work. Changing a rule here has no effect on the content.</p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Card><div className="stat"><div className="stat__label"><Icon name="comment" size={13} />Rules</div><div className="stat__value">{num(s.commentRules.length)}</div><div className="stat__foot">{s.commentRules.filter((r) => r.enabled).length} enabled</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="lightning" size={13} />Triggered</div><div className="stat__value">{num(s.commentRules.reduce((a, r) => a + r.triggered, 0))}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="eyeOff" size={13} />Auto-hide rules</div><div className="stat__value">{num(s.commentRules.filter((r) => r.autoHide).length)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="post" size={13} />Posts covered</div><div className="stat__value">{num(new Set(s.commentRules.map((r) => r.postId)).size)} / {num(s.posts.length)}</div></div></Card>
      </div>

      <div className="toolbar">
        <Select value={postFilter} onChange={setPostFilter} testId="cr-post-filter"
          options={[{ value: 'all', label: 'All posts' }, ...s.posts.map((p) => ({ value: p.id, label: p.text.slice(0, 48) }))]} />
        <span className="toolbar__spacer" />
        <span className="muted" style={{ fontSize: 12 }} data-testid="cr-count">{num(rows.length)} shown</span>
      </div>

      <div className="grid grid--2">
        {rows.length === 0 ? (
          <EmptyState
            icon="comment"
            title="No comment rule here"
            body="A comment rule answers a post's comments automatically: a public reply, a private flow, auto-hide for spam. Keywords typed in a direct message are a different engine — those are Triggers."
            action={<Button variant="primary" icon="plus" testId="cr-empty-new" onClick={() => setCreating(true)}>New rule</Button>}
          />
        ) : rows.map((r) => {
          const post = s.posts.find((p) => p.id === r.postId)
          const ch = post ? s.channels.find((c) => c.id === post.channelId) : null
          const flow = r.privateReplyFlowId ? s.flows.find((f) => f.id === r.privateReplyFlowId) : null
          return (
            <Card key={r.id} data-testid={`cr-card-${r.id}`}>
              <div className="row" style={{ marginBottom: 9 }}>
                <Chip tone="accent" dot>{r.keyword || 'any comment'}</Chip>
                <span className="spacer" />
                <Switch checked={r.enabled} testId={`cr-toggle-${r.id}`}
                  onChange={(v) => { automation.updateCommentRule(r.id, { enabled: v }); toast(`Rule ${v ? 'enabled' : 'disabled'}.`) }} />
              </div>
              <div className="muted" style={{ fontSize: 11.5, marginBottom: 8, display: 'flex', gap: 6, alignItems: 'center' }}>
                {ch ? <ChannelIcon kind={ch.kind} size={13} /> : null}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {post ? post.text.slice(0, 60) : 'post missing'}
                </span>
              </div>
              <dl className="kv-grid" style={{ marginBottom: 9 }}>
                <dt>Public reply</dt><dd>{r.publicReply || <span className="muted">none</span>}</dd>
                <dt>Private reply</dt>
                <dd>{flow ? <a href={href('/automation/flows', { flow: flow.id })} data-testid={`cr-flow-${r.id}`}>{flow.name}</a> : <span className="muted">none</span>}</dd>
                <dt>Auto-hide</dt><dd>{r.autoHide ? 'yes' : 'no'}</dd>
                <dt>Auto-like</dt><dd>{r.autoLike ? 'yes' : 'no'}</dd>
                <dt>Triggered</dt><dd>{num(r.triggered)}</dd>
              </dl>
              <div className="row" style={{ gap: 6 }}>
                <Button size="sm" icon="edit" testId={`cr-edit-${r.id}`} onClick={() => setEditing(r.id)}>Edit</Button>
                <Button size="sm" variant="danger" icon="trash" title="Delete rule" testId={`cr-delete-${r.id}`}
                  onClick={() => confirm.ask('Delete rule?', `The "${r.keyword}" rule stops answering comments.`, 'Delete', () => {
                    automation.deleteCommentRule(r.id); toast('Rule deleted.', 'ok')
                  })} />
                <span className="spacer" />
                {post ? (
                  <a className="chip chip--commerce" href={href('/commerce/posts')} data-testid={`cr-post-${r.id}`}>
                    <Icon name="commerce" size={11} /> See the post
                  </a>
                ) : null}
              </div>
            </Card>
          )
        })}
      </div>

      {creating ? <RuleModal onClose={() => setCreating(false)} /> : null}
      {edit ? <RuleModal key={edit.id} rule={edit} onClose={() => setEditing(null)} /> : null}
      {confirm.node}
    </>
  )
}

function RuleModal({ rule, onClose }: { rule?: CommentRule; onClose: () => void }) {
  const s = useApp()
  const [postId, setPostId] = useState(rule?.postId ?? s.posts[0]?.id ?? '')
  const [keyword, setKeyword] = useState(rule?.keyword ?? '')
  const [publicReply, setPublicReply] = useState(rule?.publicReply ?? '')
  const [flowId, setFlowId] = useState(rule?.privateReplyFlowId ?? '')
  const [autoHide, setAutoHide] = useState(rule?.autoHide ?? false)
  const [autoLike, setAutoLike] = useState(rule?.autoLike ?? true)
  const [enabled, setEnabled] = useState(rule?.enabled ?? true)
  const [err, setErr] = useState('')

  const save = () => {
    if (!postId) { setErr('Pick the post this watches.'); return }
    if (!keyword.trim()) { setErr('A keyword is required.'); return }
    if (!publicReply.trim() && !flowId && !autoHide) {
      setErr('A rule must do something: a public reply, a private flow, or auto-hide.')
      return
    }
    const payload = {
      postId, keyword: keyword.trim(), publicReply: publicReply.trim(),
      privateReplyFlowId: flowId || null, autoHide, autoLike, enabled,
    }
    if (rule) { automation.updateCommentRule(rule.id, payload); toast('Rule saved.', 'ok') }
    else { automation.createCommentRule(payload); toast('Rule created.', 'ok') }
    onClose()
  }

  return (
    <Modal
      title={rule ? 'Edit comment rule' : 'New comment rule'} onClose={onClose} wide testId="cr-modal"
      footer={<>
        <Button onClick={onClose} testId="cr-modal-cancel">Cancel</Button>
        <Button variant="primary" icon="check" onClick={save} testId="cr-modal-save">{rule ? 'Save' : 'Create'}</Button>
      </>}
    >
      <Field label="Watch this post">
        <Select value={postId} onChange={setPostId} testId="cr-post"
          options={s.posts.map((p) => ({ value: p.id, label: `[${p.status}] ${p.text.slice(0, 54)}` }))} />
      </Field>
      <Field label="Keyword in the comment" hint="Case-insensitive, matched anywhere in the comment.">
        <Input value={keyword} onChange={setKeyword} placeholder="MINE" testId="cr-keyword" />
      </Field>
      <Field label="Public reply" hint="Posted as a visible reply under the comment. Leave blank for none.">
        <Textarea value={publicReply} onChange={setPublicReply} rows={2} placeholder="Sent you a DM! 💌" testId="cr-public" />
      </Field>
      <Field label="Private reply flow" hint="Opens a Messenger thread with the commenter and runs this flow.">
        <Select value={flowId} onChange={setFlowId} testId="cr-flow"
          options={[{ value: '', label: 'No private reply' }, ...s.flows.map((f) => ({ value: f.id, label: `${f.name} (${f.status})` }))]} />
      </Field>
      <Switch checked={autoLike} label="Auto-like the comment" testId="cr-autolike" onChange={setAutoLike} />
      <Switch checked={autoHide} label="Auto-hide the comment" sub="Use for spam or scam keywords. The commenter still gets the private reply." testId="cr-autohide" onChange={setAutoHide} />
      <Switch checked={enabled} label="Enabled" testId="cr-enabled" onChange={setEnabled} />
      {err ? <p className="field__err" data-testid="cr-error">{err}</p> : null}
    </Modal>
  )
}

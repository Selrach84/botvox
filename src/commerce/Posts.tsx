import { useMemo, useState } from 'react'
import { ChannelIcon, Icon } from '../ui/icons'
import {
  Button, Card, Chip, Disambig, EmptyState, Field, Input, Modal, PageHead, Segmented, Select, Textarea,
  dateStr, localDateTimeValue, num, timeAgo, toast, useConfirm,
} from '../ui/primitives'
import { commerce } from '../state/actions'
import { inScope } from '../state/permissions'
import { useApp } from '../state/store'
import { href, navigate } from '../shell/router'
import type { PostStatus } from '../state/types'

export function Posts() {
  const s = useApp()
  const [status, setStatus] = useState<'all' | PostStatus>('all')
  const [channel, setChannel] = useState('all')
  const [q, setQ] = useState('')
  const [composing, setComposing] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const confirm = useConfirm()

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return s.posts.filter((p) =>
      inScope(p.channelId, s.prefs.channelScope) &&
      (status === 'all' || p.status === status) &&
      (channel === 'all' || p.channelId === channel) &&
      (!term || p.text.toLowerCase().includes(term)))
  }, [s.posts, status, channel, q])

  const edit = editing ? s.posts.find((p) => p.id === editing) ?? null : null

  return (
    <>
      <PageHead
        title="Posts"
        sub="Content across your pages: published, scheduled and drafts, with their engagement."
        actions={<Button variant="primary" icon="plus" testId="posts-new" onClick={() => setComposing(true)}>New post</Button>}
      />

      <Disambig ws="commerce" crossTo={{ label: 'Automate replies to these comments → Comment rules', href: href('/automation/comment-rules'), to: 'automation' }}>
        <p><strong>Posts is where content lives</strong> — write it, schedule it, read its engagement.</p>
        <p>Answering a post's comments automatically is a different job and lives in Automation, so a content change never silently alters a reply rule.</p>
      </Disambig>

      <div className="grid grid--4" style={{ marginBottom: 14 }}>
        <Card><div className="stat"><div className="stat__label"><Icon name="post" size={13} />Posts</div><div className="stat__value">{num(s.posts.length)}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="star" size={13} />Total reactions</div><div className="stat__value">{num(s.posts.reduce((a, p) => a + p.likes, 0))}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="comment" size={13} />Comments</div><div className="stat__value">{num(s.posts.reduce((a, p) => a + p.comments, 0))}</div></div></Card>
        <Card><div className="stat"><div className="stat__label"><Icon name="eye" size={13} />Reach</div><div className="stat__value">{num(s.posts.reduce((a, p) => a + p.reach, 0))}</div></div></Card>
      </div>

      <div className="toolbar">
        <Input value={q} onChange={setQ} placeholder="Search post text…" type="search" testId="posts-search" />
        <Segmented testId="posts-status" value={status} onChange={setStatus}
          options={[
            { value: 'all' as const, label: 'All' }, { value: 'published' as const, label: 'Published' },
            { value: 'scheduled' as const, label: 'Scheduled' }, { value: 'draft' as const, label: 'Draft' },
          ]} />
        <Select value={channel} onChange={setChannel} testId="posts-channel"
          options={[{ value: 'all', label: 'All pages' }, ...s.channels.map((c) => ({ value: c.id, label: c.name }))]} />
        <span className="toolbar__spacer" />
        <span className="muted" style={{ fontSize: 12 }} data-testid="posts-count">{num(rows.length)} shown</span>
      </div>

      <div className="grid grid--2">
        {rows.length === 0 ? (
          <EmptyState
            icon="post"
            title="No post matches those filters"
            body="Clear the search, widen the status filter, or write the first post for this page."
            action={<Button variant="primary" icon="plus" testId="posts-empty-new" onClick={() => setComposing(true)}>New post</Button>}
          />
        ) : rows.map((p) => {
          const ch = s.channels.find((c) => c.id === p.channelId)
          const rules = s.commentRules.filter((r) => r.postId === p.id)
          return (
            <Card key={p.id}>
              <div className="row" style={{ marginBottom: 8 }}>
                {ch ? <ChannelIcon kind={ch.kind} size={16} /> : null}
                <strong style={{ fontSize: 12.5 }}>{ch?.name ?? 'Unknown page'}</strong>
                <span className="spacer" />
                <Chip tone={p.status === 'published' ? 'ok' : p.status === 'scheduled' ? 'info' : undefined}>{p.status}</Chip>
              </div>
              <p style={{ margin: '0 0 10px', fontSize: 13.5, lineHeight: 1.55 }}>{p.text}</p>
              <div className="muted" style={{ fontSize: 11.5, marginBottom: 10 }}>
                {p.status === 'scheduled' ? `Goes out ${dateStr(p.at)} (${timeAgo(p.at)})` : p.status === 'draft' ? 'Not scheduled' : `Published ${timeAgo(p.at)}`}
              </div>
              {p.status === 'published' ? (
                <div className="row row--wrap" style={{ gap: 6, marginBottom: 10 }}>
                  <Chip><Icon name="star" size={11} />{num(p.likes)}</Chip>
                  <Chip><Icon name="comment" size={11} />{num(p.comments)}</Chip>
                  <Chip><Icon name="external" size={11} />{num(p.shares)}</Chip>
                  <Chip><Icon name="eye" size={11} />{num(p.reach)}</Chip>
                </div>
              ) : null}
              <div className="row row--wrap" style={{ gap: 6 }}>
                <Button size="sm" icon="edit" testId={`post-edit-${p.id}`} onClick={() => setEditing(p.id)}>Edit</Button>
                {p.status !== 'published' ? (
                  <Button size="sm" variant="primary" icon="send" testId={`post-publish-${p.id}`}
                    onClick={() => { commerce.publishPost(p.id); toast('Post published.', 'ok') }}>Publish now</Button>
                ) : null}
                <Button size="sm" variant="danger" icon="trash" title="Delete post" testId={`post-delete-${p.id}`}
                  onClick={() => confirm.ask('Delete this post?', 'It will be removed along with nothing else — comment rules stay.', 'Delete', () => {
                    commerce.deletePost(p.id); toast('Post deleted', 'ok')
                  })} />
                <span className="spacer" />
                <a
                  className="chip chip--automation"
                  href={href('/automation/comment-rules', { post: p.id })}
                  data-testid={`post-rules-${p.id}`}
                  title="Comment automation for this post lives in the Automation workspace"
                >
                  <Icon name="automation" size={11} />{rules.length} comment rule{rules.length === 1 ? '' : 's'}
                </a>
              </div>
            </Card>
          )
        })}
      </div>

      {composing ? <PostModal mode="create" onClose={() => setComposing(false)} /> : null}
      {edit ? <PostModal mode="edit" postId={edit.id} onClose={() => setEditing(null)} /> : null}
      {confirm.node}
    </>
  )
}

function PostModal({ mode, postId, onClose }: { mode: 'create' | 'edit'; postId?: string; onClose: () => void }) {
  const s = useApp()
  const existing = postId ? s.posts.find((p) => p.id === postId) : undefined
  const [text, setText] = useState(existing?.text ?? '')
  const [channelId, setChannelId] = useState(existing?.channelId ?? s.channels.find((c) => c.connected)?.id ?? '')
  const [status, setStatus] = useState<PostStatus>(existing?.status ?? 'draft')
  const [when, setWhen] = useState(localDateTimeValue(existing ? existing.at : new Date(Date.now() + 864e5)))
  const [err, setErr] = useState('')

  const save = () => {
    if (text.trim().length < 3) { setErr('Write something first.'); return }
    if (!channelId) { setErr('Pick a page.'); return }
    const at = status === 'scheduled' ? new Date(when).toISOString() : new Date().toISOString()
    if (existing) {
      commerce.updatePost(existing.id, { text: text.trim(), channelId, status, at })
      toast('Post updated.', 'ok')
    } else {
      commerce.createPost({ text: text.trim(), channelId, status, at, likes: 0, comments: 0, shares: 0, reach: 0 })
      toast(status === 'scheduled' ? 'Post scheduled.' : status === 'published' ? 'Post published.' : 'Draft saved.', 'ok')
    }
    onClose()
  }

  return (
    <Modal
      title={mode === 'create' ? 'New post' : 'Edit post'}
      onClose={onClose}
      testId="post-modal"
      footer={<>
        <Button onClick={onClose} testId="post-cancel">Cancel</Button>
        <Button variant="primary" icon="check" onClick={save} testId="post-save">{mode === 'create' ? 'Create' : 'Save'}</Button>
      </>}
    >
      <Field label="Page">
        <Select value={channelId} onChange={setChannelId} testId="post-channel"
          options={s.channels.map((c) => ({ value: c.id, label: `${c.name}${c.connected ? '' : ' (disconnected)'}` }))} />
      </Field>
      <Field label="Post text" hint={`${text.length} characters`}>
        <Textarea value={text} onChange={setText} rows={5} placeholder="NEW DROP 🔥 Comment MINE + size to reserve." testId="post-text" />
      </Field>
      <Field label="Status">
        <Select value={status} onChange={setStatus} testId="post-status"
          options={[{ value: 'draft' as const, label: 'Draft' }, { value: 'scheduled' as const, label: 'Scheduled' }, { value: 'published' as const, label: 'Published' }]} />
      </Field>
      {status === 'scheduled' ? (
        <Field label="Goes out"><Input value={when} onChange={setWhen} type="datetime-local" testId="post-when" /></Field>
      ) : null}
      {err ? <p className="field__err" data-testid="post-error">{err}</p> : null}
      <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>
        Want this post's comments answered automatically?{' '}
        <button type="button" className="chip chip--automation" data-testid="post-goto-rules" onClick={() => { onClose(); navigate('/automation/comment-rules') }}>
          Open Comment rules in Automation
        </button>
      </p>
    </Modal>
  )
}

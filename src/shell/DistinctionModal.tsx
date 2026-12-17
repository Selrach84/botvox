import { Icon } from '../ui/icons'
import { Button, Modal } from '../ui/primitives'
import { ROUTE_BY_ID, TWIN_NOTES, WORKSPACES } from './routes'
import { navigate } from './router'

/**
 * "What's the difference?" — the explainer that teaches the split once, then stays one
 * click away from every screen via the ribbon.
 */
export function DistinctionModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      title="Two halves, one app"
      sub="BOTVOX carries both product surfaces. Here is how to tell them apart."
      onClose={onClose}
      wide
      testId="distinction-modal"
      footer={<Button variant="primary" onClick={onClose} testId="distinction-got-it">Got it</Button>}
    >
      <div className="grid grid--2">
        {(['commerce', 'automation'] as const).map((ws) => (
          <div key={ws} className="facet" data-ws={ws}>
            <div className="facet__head">
              <Icon name={WORKSPACES[ws].icon} size={18} />
              <span className="facet__title">{WORKSPACES[ws].label}</span>
              <span className="chip">{`\u2318${ws === 'commerce' ? '1' : '2'}`}</span>
            </div>
            <p style={{ margin: '0 0 6px', fontSize: 13, fontWeight: 600 }}>{WORKSPACES[ws].tagline}</p>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--fg-1)' }}>
              {ws === 'commerce'
                ? 'Everything a person does by hand: answer a thread, take an order, pack it, ship it, report on the money.'
                : 'Everything the bot does on its own: match a keyword, run a flow, auto-reply to a comment, push a sequence.'}
            </p>
            <p style={{ margin: '8px 0 0', fontSize: 11.5, color: 'var(--fg-2)' }}>{WORKSPACES[ws].lineage}</p>
          </div>
        ))}
      </div>

      <div>
        <h3 style={{ fontSize: 13, marginBottom: 4 }}>The pairs people mix up</h3>
        <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--fg-1)' }}>
          These capabilities exist on both sides. Each screen repeats the line below, in place,
          so you never have to remember it.
        </p>
        <div className="col" style={{ gap: 10 }}>
          {TWIN_NOTES.map((t) => {
            const a = ROUTE_BY_ID.get(t.a)
            const b = ROUTE_BY_ID.get(t.b)
            if (!a || !b) return null
            return (
              <div key={t.subject} className="card" style={{ padding: 0 }}>
                <div className="card__head" style={{ padding: '9px 13px' }}>
                  <Icon name={a.icon} size={15} />
                  <span className="card__title">{t.subject}</span>
                </div>
                <div className="card__body" style={{ padding: 0 }}>
                  <div className="facets" style={{ gap: 0 }}>
                    <div className="facet" data-ws="commerce" style={{ border: 0, borderLeft: '3px solid #00b5a3', borderRadius: 0, background: 'transparent' }}>
                      <div className="facet__head">
                        <span className="facet__title">{a.label}</span>
                        <button type="button" className="chip" data-testid={`distinction-go-${a.id}`} onClick={() => { navigate(a.path); onClose() }}>
                          Open <Icon name="arrowRight" size={11} />
                        </button>
                      </div>
                      <p style={{ margin: 0, fontSize: 12.5, color: 'var(--fg-1)' }}>{t.aSays}</p>
                    </div>
                    <div className="facet" data-ws="automation" style={{ border: 0, borderLeft: '3px solid #7c5cff', borderRadius: 0, background: 'transparent' }}>
                      <div className="facet__head">
                        <span className="facet__title">{b.label}</span>
                        <button type="button" className="chip" data-testid={`distinction-go-${b.id}`} onClick={() => { navigate(b.path); onClose() }}>
                          Open <Icon name="arrowRight" size={11} />
                        </button>
                      </div>
                      <p style={{ margin: 0, fontSize: 12.5, color: 'var(--fg-1)' }}>{t.bSays}</p>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}

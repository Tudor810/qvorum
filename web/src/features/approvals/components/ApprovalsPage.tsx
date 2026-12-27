// View: UC22 – the requests waiting for the president, each with its details and the decision.
import { formatDate, strings } from '@qvorum/shared'
import { useEffect, useRef } from 'react'
import { useApprovals } from '../hooks/useApprovals'
import { nameOf } from '../utils/approval'
import { ApprovalDetails } from './ApprovalDetails'
import { DecisionForm } from './DecisionForm'

const t = strings.approvals

export function ApprovalsPage() {
  const { pending, loading, error, decidingId, outcome, decide } = useApprovals()
  const message = useRef<HTMLParagraphElement>(null)

  // The decided card disappears, so the focus and the screen move to the message.
  useEffect(() => {
    if (outcome) message.current?.focus()
  }, [outcome])

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <p className="text-muted">{t.intro}</p>
      {outcome && (
        <p
          ref={message}
          tabIndex={-1}
          className={`alert alert-${outcome.ok ? 'success' : 'danger'}`}
          role={outcome.ok ? 'status' : 'alert'}
        >
          {outcome.message}
        </p>
      )}
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && pending.length === 0 && <p className="text-muted">{t.empty}</p>}

      {pending.length > 0 && (
        <ul className="stack list-plain" aria-label={t.title}>
          {pending.map((approval) => (
            <li key={approval.id} className="card stack">
              <div className="row">
                <span className="badge badge-brand">{t.types[approval.type]}</span>
                <span className="text-sm text-muted">{t.requestedOn(formatDate(approval.createdAt))}</span>
              </div>
              <h3>{nameOf(approval)}</h3>
              <ApprovalDetails approval={approval} />
              <DecisionForm
                name={nameOf(approval)}
                isVote={approval.type === 'VOTE_RESULT'}
                saving={decidingId !== null}
                onDecide={(input) => decide(approval, input)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

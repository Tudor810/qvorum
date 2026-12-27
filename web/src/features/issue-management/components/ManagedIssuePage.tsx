// View: UC17 – one issue as the administrator sees it: assign a company, or move the status forward.
import { strings } from '@qvorum/shared'
import { Link, useParams } from 'react-router'
import { IssueDetails } from '../../issues'
import { useManagedIssue } from '../hooks/useManagedIssue'
import { AssignForm } from './AssignForm'
import { StatusForm } from './StatusForm'

const t = strings.issueManagement

export function ManagedIssuePage() {
  const { id } = useParams()
  // A new page state per issue: a live notification can open another one from here.
  return <Issue key={id} id={Number(id)} />
}

function Issue({ id }: { id: number }) {
  const { issue, companies, loading, error, next, saving, saveError, done, assign, moveForward } = useManagedIssue(id)

  return (
    <section className="stack">
      <p>
        <Link to="/admin/issues">← {t.backToList}</Link>
      </p>
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {(error ?? saveError) && (
        <p className="alert alert-danger" role="alert">
          {error ?? saveError}
        </p>
      )}
      {done && (
        <p className="alert alert-success" role="status">
          {done}
        </p>
      )}

      {issue && (
        <>
          <IssueDetails issue={issue} />
          {/* key: after each change the forms start again, empty. */}
          {next && (
            <>
              <AssignForm
                key={`assign-${issue.history.length}`}
                issue={issue}
                companies={companies}
                saving={saving}
                onAssign={assign}
              />
              <StatusForm key={`status-${issue.history.length}`} next={next} saving={saving} onSubmit={moveForward} />
            </>
          )}
        </>
      )}
    </section>
  )
}

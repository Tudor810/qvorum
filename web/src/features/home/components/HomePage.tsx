// View: the resident's home page – what needs attention now, with links to the pages where to do it.
import { formatDate, formatDateTime, formatMoney, formatMonth, strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { StatusBadge } from '../../../components/StatusBadge'
import { useHomeSummary } from '../hooks/useHomeSummary'
import { useLiveVersion } from '../hooks/useLiveVersion'
import { SummaryCard } from './SummaryCard'

const t = strings.home

/** Items listed on a card; the rest are on the feature's page. */
const MAX_ITEMS = 3

/** A live notification means something changed: the new key loads the cards again. */
export function HomePage() {
  return <HomeSummary key={useLiveVersion()} />
}

function HomeSummary() {
  const { firstName, hasApartment, month, bill, meters, votes, notices, issues } = useHomeSummary()

  return (
    <section className="stack">
      <h2>{strings.residentNav.home}</h2>
      <p className="text-muted">{t.welcome(firstName)}</p>

      <div className="card-grid">
        <SummaryCard title={strings.residentNav.bills} to="/bills" loading={bill.loading} error={bill.error}>
          {!hasApartment ? (
            <p className="text-muted">{strings.bills.noApartment}</p>
          ) : bill.toPay ? (
            <>
              <div className="row">
                <strong>{formatMoney(bill.toPay.total)}</strong>
                {bill.overdue && <span className="badge badge-danger">{t.overdue}</span>}
              </div>
              <p className="text-sm text-muted">
                {strings.bills.billFor(formatMonth(bill.toPay.month))} · {strings.bills.due}:{' '}
                {formatDate(bill.toPay.dueDate)}
              </p>
              <div className="row">
                <Link
                  to={`/bills/${bill.toPay.month}/pay`}
                  className="btn btn-primary btn-sm"
                  aria-label={strings.pay.payFor(formatMonth(bill.toPay.month))}
                >
                  {strings.pay.pay}
                </Link>
              </div>
            </>
          ) : (
            <p className="text-muted">{bill.hasBills ? t.allPaid : strings.bills.empty}</p>
          )}
        </SummaryCard>

        <SummaryCard title={strings.residentNav.meters} to="/meters" loading={meters.loading} error={meters.error}>
          {!hasApartment ? (
            <p className="text-muted">{strings.meters.noApartment}</p>
          ) : meters.toRead.length > 0 ? (
            <>
              <p>{t.readingsMissing(formatMonth(month))}</p>
              <ul className="stack list-plain">
                {meters.toRead.map((meter) => (
                  <li key={meter.id}>
                    <Link to={`/meters/${meter.id}`}>{strings.meters.types[meter.type]}</Link>
                    <span className="text-sm text-muted"> · {meter.serialNumber}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted">{meters.hasMeters ? t.readingsSent(formatMonth(month)) : strings.meters.empty}</p>
          )}
        </SummaryCard>

        <SummaryCard title={strings.residentNav.votes} to="/votes" loading={votes.loading} error={votes.error}>
          {votes.toCast.length > 0 ? (
            <>
              <p>{t.votesToCast(votes.toCast.length)}</p>
              <ul className="stack list-plain">
                {votes.toCast.slice(0, MAX_ITEMS).map((vote) => (
                  <li key={vote.id}>
                    <Link to={`/votes/${vote.id}`}>{vote.title}</Link>
                    <p className="text-sm text-muted">
                      {strings.votes.openUntil} {formatDateTime(vote.deadline)}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted">{t.noVotesToCast}</p>
          )}
        </SummaryCard>

        <SummaryCard
          title={strings.residentNav.noticeBoard}
          to="/notice-board"
          loading={notices.loading}
          error={notices.error}
        >
          {notices.unread.length > 0 ? (
            <>
              <p>{t.unreadNotices(notices.unread.length)}</p>
              <ul className="stack list-plain">
                {notices.unread.slice(0, MAX_ITEMS).map((notice) => (
                  <li key={notice.id}>
                    <Link to={`/notice-board/${notice.id}`}>{notice.title}</Link>
                    <p className="text-sm text-muted">{strings.noticeBoard.typeBadge[notice.type]}</p>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted">{t.noUnreadNotices}</p>
          )}
        </SummaryCard>

        <SummaryCard title={strings.residentNav.issues} to="/issues" loading={issues.loading} error={issues.error}>
          {issues.unresolved.length > 0 ? (
            <ul className="stack list-plain">
              {issues.unresolved.slice(0, MAX_ITEMS).map((issue) => (
                <li key={issue.id}>
                  <div className="row">
                    <Link to={`/issues/${issue.id}`}>{strings.issues.categories[issue.category]}</Link>
                    <StatusBadge status={issue.status} label={strings.issues.statuses[issue.status]} />
                  </div>
                  <p className="text-sm text-muted">{issue.description}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">{t.noOpenIssues}</p>
          )}
          <div className="row">
            <Link to="/issues/new" className="btn btn-secondary btn-sm">
              {strings.issues.report}
            </Link>
          </div>
        </SummaryCard>
      </div>
    </section>
  )
}

// View: UC18 – the deadlines of a month, in a calendar and in a list with their details.
import { formatDate, formatMonth, strings } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ConfirmDelete } from '../../../components/ConfirmDelete'
import { todayIso } from '../../arrears'
import { useAssociations } from '../../associations'
import { useCalendar } from '../hooks/useCalendar'
import { reminderText, TYPE_TONES } from '../utils/deadline'
import { addMonths } from '../utils/month'
import { MonthGrid } from './MonthGrid'

const t = strings.calendar

export function CalendarPage() {
  const { selected } = useAssociations()
  if (!selected) {
    return (
      <section className="stack">
        <h2>{t.title}</h2>
        <p className="text-muted">{t.noAssociation}</p>
      </section>
    )
  }
  return <Calendar />
}

function Calendar() {
  const { month, deadlines, loading, error, deletingId, deleteError, deleted, openMonth, remove } = useCalendar()
  const saved = useSavedMessage(month)
  const done = deleted ?? (deleteError ? null : saved)

  return (
    <section className="stack">
      <div className="row row-between">
        <h2>{t.title}</h2>
        <Link to="/admin/calendar/new" className="btn btn-primary">
          {t.add}
        </Link>
      </div>
      {(error ?? deleteError) && (
        <p className="alert alert-danger" role="alert">
          {error ?? deleteError}
        </p>
      )}
      {done && (
        <p className="alert alert-success" role="status">
          {done}
        </p>
      )}

      <div className="card stack">
        <div className="row row-between">
          <h3 aria-live="polite">{formatMonth(month)}</h3>
          <div className="row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              aria-label={t.previous}
              onClick={() => openMonth(addMonths(month, -1))}
            >
              ←
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => openMonth(todayIso().slice(0, 7))}
            >
              {t.today}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              aria-label={t.next}
              onClick={() => openMonth(addMonths(month, 1))}
            >
              →
            </button>
          </div>
        </div>
        <MonthGrid month={month} deadlines={deadlines} />
      </div>

      <h3>{t.deadlinesOf(formatMonth(month))}</h3>
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {!loading && !error && deadlines.length === 0 && <p className="text-muted">{t.empty}</p>}
      {deadlines.length > 0 && (
        <ul className="stack list-plain" aria-label={t.deadlinesOf(formatMonth(month))}>
          {deadlines.map((deadline) => (
            <li key={deadline.id} className="card stack">
              <div className="row">
                <span className={`badge badge-${TYPE_TONES[deadline.type]}`}>{t.types[deadline.type]}</span>
                <span className="text-sm text-muted">
                  {formatDate(deadline.dueDate)} · {reminderText(deadline.remindDaysBefore)}
                </span>
              </div>
              <h4>{deadline.title}</h4>
              {deadline.description && <p className="pre-line">{deadline.description}</p>}
              <div className="row">
                <Link
                  to={`/admin/calendar/${deadline.id}/edit`}
                  className="btn btn-secondary btn-sm"
                  aria-label={t.editFor(deadline.title)}
                >
                  {t.edit}
                </Link>
                <ConfirmDelete
                  label={t.deleteFor(deadline.title)}
                  question={t.confirmDelete(deadline.title)}
                  loading={deletingId === deadline.id}
                  onConfirm={() => remove(deadline)}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** What the form page just saved, while its month stays open. */
function useSavedMessage(month: string): string | null {
  const navigate = useNavigate()
  const incoming = (useLocation().state as { message?: string } | null)?.message ?? null
  const [saved] = useState({ message: incoming, month })

  // The browser keeps the message in its history: without this, a refresh would show it again.
  useEffect(() => {
    if (incoming) void navigate({ search: `?month=${month}` }, { replace: true, state: null })
  }, [incoming, month, navigate])

  return saved.month === month ? saved.message : null
}

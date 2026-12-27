// View: UC18 – add a deadline (/admin/calendar/new) or edit one (/admin/calendar/:id/edit).
import { DEADLINE_TYPES, strings, type Deadline, type DeadlineType } from '@qvorum/shared'
import { useId } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FormField } from '../../../components/FormField'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { useAssociations } from '../../associations'
import { useDeadline } from '../hooks/useDeadline'
import { useDeadlineForm } from '../hooks/useDeadlineForm'

const t = strings.calendar

export function DeadlineFormPage() {
  const { id } = useParams()
  const { selected } = useAssociations()
  const { deadline, loading, error } = useDeadline(id)
  const problem = selected ? error : t.noAssociation

  return (
    <section className="stack">
      <p>
        <Link to={deadline ? calendarPath(deadline) : '/admin/calendar'}>← {t.backToCalendar}</Link>
      </p>
      <h2>{id === undefined ? t.add : t.editTitle}</h2>
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {problem && (
        <p className="alert alert-danger" role="alert">
          {problem}
        </p>
      )}
      {!loading && !problem && <DeadlineForm key={id ?? 'new'} deadline={deadline} />}
    </section>
  )
}

/** The calendar, at the month of this deadline. */
const calendarPath = ({ dueDate }: Deadline) => `/admin/calendar?month=${dueDate.slice(0, 7)}`

function DeadlineForm({ deadline }: { deadline?: Deadline }) {
  const navigate = useNavigate()
  const { values, errors, error, loading, refusals, change, submit } = useDeadlineForm(deadline)
  const form = useFocusFirstError(refusals)
  const id = useId()

  return (
    <form
      ref={form}
      className="card stack"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        const saved = await submit()
        if (saved) void navigate(calendarPath(saved), { state: { message: t.saved(saved.title) } })
      }}
    >
      <FormField
        label={t.name}
        maxLength={150}
        value={values.title}
        onChange={(v) => change('title', v)}
        error={errors.title}
      />
      <div className="form-grid">
        <FormField
          label={t.dueDate}
          type="date"
          value={values.dueDate}
          onChange={(v) => change('dueDate', v)}
          error={errors.dueDate}
        />
        <div className="field">
          <label className="label" htmlFor={`${id}-type`}>
            {t.type}
          </label>
          <select
            id={`${id}-type`}
            className="input"
            value={values.type}
            onChange={(e) => change('type', e.target.value as DeadlineType)}
          >
            {DEADLINE_TYPES.map((type) => (
              <option key={type} value={type}>
                {t.types[type]}
              </option>
            ))}
          </select>
        </div>
        <FormField
          label={t.remindDaysBefore}
          inputMode="numeric"
          maxLength={2}
          value={values.remindDaysBefore}
          onChange={(v) => change('remindDaysBefore', v)}
          error={errors.remindDaysBefore}
          hint={t.remindHint}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor={`${id}-description`}>
          {t.description}
        </label>
        <textarea
          id={`${id}-description`}
          className="input"
          rows={4}
          maxLength={1000}
          value={values.description}
          onChange={(e) => change('description', e.target.value)}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? `${id}-description-error` : undefined}
        />
        {errors.description && (
          <span id={`${id}-description-error`} className="error">
            {errors.description}
          </span>
        )}
      </div>

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {strings.common.save}
        </button>
      </div>
    </form>
  )
}

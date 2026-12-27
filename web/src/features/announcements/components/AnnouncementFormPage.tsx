// View: UC14 – publish an announcement (/admin/announcements/new) or edit one (/admin/announcements/:id/edit).
import { ANNOUNCEMENT_TYPES, strings, type Announcement, type AnnouncementType } from '@qvorum/shared'
import { useId } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FormField } from '../../../components/FormField'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { useAnnouncementForm } from '../hooks/useAnnouncementForm'
import { useManagedAnnouncements } from '../hooks/useManagedAnnouncements'

const t = strings.announcements

export function AnnouncementFormPage() {
  const { id } = useParams()
  const { hasAssociation, announcements, loading, error } = useManagedAnnouncements()
  const adding = id === undefined
  const announcement = announcements.find((a) => a.id === Number(id))
  const problem = !hasAssociation
    ? t.noAssociation
    : (error ?? (!adding && !loading && !announcement ? t.notFound : null))

  return (
    <section className="stack">
      <p>
        <Link to="/admin/announcements">← {t.backToList}</Link>
      </p>
      <h2>{adding ? t.add : t.editTitle}</h2>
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
      {!loading && !problem && <AnnouncementForm key={id ?? 'new'} announcement={announcement} />}
    </section>
  )
}

function AnnouncementForm({ announcement }: { announcement?: Announcement }) {
  const navigate = useNavigate()
  const { values, errors, error, loading, refusals, change, submit } = useAnnouncementForm(announcement)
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
        if (!saved) return
        const message = !announcement ? t.published : values.askToConfirmAgain ? t.savedAndNotified : t.saved
        navigate(`/admin/announcements/${saved.id}`, { state: { message } })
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
        <div className="field">
          <label className="label" htmlFor={`${id}-type`}>
            {t.type}
          </label>
          <select
            id={`${id}-type`}
            className="input"
            value={values.type}
            onChange={(e) => change('type', e.target.value as AnnouncementType)}
          >
            {ANNOUNCEMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {strings.noticeBoard.typeBadge[type]}
              </option>
            ))}
          </select>
        </div>
        <FormField
          label={t.eventDate}
          type="date"
          value={values.eventDate}
          onChange={(v) => change('eventDate', v)}
          error={errors.eventDate}
          hint={t.eventDateHint}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor={`${id}-content`}>
          {t.content}
        </label>
        <textarea
          id={`${id}-content`}
          className="input"
          rows={8}
          value={values.content}
          onChange={(e) => change('content', e.target.value)}
          aria-invalid={errors.content ? true : undefined}
          aria-describedby={errors.content ? `${id}-content-error` : undefined}
        />
        {errors.content && (
          <span id={`${id}-content-error`} className="error">
            {errors.content}
          </span>
        )}
      </div>

      {announcement && (
        <div className="field">
          <label className="row">
            <input
              type="checkbox"
              checked={values.askToConfirmAgain}
              onChange={(e) => change('askToConfirmAgain', e.target.checked)}
              aria-describedby={`${id}-again-hint`}
            />
            {t.askToConfirmAgain}
          </label>
          <span id={`${id}-again-hint`} className="hint">
            {t.askToConfirmAgainHint(announcement.readCount)}
          </span>
        </div>
      )}

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {announcement ? strings.common.save : t.publish}
        </button>
      </div>
    </form>
  )
}

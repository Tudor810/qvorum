// View: UC10 – the "Report an issue" form: category, description and an optional photo.
import { ISSUE_CATEGORIES, strings, type IssueCategory } from '@qvorum/shared'
import { useId, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useReportIssue } from '../hooks/useReportIssue'

const t = strings.issues

export function ReportIssuePage() {
  const { values, fieldErrors, error, loading, preview, change, submit } = useReportIssue()
  const navigate = useNavigate()
  const id = useId()
  // Changing the key empties the file input, so the same photo can be chosen again after removing it.
  const [fileInputKey, setFileInputKey] = useState(0)

  const describedBy = (name: string, hasHint: boolean, hasError: boolean) =>
    hasError ? `${id}-${name}-error` : hasHint ? `${id}-${name}-hint` : undefined

  return (
    <section className="stack">
      <p>
        <Link to="/issues">← {t.backToList}</Link>
      </p>

      <form
        className="card stack"
        noValidate
        aria-labelledby={`${id}-title`}
        onSubmit={async (e) => {
          e.preventDefault()
          const issue = await submit()
          if (issue) navigate(`/issues/${issue.id}`, { replace: true, state: { justSent: true } })
        }}
      >
        <h2 id={`${id}-title`}>{t.newTitle}</h2>
        <p className="text-sm text-muted">{t.newIntro}</p>

        <div className="field">
          <label className="label" htmlFor={`${id}-category`}>
            {t.category}
          </label>
          <select
            id={`${id}-category`}
            className="input"
            value={values.category}
            onChange={(e) => change('category', e.target.value as IssueCategory | '')}
            aria-invalid={fieldErrors.category ? true : undefined}
            aria-describedby={describedBy('category', false, !!fieldErrors.category)}
          >
            <option value="">{t.categoryPlaceholder}</option>
            {ISSUE_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {t.categories[category]}
              </option>
            ))}
          </select>
          {fieldErrors.category && (
            <span id={`${id}-category-error`} className="error">
              {fieldErrors.category}
            </span>
          )}
        </div>

        <div className="field">
          <label className="label" htmlFor={`${id}-description`}>
            {t.description}
          </label>
          <textarea
            id={`${id}-description`}
            className="input"
            rows={5}
            value={values.description}
            onChange={(e) => change('description', e.target.value)}
            aria-invalid={fieldErrors.description ? true : undefined}
            aria-describedby={describedBy('description', true, !!fieldErrors.description)}
          />
          {fieldErrors.description ? (
            <span id={`${id}-description-error`} className="error">
              {fieldErrors.description}
            </span>
          ) : (
            <span id={`${id}-description-hint`} className="hint">
              {t.descriptionHint}
            </span>
          )}
        </div>

        <div className="field">
          <label className="label" htmlFor={`${id}-photo`}>
            {t.photo}
          </label>
          <input
            key={fileInputKey}
            id={`${id}-photo`}
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => change('photo', e.target.files?.[0] ?? null)}
            aria-invalid={fieldErrors.photo ? true : undefined}
            aria-describedby={describedBy('photo', true, !!fieldErrors.photo)}
          />
          {fieldErrors.photo ? (
            <span id={`${id}-photo-error`} className="error">
              {fieldErrors.photo}
            </span>
          ) : (
            <span id={`${id}-photo-hint`} className="hint">
              {t.photoHint}
            </span>
          )}
          {values.photo && (
            <div className="row">
              {preview && <img src={preview} alt={t.photoPreview} style={{ maxWidth: 160, borderRadius: 8 }} />}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  change('photo', null)
                  setFileInputKey((k) => k + 1)
                }}
              >
                {t.removePhoto}
              </button>
            </div>
          )}
        </div>

        {error && (
          <p className="alert alert-danger" role="alert">
            {error}
          </p>
        )}

        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {t.submit}
          </button>
        </div>
      </form>
    </section>
  )
}

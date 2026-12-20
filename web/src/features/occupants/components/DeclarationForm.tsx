// View: "Declare a change" — the new number and the month it applies from.
import { strings, type OccupancyDeclaration } from '@qvorum/shared'
import { useId } from 'react'
import { useDeclarationForm } from '../hooks/useDeclarationForm'

const t = strings.occupants

interface DeclarationFormProps {
  apartmentId: number
  current: OccupancyDeclaration | null
  onSaved: (declaration: OccupancyDeclaration) => void
}

export function DeclarationForm({ apartmentId, current, onSaved }: DeclarationFormProps) {
  const { values, fieldErrors, error, saved, loading, change, submit } = useDeclarationForm(
    apartmentId,
    current,
    onSaved,
  )
  const id = useId()

  return (
    <form
      className="card stack"
      noValidate
      aria-labelledby={`${id}-title`}
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <h3 id={`${id}-title`}>{t.formTitle}</h3>

      <div className="field">
        <label className="label" htmlFor={`${id}-occupants`}>
          {t.count}
        </label>
        <input
          id={`${id}-occupants`}
          className="input"
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          value={values.occupants}
          onChange={(e) => change('occupants', e.target.value)}
          aria-invalid={fieldErrors.occupants ? true : undefined}
          aria-describedby={fieldErrors.occupants ? `${id}-occupants-error` : undefined}
        />
        {fieldErrors.occupants && (
          <span id={`${id}-occupants-error`} className="error">
            {fieldErrors.occupants}
          </span>
        )}
      </div>

      <div className="field">
        <label className="label" htmlFor={`${id}-month`}>
          {t.validFrom}
        </label>
        <input
          id={`${id}-month`}
          className="input"
          type="month"
          value={values.month}
          onChange={(e) => change('month', e.target.value)}
          aria-invalid={fieldErrors.month ? true : undefined}
          aria-describedby={`${id}-month-${fieldErrors.month ? 'error' : 'hint'}`}
        />
        {fieldErrors.month ? (
          <span id={`${id}-month-error`} className="error">
            {fieldErrors.month}
          </span>
        ) : (
          <span id={`${id}-month-hint`} className="hint">
            {t.validFromHint}
          </span>
        )}
      </div>

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="alert alert-success" role="status">
          {t.saved}
        </p>
      )}

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {t.submit}
        </button>
      </div>
    </form>
  )
}

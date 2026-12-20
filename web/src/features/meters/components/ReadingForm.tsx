// View: "Send this month's reading" — the value on the display and a photo of the meter (both required).
import { strings, type MeterReading } from '@qvorum/shared'
import { useId } from 'react'
import { useReadingForm } from '../hooks/useReadingForm'
import { formatReading } from '../utils/reading'

const t = strings.meters

export function ReadingForm({ meterId, onSaved }: { meterId: number; onSaved: (reading: MeterReading) => void }) {
  const { values, fieldErrors, error, saved, loading, preview, resetCount, change, submit } = useReadingForm(
    meterId,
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
        <label className="label" htmlFor={`${id}-value`}>
          {t.value} ({t.unit})
        </label>
        <input
          id={`${id}-value`}
          className="input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={values.value}
          onChange={(e) => change('value', e.target.value)}
          aria-invalid={fieldErrors.value ? true : undefined}
          aria-describedby={`${id}-value-${fieldErrors.value ? 'error' : 'hint'}`}
        />
        {fieldErrors.value ? (
          <span id={`${id}-value-error`} className="error">
            {fieldErrors.value}
          </span>
        ) : (
          <span id={`${id}-value-hint`} className="hint">
            {t.valueHint}
          </span>
        )}
      </div>

      <div className="field">
        <label className="label" htmlFor={`${id}-photo`}>
          {t.photo}
        </label>
        {/* capture: on phones the camera opens directly. The key empties the input after a reading is sent. */}
        <input
          key={resetCount}
          id={`${id}-photo`}
          type="file"
          accept="image/jpeg,image/png"
          capture="environment"
          onChange={(e) => change('photo', e.target.files?.[0] ?? null)}
          aria-invalid={fieldErrors.photo ? true : undefined}
          aria-describedby={`${id}-photo-${fieldErrors.photo ? 'error' : 'hint'}`}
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
        {preview && <img src={preview} alt={strings.issues.photoPreview} style={{ maxWidth: 200, borderRadius: 8 }} />}
      </div>

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="alert alert-success" role="status">
          {t.saved(formatReading(saved.consumption))}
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

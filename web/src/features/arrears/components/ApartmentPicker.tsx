// View: opens any apartment to record a cash payment, also one that is not in arrears.
import { strings } from '@qvorum/shared'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { useApartmentOptions } from '../hooks/useApartmentOptions'

const t = strings.arrears

export function ApartmentPicker() {
  const { apartments, loading, error } = useApartmentOptions()
  const [apartmentId, setApartmentId] = useState('')
  const [missing, setMissing] = useState(false)
  const navigate = useNavigate()
  const id = useId()

  return (
    <form
      className="card stack"
      noValidate
      aria-labelledby={`${id}-title`}
      onSubmit={(e) => {
        e.preventDefault()
        setMissing(!apartmentId)
        // Without the chosen date: the payment is about today.
        if (apartmentId) void navigate(apartmentId)
      }}
    >
      <h3 id={`${id}-title`}>{t.pickTitle}</h3>
      <p className="text-sm text-muted">{t.pickIntro}</p>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <div className="field input-short">
          <label className="label" htmlFor={`${id}-apartment`}>
            {t.apartment}
          </label>
          <select
            id={`${id}-apartment`}
            className="input"
            value={apartmentId}
            disabled={loading}
            onChange={(e) => {
              setApartmentId(e.target.value)
              setMissing(false)
            }}
            aria-invalid={missing ? true : undefined}
            aria-describedby={missing ? `${id}-error` : undefined}
          >
            <option value="">{t.pickPlaceholder}</option>
            {apartments.map((a) => (
              <option key={a.id} value={a.id}>
                {t.pickOption(a.number, a.residentName)}
              </option>
            ))}
          </select>
          {missing && (
            <span id={`${id}-error`} className="error" role="alert">
              {t.pickRequired}
            </span>
          )}
        </div>
      </div>
      <div className="row">
        <button type="submit" className="btn btn-secondary" disabled={loading}>
          {t.pickOpen}
        </button>
      </div>
    </form>
  )
}

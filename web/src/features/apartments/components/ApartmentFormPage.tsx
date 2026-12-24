// View: UC12 – add an apartment (/admin/apartments/new) or edit one (/admin/apartments/:id/edit).
import { strings, type Apartment, type Staircase } from '@qvorum/shared'
import { useId } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FormField } from '../../../components/FormField'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { useApartmentForm } from '../hooks/useApartmentForm'
import { useApartments } from '../hooks/useApartments'
import type { ApartmentTexts } from '../types'
import { MeterFields } from './MeterFields'

const t = strings.apartments

export function ApartmentFormPage() {
  const { id } = useParams()
  // The contract has no "one apartment" endpoint: it comes from the list.
  const { hasAssociation, apartments, staircases, loading, error } = useApartments()
  const apartment = apartments.find((a) => a.id === Number(id))
  const adding = id === undefined
  const problem = !hasAssociation ? t.noAssociation : (error ?? (!adding && !loading && !apartment ? t.notFound : null))

  return (
    <section className="stack">
      <p>
        <Link to="/admin/apartments">← {t.backToList}</Link>
      </p>
      <h2>{adding ? t.addTitle : apartment ? t.editTitle(apartment.number) : t.title}</h2>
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
      {!loading && !problem && <ApartmentForm key={id ?? 'new'} apartment={apartment} staircases={staircases} />}
    </section>
  )
}

function ApartmentForm({ apartment, staircases }: { apartment?: Apartment; staircases: Staircase[] }) {
  const navigate = useNavigate()
  const staircaseId = useId()
  const model = useApartmentForm(apartment, staircases)
  const { values, errors, error, loading, refusals, change, changeStaircase, submit } = model
  const form = useFocusFirstError(refusals)

  const field = (name: keyof ApartmentTexts) => ({
    value: values[name],
    onChange: (value: string) => change(name, value),
    error: errors[name],
  })

  return (
    <form
      ref={form}
      className="card stack"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        const saved = await submit()
        if (saved) navigate('/admin/apartments', { state: { saved: saved.number } })
      }}
    >
      <div className="form-grid">
        <FormField label={t.number} maxLength={10} {...field('number')} />
        <div className="field">
          <label className="label" htmlFor={staircaseId}>
            {t.staircase}
          </label>
          <select
            id={staircaseId}
            className="input"
            value={values.staircaseId}
            onChange={(e) => changeStaircase(Number(e.target.value))}
          >
            {staircases.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <FormField label={t.floor} hint={t.floorHint} {...field('floor')} />
        <FormField label={t.area} inputMode="decimal" {...field('area')} />
        <FormField label={t.share} hint={t.shareHint} inputMode="decimal" {...field('share')} />
      </div>

      <MeterFields model={model} />

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {apartment ? strings.common.save : t.add}
        </button>
      </div>
    </form>
  )
}

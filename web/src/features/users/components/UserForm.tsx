// View: the user's details. The email and the role are asked only for a new user.
import { strings, type Apartment, type Staircase, type User } from '@qvorum/shared'
import { useId } from 'react'
import { useNavigate } from 'react-router'
import { FormField } from '../../../components/FormField'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { useUserForm } from '../hooks/useUserForm'
import type { UserValues } from '../types'
import { availableApartments, fullName } from '../utils/user'

const t = strings.users
const p = strings.profile

interface UserFormProps {
  /** undefined: add a new user. */
  user?: User
  apartments: Apartment[]
  staircases: Staircase[]
}

export function UserForm({ user, apartments, staircases }: UserFormProps) {
  const navigate = useNavigate()
  const { values, errors, error, loading, refusals, change, submit } = useUserForm(user)
  const form = useFocusFirstError(refusals)
  const id = useId()

  // What every text field needs, so it is not repeated for each one.
  const field = (name: keyof UserValues) => ({
    value: values[name],
    onChange: (value: string) => change(name, value),
    error: errors[name],
  })
  const staircaseName = (a: Apartment) => staircases.find((s) => s.id === a.staircaseId)?.name ?? ''

  return (
    <form
      ref={form}
      className="card stack"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        const saved = await submit()
        if (!saved) return
        const message = user ? t.saved(fullName(saved)) : t.created(fullName(saved))
        navigate('/admin/users', { state: { message } })
      }}
    >
      <div className="form-grid">
        <FormField label={p.firstName} maxLength={100} {...field('firstName')} />
        <FormField label={p.lastName} maxLength={100} {...field('lastName')} />
        {!user && <FormField label={p.email} type="email" maxLength={255} {...field('email')} />}
        <FormField label={p.phone} type="tel" maxLength={20} {...field('phone')} />

        {!user && (
          <div className="field">
            <label className="label" htmlFor={`${id}-role`}>
              {t.role}
            </label>
            <select
              id={`${id}-role`}
              className="input"
              value={values.role}
              onChange={(e) => change('role', e.target.value)}
            >
              <option value="RESIDENT">{t.roles.RESIDENT}</option>
              <option value="PRESIDENT">{t.roles.PRESIDENT}</option>
            </select>
          </div>
        )}

        <div className="field">
          <label className="label" htmlFor={`${id}-apartment`}>
            {t.apartment}
          </label>
          <select
            id={`${id}-apartment`}
            className="input"
            value={values.apartmentId}
            onChange={(e) => change('apartmentId', e.target.value)}
            aria-invalid={errors.apartmentId ? true : undefined}
            aria-describedby={`${id}-apartment-message`}
          >
            <option value="">{values.role === 'PRESIDENT' ? t.noApartment : t.chooseApartment}</option>
            {availableApartments(apartments, user).map((a) => (
              <option key={a.id} value={a.id}>
                {t.apartmentOption(a.number, staircaseName(a))}
              </option>
            ))}
          </select>
          <span id={`${id}-apartment-message`} className={errors.apartmentId ? 'error' : 'hint'}>
            {errors.apartmentId ?? t.apartmentHint}
          </span>
        </div>
      </div>

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {user ? strings.common.save : t.add}
        </button>
      </div>
    </form>
  )
}
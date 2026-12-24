// View: UC11 – a new administrator creates an account together with the first association.
import { strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { FormField } from '../../../components/FormField'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { useRegister } from '../hooks/useRegister'
import type { AdministratorValues } from '../types'
import { AssociationFields } from './AssociationFields'

const t = strings.register
const p = strings.profile

export function RegisterPage() {
  const { values, errors, association, error, loading, doneMessage, refusals, change, submit } = useRegister()
  const form = useFocusFirstError(refusals)

  if (doneMessage) {
    return (
      <section className="card stack">
        <h2>{t.checkEmail}</h2>
        <p role="status">{doneMessage}</p>
        <p>
          <Link to="/login">{t.backToLogin}</Link>
        </p>
      </section>
    )
  }

  const field = (name: keyof AdministratorValues) => ({
    value: values[name],
    onChange: (value: string) => change(name, value),
    error: errors[name],
  })

  return (
    <form
      ref={form}
      className="card stack form-wide"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <h2>{t.title}</h2>
      <p className="text-muted">{t.intro}</p>

      <fieldset className="fieldset stack">
        <legend>
          <h3>{t.yourDetails}</h3>
        </legend>
        <div className="form-grid">
          <FormField label={p.firstName} autoComplete="given-name" {...field('firstName')} />
          <FormField label={p.lastName} autoComplete="family-name" {...field('lastName')} />
          <FormField label={p.email} type="email" autoComplete="email" {...field('email')} />
          <FormField label={p.phone} type="tel" autoComplete="tel" {...field('phone')} />
          <FormField
            label={t.password}
            type="password"
            autoComplete="new-password"
            hint={strings.changePassword.rules}
            {...field('password')}
          />
          <FormField label={t.confirmPassword} type="password" autoComplete="new-password" {...field('confirmPassword')} />
        </div>
      </fieldset>

      <AssociationFields model={association} />

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
        {t.submit}
      </button>
      <p className="text-sm text-muted">
        {t.haveAccount} <Link to="/login">{strings.auth.logIn}</Link>
      </p>
    </form>
  )
}

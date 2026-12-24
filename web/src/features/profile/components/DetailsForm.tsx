// View: "Personal details" — name and phone; the email is shown here and changed in the other form.
import { strings, type User } from '@qvorum/shared'
import { useDetailsForm } from '../hooks/useDetailsForm'
import { FormField } from '../../../components/FormField'

const t = strings.profile

export function DetailsForm({ profile, onSaved }: { profile: User; onSaved: (user: User) => void }) {
  const { values, fieldErrors, error, saved, loading, change, submit } = useDetailsForm(profile, onSaved)

  return (
    <form
      className="card stack"
      noValidate
      aria-labelledby="profile-details-title"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <h3 id="profile-details-title">{t.detailsTitle}</h3>

      <FormField
        label={t.firstName}
        autoComplete="given-name"
        value={values.firstName}
        onChange={(v) => change('firstName', v)}
        error={fieldErrors.firstName}
      />
      <FormField
        label={t.lastName}
        autoComplete="family-name"
        value={values.lastName}
        onChange={(v) => change('lastName', v)}
        error={fieldErrors.lastName}
      />
      <FormField
        label={t.phone}
        type="tel"
        autoComplete="tel"
        value={values.phone}
        onChange={(v) => change('phone', v)}
        error={fieldErrors.phone}
        hint={t.phoneHint}
      />
      <div className="field">
        <span className="label">{t.email}</span>
        <span>{profile.email}</span>
      </div>

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="alert alert-success" role="status">
          {t.detailsSaved}
        </p>
      )}

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {t.saveDetails}
        </button>
      </div>
    </form>
  )
}

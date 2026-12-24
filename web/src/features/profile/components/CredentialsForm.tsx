// View: "Email and password" — needs the current password, then a new email, a new password, or both.
import { strings, type User } from '@qvorum/shared'
import { useCredentialsForm } from '../hooks/useCredentialsForm'
import { FormField } from '../../../components/FormField'

const t = strings.profile

export function CredentialsForm({ profile, onSaved }: { profile: User; onSaved: (user: User) => void }) {
  const { values, fieldErrors, error, saved, loading, change, submit } = useCredentialsForm(profile, onSaved)

  return (
    <form
      className="card stack"
      noValidate
      aria-labelledby="profile-credentials-title"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <h3 id="profile-credentials-title">{t.credentialsTitle}</h3>
      <p className="text-sm text-muted">{t.credentialsIntro}</p>

      <FormField
        label={t.currentPassword}
        type="password"
        autoComplete="current-password"
        value={values.currentPassword}
        onChange={(v) => change('currentPassword', v)}
        error={fieldErrors.currentPassword}
      />
      <FormField
        label={t.newEmail}
        type="email"
        autoComplete="email"
        value={values.newEmail}
        onChange={(v) => change('newEmail', v)}
        error={fieldErrors.newEmail}
      />
      <FormField
        label={t.newPassword}
        type="password"
        autoComplete="new-password"
        value={values.newPassword}
        onChange={(v) => change('newPassword', v)}
        error={fieldErrors.newPassword}
        hint={strings.changePassword.rules}
      />
      {values.newPassword && (
        <FormField
          label={t.confirmPassword}
          type="password"
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={(v) => change('confirmPassword', v)}
          error={fieldErrors.confirmPassword}
        />
      )}

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="alert alert-success" role="status">
          {t.credentialsSaved}
        </p>
      )}

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {t.saveCredentials}
        </button>
      </div>
    </form>
  )
}

// View: change the user's email, or send them a new temporary password.
import { strings, type User } from '@qvorum/shared'
import { FormField } from '../../../components/FormField'
import { useUserCredentials } from '../hooks/useUserCredentials'

const t = strings.users

export function UserCredentialsForm({ user }: { user: User }) {
  const { email, newEmail, setNewEmail, resetPassword, setResetPassword, emailError, error, done, loading, submit } =
    useUserCredentials(user)

  return (
    <form
      className="card stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <h3>{t.credentialsTitle}</h3>
      <p className="text-sm text-muted">{t.credentialsIntro}</p>
      <p>
        {t.currentEmail}: <strong>{email}</strong>
      </p>
      <FormField
        label={t.newEmail}
        type="email"
        maxLength={255}
        value={newEmail}
        onChange={setNewEmail}
        error={emailError}
      />
      <label className="row">
        <input type="checkbox" checked={resetPassword} onChange={(e) => setResetPassword(e.target.checked)} />
        {t.resetPassword}
      </label>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {done && (
        <p className="alert alert-success" role="status">
          {t.notified(user.phone !== null)}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-secondary" disabled={loading}>
          {t.changeCredentials}
        </button>
      </div>
    </form>
  )
}
// View: the first-login page where the temporary password is replaced (contract: PUT /me/password).
import { strings } from '@qvorum/shared'
import { useId, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { PasswordInput } from '../../../components/PasswordInput'
import { useAuth } from '../hooks/useAuth'
import { useChangePassword, type ChangePasswordInput } from '../hooks/useChangePassword'
import { homePathFor } from '../utils/routes'

const FIELDS: { name: keyof ChangePasswordInput; label: string; autoComplete: string }[] = [
  { name: 'currentPassword', label: strings.changePassword.currentPassword, autoComplete: 'current-password' },
  { name: 'newPassword', label: strings.changePassword.newPassword, autoComplete: 'new-password' },
  { name: 'confirmPassword', label: strings.changePassword.confirmPassword, autoComplete: 'new-password' },
]

export function ChangePasswordForm() {
  const { loading, error, fieldErrors, submit } = useChangePassword()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const id = useId()
  const [values, setValues] = useState<ChangePasswordInput>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })

  const update = (name: keyof ChangePasswordInput) => (e: ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [name]: e.target.value }))

  return (
    <form
      className="card stack"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        // The context updates after this render, so compute the home page from the changed user.
        if ((await submit(values)) && user) navigate(homePathFor({ ...user, mustChangePassword: false }), { replace: true })
      }}
    >
      <h2>{strings.changePassword.title}</h2>
      <p className="text-sm text-muted">{strings.changePassword.intro}</p>

      {FIELDS.map(({ name, label, autoComplete }) => {
        const inputId = `${id}-${name}`
        const errorId = `${inputId}-error`
        const hintId = `${inputId}-hint`
        const showHint = name === 'newPassword' && !fieldErrors[name]
        return (
          <div className="field" key={name}>
            <label className="label" htmlFor={inputId}>
              {label}
            </label>
            <PasswordInput
              id={inputId}
              autoComplete={autoComplete}
              value={values[name]}
              onChange={update(name)}
              aria-invalid={fieldErrors[name] ? true : undefined}
              aria-describedby={fieldErrors[name] ? errorId : showHint ? hintId : undefined}
            />
            {fieldErrors[name] ? (
              <span id={errorId} className="error">
                {fieldErrors[name]}
              </span>
            ) : (
              showHint && (
                <span id={hintId} className="hint">
                  {strings.changePassword.rules}
                </span>
              )
            )}
          </div>
        )
      })}

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
        {strings.changePassword.submit}
      </button>
      <button type="button" className="btn btn-ghost btn-block" onClick={() => void logout()}>
        {strings.auth.logOut}
      </button>
    </form>
  )
}

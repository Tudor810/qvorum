import { useId, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { strings } from '@qvorum/shared'
import { PasswordInput } from '../../../components/PasswordInput'
import { useLogin } from '../hooks/useLogin'
import { homePathFor } from '../utils/routes'

export function LoginForm() {
  const { loading, error, fieldErrors, submit } = useLogin()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const id = useId()
  const emailInputId = `${id}-email`
  const emailErrorId = `${id}-email-error`
  const passwordInputId = `${id}-password`
  const passwordErrorId = `${id}-password-error`
  
  return (
    <form className="card stack" onSubmit={async (e) => {
      e.preventDefault()
      const user = await submit({ email, password })
      // replace: the Back button should not return to the login form.
      if (user) navigate(homePathFor(user), { replace: true })
    }} noValidate>
      <h2>{strings.auth.title}</h2>

      <div className="field">
        <label className="label" htmlFor={emailInputId}>
          {strings.auth.email}
        </label>
        <input
          id={emailInputId}
          className="input"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? emailErrorId : undefined}
        />
        {fieldErrors.email && (
          <span id={emailErrorId} className="error">
            {fieldErrors.email}
          </span>
        )}
      </div>

      <div className="field">
        <label className="label" htmlFor={passwordInputId}>
          {strings.auth.password}
        </label>
        <PasswordInput
          id={passwordInputId}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
        />
        {fieldErrors.password && (
          <span id={passwordErrorId} className="error">
            {fieldErrors.password}
          </span>
        )}
      </div>

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
        {strings.auth.logIn}
      </button>

      <p className="text-sm text-muted">
        {strings.register.invite} <Link to="/register">{strings.register.createAccount}</Link>
      </p>
    </form>
  )
}
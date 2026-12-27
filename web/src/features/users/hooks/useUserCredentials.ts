// ViewModel of the "Email and password" form (PUT /users/{id}/credentials).
import { errorMessage, fieldErrorsFrom, isEmail, strings, type User } from '@qvorum/shared'
import { useState } from 'react'
import { changeUserCredentialsRequest } from '../api/usersApi'

const t = strings.users

export function useUserCredentials(user: User) {
  /** The email the account has now; it changes after a successful submit. */
  const [email, setEmail] = useState(user.email)
  const [newEmail, setNewEmail] = useState('')
  const [resetPassword, setResetPassword] = useState(false)
  const [emailError, setEmailError] = useState<string>()
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)

  function problem(typed: string): string | undefined {
    if (!typed) return resetPassword ? undefined : t.nothingToChange
    if (!isEmail(typed)) return t.emailInvalid
    if (typed.toLowerCase() === email.toLowerCase()) return t.emailSame
  }

  async function submit() {
    const typed = newEmail.trim()
    const found = problem(typed)
    setEmailError(found)
    setError(null)
    setDone(false)
    if (found) return

    setLoading(true)
    try {
      await changeUserCredentialsRequest(user.id, { newEmail: typed || null, resetPassword })
      if (typed) setEmail(typed)
      setNewEmail('')
      setResetPassword(false)
      setDone(true)
    } catch (err) {
      const fields = fieldErrorsFrom(err, { newEmail: '' })
      if (fields.newEmail) setEmailError(fields.newEmail)
      else setError(errorMessage(err)) // 409: the email is used; 502: a message failed, nothing was changed
    } finally {
      setLoading(false)
    }
  }

  return { email, newEmail, setNewEmail, resetPassword, setResetPassword, emailError, error, done, loading, submit }
}
// ViewModel of the "Email and password" form (PUT /me/credentials). The server confirms the change by
// email and SMS and ends the user's other sessions; this session stays logged in.
import { ApiError, strings, type User } from '@qvorum/shared'
import { useState } from 'react'
import { changeCredentialsRequest } from '../api/profileApi'
import type { CredentialsValues, FieldErrors } from '../types'
import { errorMessage, fieldErrorsFrom } from '../utils/serverErrors'
import { toCredentialsInput, validateCredentials } from '../utils/validation'

const EMPTY: CredentialsValues = { currentPassword: '', newEmail: '', newPassword: '', confirmPassword: '' }

export function useCredentialsForm(profile: User, onSaved: (user: User) => void) {
  const [values, setValues] = useState<CredentialsValues>(EMPTY)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<CredentialsValues>>({})
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)

  function change(name: keyof CredentialsValues, value: string) {
    setValues((v) => ({ ...v, [name]: value }))
    setSaved(false)
  }

  async function submit() {
    const errors = validateCredentials(values, profile.email)
    setFieldErrors(errors)
    setError(null)
    setSaved(false)
    if (Object.keys(errors).length > 0) return

    setLoading(true)
    const input = toCredentialsInput(values)
    try {
      await changeCredentialsRequest(input)
      if (input.newEmail) onSaved({ ...profile, email: input.newEmail })
      setValues(EMPTY) // never keep passwords in the form after a change
      setSaved(true)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setFieldErrors({ currentPassword: strings.profile.currentWrong })
      } else if (err instanceof ApiError && err.status === 409) {
        setFieldErrors({ newEmail: strings.profile.emailTaken })
      } else {
        const fields = fieldErrorsFrom(err, values)
        setFieldErrors(fields)
        // 400 without fields, 502 (the email/SMS failed, nothing changed: the user can retry), network…
        if (Object.keys(fields).length === 0) setError(errorMessage(err))
      }
    } finally {
      setLoading(false)
    }
  }

  return { values, fieldErrors, error, saved, loading, change, submit }
}

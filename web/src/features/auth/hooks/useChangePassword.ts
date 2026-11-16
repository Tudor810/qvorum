// ViewModel of the change-password page: checks the input, calls the server, updates the auth state.
import { ApiError, NetworkError, strings } from '@qvorum/shared'
import { useState } from 'react'
import { changePasswordRequest } from '../api/authApi'
import { useAuth } from './useAuth'

export interface ChangePasswordInput {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

type FieldErrors = Partial<Record<keyof ChangePasswordInput, string>>

// The contract's rule: at least 8 characters, with a letter and a digit.
const STRONG_ENOUGH = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/

function validate({ currentPassword, newPassword, confirmPassword }: ChangePasswordInput): FieldErrors {
  const errors: FieldErrors = {}
  if (!currentPassword) errors.currentPassword = strings.changePassword.currentRequired
  if (!STRONG_ENOUGH.test(newPassword)) errors.newPassword = strings.changePassword.newWeak
  else if (newPassword === currentPassword) errors.newPassword = strings.changePassword.newSameAsCurrent
  if (confirmPassword !== newPassword) errors.confirmPassword = strings.changePassword.mismatch
  return errors
}

/** The server's own message when it sent one (e.g. a 400 explaining the rule), otherwise ours. */
function serverMessage(err: ApiError): string | null {
  const body = err.body as { message?: unknown } | undefined
  return typeof body?.message === 'string' ? body.message : null
}

export function useChangePassword() {
  const { passwordChanged } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  /** Resolves to true when the password was changed, so the view can navigate. */
  async function submit(input: ChangePasswordInput): Promise<boolean> {
    const errors = validate(input)
    setFieldErrors(errors)
    setError(null)
    if (Object.keys(errors).length > 0) return false

    setLoading(true)
    try {
      await changePasswordRequest(input.currentPassword, input.newPassword)
      passwordChanged()
      return true
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setFieldErrors({ currentPassword: strings.changePassword.currentWrong })
      } else if (err instanceof ApiError && err.status === 400) {
        setFieldErrors({ newPassword: serverMessage(err) ?? strings.changePassword.newWeak })
      } else if (err instanceof NetworkError) {
        setError(strings.auth.networkError)
      } else {
        setError(strings.common.genericError)
      }
      return false
    } finally {
      setLoading(false)
    }
  }

  return { loading, error, fieldErrors, submit }
}

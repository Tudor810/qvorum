import { strings, ApiError, errorMessage, NetworkError, type User } from '@qvorum/shared'
import { useState } from 'react'
import type { LoginCredentials } from '../types'
import { useAuth } from './useAuth'

type FieldErrors = { email?: string; password?: string }

// Deliberately loose: just checks the general shape. The server is the real validator.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate({ email, password }: LoginCredentials): FieldErrors {
  const errors: FieldErrors = {}
  if (!email.trim()) errors.email = strings.auth.emailRequired
  else if (!EMAIL_SHAPE.test(email.trim())) errors.email = strings.auth.emailInvalid
  if (!password) errors.password = strings.auth.passwordRequired
  return errors
}

function messageFor(err: unknown): string {
  if (err instanceof NetworkError) return strings.auth.networkError
  if (err instanceof ApiError) {
    switch (err.status) {
      case 401:
        return strings.auth.invalidCredentials
      case 403:
        return errorMessage(err) // the email is not confirmed yet (UC11)
      case 400:
      case 422:
        return strings.auth.invalidInput
      case 429:
        return strings.auth.tooManyAttempts
    }
  }
  return strings.common.genericError
}

export function useLogin() {
  const { login } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

  // Resolves to the logged-in user on success (so the view can decide where to go), null otherwise.
  async function submit(credentials: LoginCredentials): Promise<User | null> {
    const trimmed = { ...credentials, email: credentials.email.trim() }

    const errors = validate(trimmed)
    setFieldErrors(errors)

    setError(null)
    if (Object.keys(errors).length > 0) return null

    setLoading(true)
    try {
      return await login(trimmed)
    } catch (err) {
      setError(messageFor(err))
      return null
    } finally {
      setLoading(false)
    }
  }

  return { loading, error, fieldErrors, submit }
}

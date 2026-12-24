// ViewModel of the page opened from the activation email: sends the token and starts the session.
import { errorMessage, strings, type AuthResponse } from '@qvorum/shared'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../auth'
import { verifyEmailRequest } from '../api/associationsApi'

export function useVerifyEmail(token: string | null, onVerified: () => void) {
  const { sessionStarted } = useAuth()
  const [error, setError] = useState<string | null>(null)
  // The token works only once, and React's strict mode runs effects twice: keep the first request.
  const request = useRef<Promise<AuthResponse> | null>(null)
  const verified = useRef(onVerified)

  useEffect(() => {
    if (!token) return
    let cancelled = false
    request.current ??= verifyEmailRequest(token)
    request.current
      .then((response) => {
        if (cancelled) return
        sessionStarted(response)
        verified.current()
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [token, sessionStarted])

  return { error: token ? error : strings.register.missingToken }
}

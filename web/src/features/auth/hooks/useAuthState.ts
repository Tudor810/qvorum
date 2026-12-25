// ViewModel of the session: owns "who is logged in" and the actions that change it.
// Used once, by <AuthProvider>; every other component reads the result with useAuth().
import { ApiError, type AuthResponse, type User } from '@qvorum/shared'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { session, tokenStore } from '../../../lib/api'
import { currentUserRequest, loginRequest, logoutRequest } from '../api/authApi'
import type { AuthContextValue, AuthStatus } from '../context/authContext'
import type { LoginCredentials } from '../types'

export function useAuthState(): AuthContextValue {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>(() => (tokenStore.get() ? 'loading' : 'anonymous'))

  // On start, restore the session from a saved token (GET /auth/me), so a refresh does not log out.
  useEffect(() => {
    if (!tokenStore.get()) return
    let cancelled = false
    currentUserRequest()
      .then((me) => {
        if (cancelled) return
        setUser(me)
        setStatus('authenticated')
      })
      .catch((err) => {
        if (cancelled) return
        // Only an invalid or expired token means "logged out"; keep it if the server is just unreachable.
        if (err instanceof ApiError && err.status === 401) tokenStore.set(null)
        setUser(null)
        setStatus('anonymous')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const sessionStarted = useCallback(({ token, user }: AuthResponse) => {
    tokenStore.set(token)
    setUser(user)
    setStatus('authenticated')
  }, [])

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      const response = await loginRequest(credentials)
      sessionStarted(response)
      return response.user
    },
    [sessionStarted],
  )

  const logout = useCallback(async () => {
    await logoutRequest().catch(() => {}) // the session ends locally even if the server is unreachable
    tokenStore.set(null)
    setUser(null)
    setStatus('anonymous')
  }, [])

  const passwordChanged = useCallback(() => {
    setUser((current) => (current ? { ...current, mustChangePassword: false } : current))
  }, [])

  const userUpdated = useCallback((updated: User) => setUser(updated), [])

  const checking = useRef(false)
  const checkSession = useCallback(async () => {
    // This request can itself answer 401 and lead back here: one check at a time.
    if (checking.current || !tokenStore.get()) return
    checking.current = true
    const token = tokenStore.get()
    try {
      await currentUserRequest()
    } catch (err) {
      // A new login may have started meanwhile: the answer is about the old session only.
      if (err instanceof ApiError && err.status === 401 && tokenStore.get() === token) {
        tokenStore.set(null)
        setUser(null)
        setStatus('anonymous')
      }
    } finally {
      checking.current = false
    }
  }, [])

  // A 401 does not always mean "session ended": a wrong current password (UC2) gives one too. So on any
  // 401 of a logged-in user, ask the server before logging out.
  useEffect(() => {
    if (status !== 'authenticated') return
    session.onUnauthorized = () => void checkSession()
    return () => {
      session.onUnauthorized = () => {}
    }
  }, [status, checkSession])

  // The same object while nothing changes, so components reading the context do not re-render for nothing.
  return useMemo(
    () => ({ status, user, login, sessionStarted, logout, passwordChanged, userUpdated, checkSession }),
    [status, user, login, sessionStarted, logout, passwordChanged, userUpdated, checkSession],
  )
}

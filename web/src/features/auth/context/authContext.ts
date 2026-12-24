// The shape of the auth state shared by the whole app. The value is provided by <AuthProvider>.
import type { AuthResponse, User } from '@qvorum/shared'
import { createContext } from 'react'
import type { LoginCredentials } from '../types'

export type AuthStatus =
  | 'loading' //       checking a saved token with the server (page just loaded)
  | 'authenticated' // a user is logged in
  | 'anonymous' //     nobody is logged in

export interface AuthContextValue {
  status: AuthStatus
  user: User | null
  /** Logs in, keeps the token and the user, and returns the user so the caller can navigate. */
  login: (credentials: LoginCredentials) => Promise<User>
  /** Starts a session the server opened without the login form (UC11: the activation link). */
  sessionStarted: (response: AuthResponse) => void
  /** Ends the session on the server (best effort) and forgets the token and the user. */
  logout: () => Promise<void>
  /** Call after the temporary password was changed, so the guards let the user through. */
  passwordChanged: () => void
  /** Call after the user's own data changed (UC2 profile), so every page shows the new values. */
  userUpdated: (user: User) => void
  /** Asks the server if the session is still valid; when it is not, the user is sent to the login page. */
  checkSession: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

// Makes the session available to the whole app. The logic lives in useAuthState();
// this component only puts its result into the context, and waits while a saved session is checked.
import { strings } from '@qvorum/shared'
import type { ReactNode } from 'react'
import { AuthContext } from '../context/authContext'
import { useAuthState } from '../hooks/useAuthState'

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuthState()

  return (
    <AuthContext.Provider value={auth}>
      {auth.status === 'loading' ? (
        <main className="auth-layout">
          <p className="text-muted" role="status">
            {strings.common.loading}
          </p>
        </main>
      ) : (
        children
      )}
    </AuthContext.Provider>
  )
}

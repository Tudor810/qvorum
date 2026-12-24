import { createApiClient } from '@qvorum/shared'

const TOKEN_KEY = 'qvorum.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string | null) => {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  },
}

/** Set by the auth feature: what to do when the server answers 401. */
export const session: { onUnauthorized: () => void } = { onUnauthorized: () => {} }

/**
 * The association the administrator works on; the client sends it as X-Association-Id (contract §1.4).
 * Set by the associations feature; null for everybody else.
 */
export const selectedAssociation: { id: number | null } = { id: null }

export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_URL,
  getToken: tokenStore.get,
  getAssociationId: () => selectedAssociation.id,
  onUnauthorized: () => session.onUnauthorized(),
})

export interface ApiClientConfig {
  /** Server address */
  baseUrl: string
  /** Current JWT Token. */
  getToken: () => string | null | Promise<string | null>
  /**
   * The association the administrator is working on, sent as X-Association-Id on every request
   * (docs/api-contract.md, section 1.4). Optional: residents and the president never need it.
   */
  getAssociationId?: () => number | null
  /** Called on every 401, so the app can check if the session ended (§1.6: go to the login screen). */
  onUnauthorized?: () => void
}

export class NetworkError extends Error {
  constructor() {
    super('Network request failed')
    this.name = 'NetworkError'
  }
}

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown

  constructor(status: number, body: unknown) {
    super(`Request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

export type ApiClient = ReturnType<typeof createApiClient>


async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export function createApiClient({ baseUrl, getToken, getAssociationId, onUnauthorized }: ApiClientConfig) {
  const root = baseUrl.replace(/\/+$/, '')

  async function send(method: string, path: string, body?: unknown, accept = 'application/json'): Promise<Response> {
    const token = await getToken()
    const headers: Record<string, string> = { Accept: accept }
    // FormData (file uploads) sets its own multipart Content-Type, with the boundary.
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
    if (token) headers.Authorization = `Bearer ${token}`
    const associationId = getAssociationId?.()
    if (associationId != null) headers['X-Association-Id'] = String(associationId)

    try {
      const response = await fetch(`${root}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
      })
      if (response.status === 401) onUnauthorized?.()
      return response
    } catch {
      throw new NetworkError()
    }
  }

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await send(method, path, body)
    const data = await parseBody(response)
    if (!response.ok) throw new ApiError(response.status, data)
    return data as T
  }

  /** A text file (e.g. a CSV export), returned as is, never parsed. Errors are still JSON. */
  async function getText(path: string, type: string): Promise<string> {
    const response = await send('GET', path, undefined, `${type}, application/json`)
    if (!response.ok) throw new ApiError(response.status, await parseBody(response))
    return response.text()
  }

  return {
    get: <T>(path: string) => request<T>('GET', path),
    getText,
    post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
    /** multipart/form-data, for uploads (contract §1.1: photos up to 5 MB, JPEG or PNG). */
    postForm: <T>(path: string, form: FormData) => request<T>('POST', path, form),
    put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
    delete: <T>(path: string) => request<T>('DELETE', path),
  }
}

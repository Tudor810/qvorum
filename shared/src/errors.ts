// Reads the contract's error body ({ message, fields? }, docs/api-contract.md §1.6).
import { ApiError, NetworkError } from './api/client'
import { strings } from './strings'
import type { ApiErrorBody } from './types'

/** The server's message for the user, or ours when it sent none. */
export function errorMessage(err: unknown): string {
  if (err instanceof NetworkError) return strings.auth.networkError
  if (err instanceof ApiError) {
    const body = err.body as Partial<ApiErrorBody> | undefined
    if (typeof body?.message === 'string') return body.message
  }
  return strings.common.genericError
}

/** The per-field messages of a 400 response, limited to the fields the form has. */
export function fieldErrorsFrom<T extends object>(err: unknown, form: T): Partial<Record<keyof T, string>> {
  if (!(err instanceof ApiError) || err.status !== 400) return {}
  const fields = (err.body as Partial<ApiErrorBody> | undefined)?.fields ?? {}
  return Object.fromEntries(Object.entries(fields).filter(([name]) => name in form)) as Partial<
    Record<keyof T, string>
  >
}

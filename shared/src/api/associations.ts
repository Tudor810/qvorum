// Endpoint functions for associations (UC11); the paths match docs/api-contract.md.
import type { Association } from '../types'
import type { ApiClient } from './client'

/** The associations the logged-in administrator manages. */
export function getAssociations(api: ApiClient) {
  return api.get<Association[]>('/associations')
}

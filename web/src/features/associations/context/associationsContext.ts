// The administrator's associations and the selected one. Provided by <AssociationsProvider>.
import type { Association } from '@qvorum/shared'
import { createContext } from 'react'

export interface AssociationsContextValue {
  associations: Association[]
  /** The association every administrator page works on; null when there is none (or not loaded yet). */
  selected: Association | null
  loading: boolean
  error: string | null
  reload: () => void
  select: (id: number) => void
  /** Call with the server's answer after adding (then it becomes the selected one) or editing. */
  added: (association: Association) => void
  updated: (association: Association) => void
}

export const AssociationsContext = createContext<AssociationsContextValue | null>(null)

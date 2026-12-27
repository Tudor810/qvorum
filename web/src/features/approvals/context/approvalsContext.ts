// The requests waiting for the president, shared by the menu badge and the page. Provided by <ApprovalsProvider>.
import type { DecisionInput } from '@qvorum/shared'
import { createContext } from 'react'
import type { Approval } from '../api/approvalsApi'

export interface ApprovalsContextValue {
  pending: Approval[]
  loading: boolean
  error: string | null
  /** The request whose decision is being sent. */
  decidingId: number | null
  /** What came of the last decision. */
  outcome: { ok: boolean; message: string } | null
  decide: (approval: Approval, input: DecisionInput) => Promise<void>
}

export const ApprovalsContext = createContext<ApprovalsContextValue | null>(null)

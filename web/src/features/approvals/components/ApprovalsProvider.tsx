import type { ReactNode } from 'react'
import { ApprovalsContext } from '../context/approvalsContext'
import { useApprovalsState } from '../hooks/useApprovalsState'

export function ApprovalsProvider({ children }: { children: ReactNode }) {
  return <ApprovalsContext value={useApprovalsState()}>{children}</ApprovalsContext>
}

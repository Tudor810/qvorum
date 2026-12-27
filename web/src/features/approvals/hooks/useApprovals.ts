import { useContext } from 'react'
import { ApprovalsContext } from '../context/approvalsContext'

export function useApprovals() {
  const value = useContext(ApprovalsContext)
  if (!value) throw new Error('useApprovals must be used inside <ApprovalsProvider>')
  return value
}

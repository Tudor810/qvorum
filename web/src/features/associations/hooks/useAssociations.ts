import { useContext } from 'react'
import { AssociationsContext } from '../context/associationsContext'

export function useAssociations() {
  const value = useContext(AssociationsContext)
  if (!value) throw new Error('useAssociations must be used inside <AssociationsProvider>')
  return value
}

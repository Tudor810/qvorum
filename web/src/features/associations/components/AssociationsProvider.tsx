// Gives the administrator pages their associations and the selected one.
import type { ReactNode } from 'react'
import { AssociationsContext } from '../context/associationsContext'
import { useAssociationsState } from '../hooks/useAssociationsState'

export function AssociationsProvider({ children }: { children: ReactNode }) {
  return <AssociationsContext.Provider value={useAssociationsState()}>{children}</AssociationsContext.Provider>
}

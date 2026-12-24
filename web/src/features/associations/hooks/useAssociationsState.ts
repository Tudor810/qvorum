// ViewModel of the administrator's associations: loads them and keeps the selected one, also after a refresh.
// Used once, by <AssociationsProvider>; every other component reads the result with useAssociations().
import { errorMessage, type Association } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { selectedAssociation } from '../../../lib/api'
import { associationsRequest } from '../api/associationsApi'
import type { AssociationsContextValue } from '../context/associationsContext'

const STORAGE_KEY = 'qvorum.association'

type LoadResult = { associations: Association[]; error: string | null }

export function useAssociationsState(): AssociationsContextValue {
  const [result, setResult] = useState<LoadResult | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [attempt, setAttempt] = useState(0)

  /** The API client is told right away, not in an effect: the pages' own requests start before a parent's effects. */
  function select(id: number | null) {
    selectedAssociation.id = id
    if (id !== null) localStorage.setItem(STORAGE_KEY, String(id))
    setSelectedId(id)
  }

  useEffect(() => {
    let cancelled = false
    associationsRequest()
      .then((associations) => {
        if (cancelled) return
        // The last one used on this browser, if this administrator still manages it.
        const last = Number(localStorage.getItem(STORAGE_KEY))
        select((associations.find((a) => a.id === last) ?? associations[0])?.id ?? null)
        setResult({ associations, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ associations: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
      selectedAssociation.id = null // logged out, or left the administrator pages
    }
  }, [attempt])

  const associations = result?.associations ?? []
  return {
    associations,
    selected: associations.find((a) => a.id === selectedId) ?? null,
    loading: !result,
    error: result?.error ?? null,
    reload: () => {
      setResult(null)
      setAttempt((n) => n + 1)
    },
    select,
    added: (association) => {
      setResult({ associations: [association, ...associations], error: null })
      select(association.id)
    },
    updated: (association) =>
      setResult({ associations: associations.map((a) => (a.id === association.id ? association : a)), error: null }),
  }
}

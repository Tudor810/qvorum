// ViewModel of the apartments table: loads the selected association's apartments and deletes one.
import { errorMessage, type Apartment } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useAssociations } from '../../associations'
import { apartmentsRequest, deleteApartmentRequest } from '../api/apartmentsApi'
import { sortApartments, wrongShareTotal } from '../utils/apartment'

type ListResult = { apartments: Apartment[]; error: string | null }

export function useApartments() {
  // Choosing another association opens the page again (AssociationOutlet), so this loads once per association.
  const { selected } = useAssociations()
  const [result, setResult] = useState<ListResult | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  /** The number of the apartment just deleted. */
  const [deleted, setDeleted] = useState<string | null>(null)
  const associationId = selected?.id

  useEffect(() => {
    if (associationId === undefined) return
    let cancelled = false
    apartmentsRequest()
      .then((apartments) => {
        if (!cancelled) setResult({ apartments, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ apartments: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [associationId])

  async function remove(apartment: Apartment) {
    setDeletingId(apartment.id)
    setDeleteError(null)
    setDeleted(null)
    try {
      await deleteApartmentRequest(apartment.id)
      setResult((r) => r && { ...r, apartments: r.apartments.filter((a) => a.id !== apartment.id) })
      setDeleted(apartment.number)
    } catch (err) {
      setDeleteError(errorMessage(err)) // 409: the apartment has payments, bills or an account
    } finally {
      setDeletingId(null)
    }
  }

  const staircases = selected?.staircases ?? []
  const apartments = sortApartments(result?.apartments ?? [], staircases)
  return {
    hasAssociation: selected !== null,
    apartments,
    staircases,
    /** The total of the shares when it is not 100%. */
    shareTotal: wrongShareTotal(apartments),
    loading: selected !== null && !result,
    error: result?.error ?? null,
    deletingId,
    deleteError,
    deleted,
    remove,
  }
}

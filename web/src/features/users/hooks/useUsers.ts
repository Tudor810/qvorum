// ViewModel of the users table: loads the selected association's users and apartments, deletes a user.
import { errorMessage, type Apartment, type User } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useAssociations } from '../../associations'
import { apartmentsRequest, deleteUserRequest, usersRequest } from '../api/usersApi'
import { fullName } from '../utils/user'

interface LoadResult {
  users: User[]
  apartments: Apartment[]
  error: string | null
}

export function useUsers() {
  const { selected } = useAssociations()
  const associationId = selected?.id
  /** null: still loading. */
  const [result, setResult] = useState<LoadResult | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  /** The name of the user just deleted. */
  const [deleted, setDeleted] = useState<string | null>(null)

  useEffect(() => {
    if (associationId === undefined) return
    let cancelled = false
    // Both at the same time; if one fails, the page shows its error.
    Promise.all([usersRequest(), apartmentsRequest()])
      .then(([users, apartments]) => {
        if (!cancelled) setResult({ users, apartments, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ users: [], apartments: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [associationId])

  async function remove(user: User) {
    setDeletingId(user.id)
    setDeleteError(null)
    setDeleted(null)
    try {
      await deleteUserRequest(user.id)
      setResult((r) => r && { ...r, users: r.users.filter((u) => u.id !== user.id) })
      setDeleted(fullName(user))
    } catch (err) {
      setDeleteError(errorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  return {
    hasAssociation: selected !== null,
    users: result?.users ?? [],
    apartments: result?.apartments ?? [],
    staircases: selected?.staircases ?? [],
    loading: selected !== null && !result,
    error: result?.error ?? null,
    deletingId,
    deleteError,
    deleted,
    remove,
  }
}
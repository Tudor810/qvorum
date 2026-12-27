// ViewModel of the announcements table: loads the selected association's announcements, deletes one.
import { errorMessage, type Announcement } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useAssociations } from '../../associations'
import { announcementsRequest, deleteAnnouncementRequest } from '../api/announcementsApi'

export function useManagedAnnouncements() {
  const { selected } = useAssociations()
  const associationId = selected?.id
  /** null: still loading. */
  const [result, setResult] = useState<{ announcements: Announcement[]; error: string | null } | null>(null)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  /** The title of the announcement just deleted. */
  const [deleted, setDeleted] = useState<string | null>(null)

  useEffect(() => {
    if (associationId === undefined) return
    let cancelled = false
    announcementsRequest()
      .then((announcements) => {
        if (!cancelled) setResult({ announcements, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ announcements: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [associationId])

  async function remove({ id, title }: Announcement) {
    setDeletingId(id)
    setDeleteError(null)
    setDeleted(null)
    try {
      await deleteAnnouncementRequest(id)
      setResult((r) => r && { ...r, announcements: r.announcements.filter((a) => a.id !== id) })
      setDeleted(title)
    } catch (err) {
      setDeleteError(errorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  return {
    hasAssociation: selected !== null,
    announcements: result?.announcements ?? [],
    loading: selected !== null && !result,
    error: result?.error ?? null,
    deletingId,
    deleteError,
    deleted,
    remove,
  }
}

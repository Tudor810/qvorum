// ViewModel of one announcement for the administrator: its text, who confirmed reading it and who has not.
import { ApiError, errorMessage, strings, type Announcement, type AnnouncementReads } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import {
  announcementReadsRequest,
  announcementRequest,
  apartmentsRequest,
  usersRequest,
} from '../api/announcementsApi'
import { notConfirmed } from '../utils/announcement'

interface Details {
  announcement: Announcement
  reads: AnnouncementReads
  missing: ReturnType<typeof notConfirmed>
}

export function useAnnouncementDetails(id: number) {
  /** null: still loading. */
  const [result, setResult] = useState<{ details: Details | null; error: string | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    // An address like /admin/announcements/abc cannot exist: no need to ask the server.
    const request = Number.isInteger(id)
      ? Promise.all([announcementRequest(id), announcementReadsRequest(id), usersRequest(), apartmentsRequest()])
      : Promise.reject(new ApiError(404, undefined))
    request
      .then(([announcement, reads, users, apartments]) => {
        const missing = notConfirmed(reads, users, apartments)
        if (!cancelled) setResult({ details: { announcement, reads, missing }, error: null })
      })
      .catch((err) => {
        const notFound = err instanceof ApiError && err.status === 404
        if (!cancelled) setResult({ details: null, error: notFound ? strings.announcements.notFound : errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [id])

  return { details: result?.details ?? null, loading: !result, error: result?.error ?? null }
}

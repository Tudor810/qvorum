// ViewModel of one announcement: loads it and confirms reading it (resident only).
import { ApiError, errorMessage, ROLES, strings, type Announcement } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth'
import { announcementRequest, confirmReadRequest } from '../api/noticeBoardApi'

/** The answer for one id; `id` says which announcement it belongs to, so a stale answer is never shown. */
interface DetailsResult {
  id: number
  announcement: Announcement | null
  error: string | null
  /** Set once "I've read it" succeeded on this page. */
  justConfirmed: boolean
  confirmError: string | null
}

const isValidId = (id: number) => Number.isInteger(id) && id > 0

export function useAnnouncement(id: number) {
  const { user } = useAuth()
  const [result, setResult] = useState<DetailsResult | null>(null)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    let cancelled = false
    const done = (announcement: Announcement | null, error: string | null) => {
      if (!cancelled) setResult({ id, announcement, error, justConfirmed: false, confirmError: null })
    }
    // An address like /notice-board/abc cannot exist: no need to ask the server.
    const request = isValidId(id) ? announcementRequest(id) : Promise.reject(new ApiError(404, undefined))
    request
      .then((found) => done(found, null))
      .catch((err) =>
        done(null, err instanceof ApiError && err.status === 404 ? strings.noticeBoard.notFound : errorMessage(err)),
      )
    return () => {
      cancelled = true
    }
  }, [id])

  // Object.is, not ===: for an address like /notice-board/abc the id is NaN, and NaN === NaN is false.
  const current = result && Object.is(result.id, id) ? result : null
  const announcement = current?.announcement ?? null
  /** Only residents confirm reading (contract: POST /announcements/{id}/read is RESIDENT only). */
  const canConfirm = !!announcement && !announcement.read && !!user?.roles.includes(ROLES.RESIDENT)

  async function confirmRead() {
    if (!current || !announcement) return
    setConfirming(true)
    try {
      await confirmReadRequest(announcement.id)
      setResult({ ...current, announcement: { ...announcement, read: true }, justConfirmed: true, confirmError: null })
    } catch (err) {
      setResult({ ...current, confirmError: errorMessage(err) })
    } finally {
      setConfirming(false)
    }
  }

  return {
    announcement,
    loading: !current,
    error: current?.error ?? null,
    canConfirm,
    confirming,
    confirmError: current?.confirmError ?? null,
    justConfirmed: current?.justConfirmed ?? false,
    confirmRead,
  }
}

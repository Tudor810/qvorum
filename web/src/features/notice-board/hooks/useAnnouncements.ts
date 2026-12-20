// ViewModel of the notice board list. The type filter lives in the address (?type=PLANNED_WORK), so the
// Back button and a refresh keep it.
import { errorMessage, type Announcement, type AnnouncementType } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { announcementsRequest } from '../api/noticeBoardApi'
import { parseType } from '../utils/text'

/** The answer for one filter. `type` says which filter it belongs to, so a stale answer is never shown. */
interface ListResult {
  type: AnnouncementType | undefined
  announcements: Announcement[]
  error: string | null
}

export function useAnnouncements() {
  const [searchParams, setSearchParams] = useSearchParams()
  const type = parseType(searchParams.get('type'))
  const [result, setResult] = useState<ListResult | null>(null)

  useEffect(() => {
    let cancelled = false
    announcementsRequest(type)
      .then((announcements) => {
        if (!cancelled) setResult({ type, announcements, error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ type, announcements: [], error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [type])

  // Loading = no answer yet for the filter that is selected now (derived, not stored).
  const current = result?.type === type ? result : null

  function changeType(next: AnnouncementType | undefined) {
    setSearchParams(next ? { type: next } : {})
  }

  return {
    announcements: current?.announcements ?? [],
    type,
    loading: !current,
    error: current?.error ?? null,
    changeType,
  }
}

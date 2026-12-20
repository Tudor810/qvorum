// ViewModel of the profile page: loads the profile (GET /me) and keeps it up to date after a save.
import type { User } from '@qvorum/shared'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../auth'
import { profileRequest } from '../api/profileApi'
import { errorMessage } from '../utils/serverErrors'

export function useProfile() {
  const { userUpdated } = useAuth()
  const [profile, setProfile] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    profileRequest()
      .then((me) => {
        if (!cancelled) setProfile(me)
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  /** After a save: show the new data here and everywhere else (e.g. the name in the header). */
  const profileChanged = useCallback(
    (updated: User) => {
      setProfile(updated)
      userUpdated(updated)
    },
    [userUpdated],
  )

  return { profile, loading, error, profileChanged }
}

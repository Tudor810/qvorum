// ViewModel of the publish / edit form (POST /announcements, PUT /announcements/{id}).
import { errorMessage, fieldErrorsFrom, type Announcement } from '@qvorum/shared'
import { useState } from 'react'
import { publishAnnouncementRequest, updateAnnouncementRequest } from '../api/announcementsApi'
import type { AnnouncementErrors, AnnouncementValues } from '../types'
import { toInput, toValues, validateAnnouncement } from '../utils/announcement'

/** announcement: the one to edit; undefined to publish a new one. */
export function useAnnouncementForm(announcement?: Announcement) {
  const [values, setValues] = useState<AnnouncementValues>(() => toValues(announcement))
  const [errors, setErrors] = useState<AnnouncementErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  /** Shows the field errors; true when there are any. */
  function refused(found: AnnouncementErrors): boolean {
    setErrors(found)
    if (Object.keys(found).length === 0) return false
    setRefusals((n) => n + 1)
    return true
  }

  /** Resolves to the saved announcement, or null when something is wrong. */
  async function submit(): Promise<Announcement | null> {
    setError(null)
    if (refused(validateAnnouncement(values))) return null

    setLoading(true)
    try {
      const input = toInput(values)
      return await (announcement
        ? updateAnnouncementRequest(announcement.id, { ...input, askToConfirmAgain: values.askToConfirmAgain })
        : publishAnnouncementRequest(input))
    } catch (err) {
      if (!refused(fieldErrorsFrom(err, values))) setError(errorMessage(err))
      return null
    } finally {
      setLoading(false)
    }
  }

  function change<K extends keyof AnnouncementValues>(name: K, value: AnnouncementValues[K]) {
    setValues((v) => ({ ...v, [name]: value }))
  }

  return { values, errors, error, loading, refusals, change, submit }
}

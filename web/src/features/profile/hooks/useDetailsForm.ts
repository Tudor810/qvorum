// ViewModel of the "Personal details" form: name and phone (PUT /me).
import type { User } from '@qvorum/shared'
import { useState } from 'react'
import { updateProfileRequest } from '../api/profileApi'
import type { DetailsValues, FieldErrors } from '../types'
import { errorMessage, fieldErrorsFrom } from '../utils/serverErrors'
import { toProfileInput, validateDetails } from '../utils/validation'

export function useDetailsForm(profile: User, onSaved: (user: User) => void) {
  const [values, setValues] = useState<DetailsValues>({
    firstName: profile.firstName,
    lastName: profile.lastName,
    phone: profile.phone ?? '',
  })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<DetailsValues>>({})
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(false)

  function change(name: keyof DetailsValues, value: string) {
    setValues((v) => ({ ...v, [name]: value }))
    setSaved(false)
  }

  async function submit() {
    const errors = validateDetails(values)
    setFieldErrors(errors)
    setError(null)
    setSaved(false)
    if (Object.keys(errors).length > 0) return

    setLoading(true)
    try {
      const user = await updateProfileRequest(toProfileInput(values))
      setValues({ firstName: user.firstName, lastName: user.lastName, phone: user.phone ?? '' })
      onSaved(user)
      setSaved(true)
    } catch (err) {
      const fields = fieldErrorsFrom(err, values)
      setFieldErrors(fields)
      if (Object.keys(fields).length === 0) setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return { values, fieldErrors, error, saved, loading, change, submit }
}

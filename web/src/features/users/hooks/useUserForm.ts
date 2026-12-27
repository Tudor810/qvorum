// ViewModel of the add / edit user form (POST /users, PUT /users/{id}).
import { errorMessage, fieldErrorsFrom, type User } from '@qvorum/shared'
import { useState } from 'react'
import { createUserRequest, updateUserRequest } from '../api/usersApi'
import type { UserErrors, UserValues } from '../types'
import { toInput, toUpdate, toValues, validateUser } from '../utils/user'

/** user: the one to edit; undefined to add a new one. */
export function useUserForm(user?: User) {
  const [values, setValues] = useState<UserValues>(() => toValues(user))
  const [errors, setErrors] = useState<UserErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  /** Shows the field errors; true when there are any. */
  function refused(found: UserErrors): boolean {
    setErrors(found)
    if (Object.keys(found).length === 0) return false
    setRefusals((n) => n + 1)
    return true
  }

  /** Resolves to the saved user, or null when something is wrong. */
  async function submit(): Promise<User | null> {
    setError(null)
    if (refused(validateUser(values))) return null

    setLoading(true)
    try {
      return await (user ? updateUserRequest(user.id, toUpdate(values)) : createUserRequest(toInput(values)))
    } catch (err) {
      // 400 names the wrong fields. 409: the email, the apartment or the president's place is taken.
      if (!refused(fieldErrorsFrom(err, values))) setError(errorMessage(err))
      return null
    } finally {
      setLoading(false)
    }
  }

  function change(name: keyof UserValues, value: string) {
    setValues((v) => ({ ...v, [name]: value }))
  }

  return { values, errors, error, loading, refusals, change, submit }
}
// ViewModel of the registration form: a new administrator with their first association (POST /auth/register).
import { errorMessage } from '@qvorum/shared'
import { useState } from 'react'
import { registerRequest } from '../api/associationsApi'
import type { AdministratorValues, FieldErrors } from '../types'
import {
  pickErrors,
  serverFieldErrors,
  toAdministratorInput,
  toInput,
  validateAdministrator,
} from '../utils/validation'
import { useAssociationFields } from './useAssociationFields'

const EMPTY: AdministratorValues = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
}

export function useRegister() {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<FieldErrors<AdministratorValues>>({})
  const association = useAssociationFields()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  /** The server's message once the account was created ("Check your email…"). */
  const [doneMessage, setDoneMessage] = useState<string | null>(null)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  async function submit() {
    const found = validateAdministrator(values)
    setErrors(found)
    setError(null)
    const associationValid = association.check()
    if (Object.keys(found).length > 0 || !associationValid) {
      setRefusals((n) => n + 1)
      return
    }

    setLoading(true)
    try {
      const { message } = await registerRequest({
        administrator: toAdministratorInput(values),
        association: toInput(association.values),
      })
      setValues(EMPTY) // never keep the password
      setDoneMessage(message)
    } catch (err) {
      const fields = serverFieldErrors(err)
      const own = pickErrors(fields, values)
      const theirs = pickErrors(fields, association.values)
      setErrors(own)
      association.setErrors(theirs)
      if (Object.keys(own).length + Object.keys(theirs).length > 0) setRefusals((n) => n + 1)
      else setError(errorMessage(err)) // 409: the email or fiscal code is registered; 502: the email failed
    } finally {
      setLoading(false)
    }
  }

  return {
    values,
    errors,
    association,
    error,
    loading,
    doneMessage,
    refusals,
    change: (name: keyof AdministratorValues, value: string) => setValues((v) => ({ ...v, [name]: value })),
    submit,
  }
}

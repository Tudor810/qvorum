// ViewModel of the service company form (POST /service-companies, PUT /service-companies/{id}).
import { errorMessage, fieldErrorsFrom, type ServiceCompany } from '@qvorum/shared'
import { useState } from 'react'
import { saveCompanyRequest } from '../api/issueManagementApi'
import type { CompanyErrors, CompanyValues } from '../types'
import { toCompanyValues, validateCompany } from '../utils/issue'

/** company: the one to edit; undefined to add a new one. */
export function useCompanyForm(company?: ServiceCompany) {
  const [values, setValues] = useState<CompanyValues>(() => toCompanyValues(company))
  const [errors, setErrors] = useState<CompanyErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  /** Shows the field errors; true when there are any. */
  function refused(found: CompanyErrors): boolean {
    setErrors(found)
    if (Object.keys(found).length === 0) return false
    setRefusals((n) => n + 1)
    return true
  }

  /** Resolves to the saved company, or null when something is wrong. */
  async function submit(): Promise<ServiceCompany | null> {
    setError(null)
    if (refused(validateCompany(values))) return null

    setLoading(true)
    try {
      const { name, domain, email, phone } = values
      return await saveCompanyRequest(
        { name: name.trim(), domain, email: email.trim(), phone: phone.trim() },
        company?.id,
      )
    } catch (err) {
      if (!refused(fieldErrorsFrom(err, values))) setError(errorMessage(err))
      return null
    } finally {
      setLoading(false)
    }
  }

  function change<K extends keyof CompanyValues>(name: K, value: CompanyValues[K]) {
    setValues((v) => ({ ...v, [name]: value }))
  }

  return { values, errors, error, loading, refusals, change, submit }
}

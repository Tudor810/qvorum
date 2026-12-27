// ViewModel of the invoice form (POST /invoices, PUT /invoices/{id}).
import { errorMessage, fieldErrorsFrom, type Invoice, type SplitMethod } from '@qvorum/shared'
import { useState } from 'react'
import { saveInvoiceRequest } from '../api/billingApi'
import type { InvoiceErrors, InvoiceValues } from '../types'
import { toInput, toValues, validateInvoice, withSplitMethod } from '../utils/invoice'

/** invoice: the one to edit; undefined to add a new one, for `month`. */
export function useInvoiceForm(invoice: Invoice | undefined, month: string) {
  const [values, setValues] = useState<InvoiceValues>(() => toValues(invoice, month))
  const [errors, setErrors] = useState<InvoiceErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  /** Shows the field errors; true when there are any. */
  function refused(found: InvoiceErrors): boolean {
    setErrors(found)
    if (Object.keys(found).length === 0) return false
    setRefusals((n) => n + 1)
    return true
  }

  /** Resolves to the saved invoice, or null when something is wrong. */
  async function submit(): Promise<Invoice | null> {
    setError(null)
    if (refused(validateInvoice(values))) return null

    setLoading(true)
    try {
      return await saveInvoiceRequest(toInput(values), invoice?.id)
    } catch (err) {
      if (!refused(fieldErrorsFrom(err, values))) setError(errorMessage(err))
      return null
    } finally {
      setLoading(false)
    }
  }

  return {
    values,
    errors,
    error,
    loading,
    refusals,
    change: (name: Exclude<keyof InvoiceValues, 'splitMethod'>, value: string) =>
      setValues((v) => ({ ...v, [name]: value })),
    changeSplitMethod: (splitMethod: SplitMethod) => setValues((v) => withSplitMethod(v, splitMethod)),
    submit,
  }
}

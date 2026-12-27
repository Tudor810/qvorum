// ViewModel of one apartment: its late bills at one day and, for the administrator, the bill to pay in cash.
import { ApiError, errorMessage, type BillItem, type Payment } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { payableBill } from '../../bills'
import { apartmentArrearsRequest, billsRequest, cashPaymentRequest } from '../api/arrearsApi'
import { paidAtOf } from '../utils/date'

interface DetailsResult {
  /** Which day the answer belongs to, so a stale answer is never shown. */
  day: string
  /** null when the apartment has no bills to read it from. */
  apartmentNumber: string | null
  late: BillItem[]
  /** The newest unpaid bill; null when everything is paid. */
  payable: BillItem | null
  error: string | null
}

/** Used with key={apartmentId}. canRecord: the president only reads. */
export function useApartmentArrears(apartmentId: number, day: string, canRecord: boolean) {
  const [result, setResult] = useState<DetailsResult | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    // An address like /admin/arrears/abc cannot exist: no need to ask the server.
    const request = Number.isInteger(apartmentId)
      ? Promise.all([apartmentArrearsRequest(apartmentId, day), canRecord ? billsRequest(apartmentId) : []])
      : Promise.reject(new ApiError(404, undefined))
    request
      .then(([late, bills]) => {
        if (cancelled) return
        const apartmentNumber = (late[0] ?? bills[0])?.apartmentNumber ?? null
        setResult({ day, apartmentNumber, late, payable: payableBill(bills), error: null })
      })
      .catch((err) => {
        if (!cancelled) setResult({ day, apartmentNumber: null, late: [], payable: null, error: errorMessage(err) })
      })
    return () => {
      cancelled = true
    }
  }, [apartmentId, day, canRecord, attempt])

  /** Resolves to the payment, whose receipt can be shown, or null when the server refused. */
  async function record(bill: BillItem, paidOn: string): Promise<Payment | null> {
    setSaving(true)
    setSaveError(null)
    try {
      return await cashPaymentRequest({ billItemId: bill.id, paidAt: paidAtOf(paidOn) })
    } catch (err) {
      setSaveError(errorMessage(err))
      // 409: paid meanwhile, e.g. by card. Show the bills as they are now.
      if (err instanceof ApiError && err.status === 409) setAttempt((n) => n + 1)
      return null
    } finally {
      setSaving(false)
    }
  }

  const current = result?.day === day ? result : null
  return {
    apartmentNumber: current?.apartmentNumber ?? null,
    late: current?.late ?? [],
    payable: current?.payable ?? null,
    loading: !current,
    error: current?.error ?? null,
    saving,
    saveError,
    record,
  }
}

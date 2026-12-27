// ViewModel of one month: its invoices and its bill. Deletes invoices, generates the bill and publishes it.
import { ApiError, errorMessage, strings, type Invoice, type MaintenanceBill } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import {
  billRequest,
  deleteInvoiceRequest,
  generateBillRequest,
  invoicesRequest,
  publishBillRequest,
} from '../api/billingApi'
import { missingReadings } from '../utils/bill'

const t = strings.billing

interface MonthData {
  invoices: Invoice[]
  bill: MaintenanceBill | null
}
interface ActionError {
  message: string
  /** The apartments that have not sent their readings. */
  apartments: string[]
}

const loadMonth = async (month: string): Promise<MonthData> => {
  const [invoices, bill] = await Promise.all([invoicesRequest(month), billRequest(month)])
  return { invoices, bill }
}

/** Used with key={month}: another month starts from the beginning. initialMessage: what the form page just did. */
export function useMonthBilling(month: string, initialMessage: string | null) {
  /** null: still loading. */
  const [data, setData] = useState<MonthData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  /** Where the last action failed or succeeded, so the message is shown next to it. */
  const [invoiceError, setInvoiceError] = useState<string | null>(null)
  const [invoiceDone, setInvoiceDone] = useState(initialMessage)
  const [billError, setBillError] = useState<ActionError | null>(null)
  const [billDone, setBillDone] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadMonth(month)
      .then((loaded) => {
        if (!cancelled) setData(loaded)
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [month])

  async function run(action: () => Promise<void>, onError: (err: unknown) => void) {
    setBusy(true)
    setInvoiceError(null)
    setInvoiceDone(null)
    setBillError(null)
    setBillDone(null)
    try {
      await action()
    } catch (err) {
      onError(err)
      // Refused because something changed meanwhile (an approval, another tab): show how it is now.
      if (err instanceof ApiError && (err.status === 409 || err.status === 404)) {
        const latest = await loadMonth(month).catch(() => null)
        if (latest) setData(latest)
      }
    } finally {
      setBusy(false)
    }
  }

  const onBillError = (err: unknown) => setBillError({ message: errorMessage(err), apartments: missingReadings(err) })
  const setBill = (bill: MaintenanceBill) => setData((d) => d && { ...d, bill })

  return {
    invoices: data?.invoices ?? [],
    bill: data?.bill ?? null,
    loading: !data && !error,
    error,
    busy,
    invoiceError,
    invoiceDone,
    billError,
    billDone,
    removeInvoice: (id: number) =>
      run(
        async () => {
          await deleteInvoiceRequest(id)
          // The server deletes the month's preview too: it no longer matches the invoices.
          setData((d) => d && { invoices: d.invoices.filter((i) => i.id !== id), bill: null })
          setInvoiceDone(t.deleted)
        },
        (err) => setInvoiceError(errorMessage(err)),
      ),
    generate: () =>
      run(async () => {
        setBill(await generateBillRequest(month))
        setBillDone(t.generated)
      }, onBillError),
    publish: (billId: number) =>
      run(async () => {
        setBill(await publishBillRequest(billId))
        setBillDone(t.published)
      }, onBillError),
  }
}

// Model: binds the shared invoice and building bill endpoints to this app's API client.
import {
  addInvoice,
  ApiError,
  deleteInvoice,
  generateBill,
  getInvoices,
  getMaintenanceBill,
  publishBill,
  updateInvoice,
  type Id,
  type InvoiceInput,
  type MaintenanceBill,
} from '@qvorum/shared'
import { api } from '../../../lib/api'

/** month: "2026-10"; without it, all invoices. */
export function invoicesRequest(month?: string) {
  return getInvoices(api, month)
}

/** id: the invoice to change; undefined to add a new one. */
export function saveInvoiceRequest(input: InvoiceInput, id?: Id) {
  return id === undefined ? addInvoice(api, input) : updateInvoice(api, id, input)
}

export function deleteInvoiceRequest(id: Id) {
  return deleteInvoice(api, id)
}

/** null when the month has no bill yet (404). */
export async function billRequest(month: string): Promise<MaintenanceBill | null> {
  try {
    return await getMaintenanceBill(api, month)
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null
    throw err
  }
}

export function generateBillRequest(month: string) {
  return generateBill(api, month)
}

export function publishBillRequest(billId: Id) {
  return publishBill(api, billId)
}

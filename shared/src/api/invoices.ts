// UC16 – Enter invoices and generate maintenance bill (docs/api-contract.md).
import type { Id, Invoice, InvoiceInput, MaintenanceBill } from '../types'
import type { ApiClient } from './client'

/** Newest first. month: "2026-10"; without it, all of them. */
export function getInvoices(api: ApiClient, month?: string) {
  return api.get<Invoice[]>(month ? `/invoices?month=${encodeURIComponent(month)}` : '/invoices')
}

/**
 * Above the association's threshold it starts as PENDING_APPROVAL. Saving or deleting an invoice also deletes
 * the month's draft bill. 409 when the month is already published.
 */
export function addInvoice(api: ApiClient, input: InvoiceInput) {
  return api.post<Invoice>('/invoices', input)
}

/** A changed invoice above the threshold needs a new approval. */
export function updateInvoice(api: ApiClient, id: Id, input: InvoiceInput) {
  return api.put<Invoice>(`/invoices/${id}`, input)
}

export function deleteInvoice(api: ApiClient, id: Id) {
  return api.delete<void>(`/invoices/${id}`)
}

/** The whole building's bill. 404 when it was not generated yet. */
export function getMaintenanceBill(api: ApiClient, month: string) {
  return api.get<MaintenanceBill>(`/bills/${encodeURIComponent(month)}`)
}

/** Makes the DRAFT (preview), replacing an earlier one. 422 has `apartments`: the ones without readings. */
export function generateBill(api: ApiClient, month: string) {
  return api.post<MaintenanceBill>('/bills', { month })
}

/** Final: the residents are notified. 409 when something changed since the preview. */
export function publishBill(api: ApiClient, billId: Id) {
  return api.post<MaintenanceBill>(`/bills/${billId}/publish`)
}

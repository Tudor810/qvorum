// Rules of the invoice form. Pure functions.
import {
  CONSUMPTION_CATEGORIES,
  parseMoney,
  strings,
  type Invoice,
  type InvoiceInput,
  type SplitMethod,
} from '@qvorum/shared'
import type { InvoiceErrors, InvoiceValues } from '../types'

const t = strings.billing

const isMetered = (category: string) => (CONSUMPTION_CATEGORIES as readonly string[]).includes(category)

/** month: the one chosen for a new invoice. */
export function toValues(invoice: Invoice | undefined, month: string): InvoiceValues {
  if (!invoice) {
    return { supplier: '', number: '', issueDate: '', month, category: '', amount: '', splitMethod: 'SHARE' }
  }
  const { supplier, number, issueDate, category, amount, splitMethod } = invoice
  return { supplier, number, issueDate, month: invoice.month, category, amount: (amount / 100).toFixed(2), splitMethod }
}

/** Only what has a meter can be split by consumption, so another category has to be chosen again. */
export function withSplitMethod(values: InvoiceValues, splitMethod: SplitMethod): InvoiceValues {
  const keep = splitMethod !== 'CONSUMPTION' || isMetered(values.category)
  return { ...values, splitMethod, category: keep ? values.category : '' }
}

export function validateInvoice(values: InvoiceValues): InvoiceErrors {
  const errors: InvoiceErrors = {}
  if (!values.supplier.trim()) errors.supplier = t.supplierRequired
  if (!values.number.trim()) errors.number = t.numberRequired
  if (!values.issueDate) errors.issueDate = t.issueDateRequired
  if (!values.category.trim()) errors.category = t.categoryRequired
  if (!parseMoney(values.amount)) errors.amount = t.amountInvalid // null (not a number) or 0
  return errors
}

/** Only for values that passed validateInvoice. */
export function toInput(values: InvoiceValues): InvoiceInput {
  return {
    ...values,
    supplier: values.supplier.trim(),
    number: values.number.trim(),
    category: values.category.trim(),
    amount: parseMoney(values.amount) ?? 0,
  }
}

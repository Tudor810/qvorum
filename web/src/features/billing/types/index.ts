import type { SplitMethod } from '@qvorum/shared'

/** What the invoice form holds while the administrator types: the amount is text, in lei. */
export interface InvoiceValues {
  supplier: string
  number: string
  issueDate: string
  month: string
  category: string
  amount: string
  splitMethod: SplitMethod
}

export type InvoiceErrors = Partial<Record<keyof InvoiceValues, string>>

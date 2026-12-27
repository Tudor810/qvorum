// Turns the building's bill into a table: one row per apartment, one column per category.
import { ApiError, type BillItem, type Money } from '@qvorum/shared'

const sum = (amounts: Money[]) => amounts.reduce((total, amount) => total + amount, 0)

/** The categories on the bill, in the order of the invoices. */
export function categoriesOf(items: BillItem[]): string[] {
  return [...new Set(items.flatMap((item) => item.lines.map((line) => line.category)))]
}

/** What the apartments pay for a category; two invoices can have the same one. */
export function amountFor(items: BillItem[], category: string): Money {
  return sum(items.flatMap((item) => item.lines.filter((l) => l.category === category).map((l) => l.amount)))
}

export function totalOf(items: BillItem[], field: 'arrears' | 'penalties' | 'total'): Money {
  return sum(items.map((item) => item[field]))
}

/** The apartments without meter readings, from the 422 answer of POST /bills; otherwise empty. */
export function missingReadings(err: unknown): string[] {
  if (!(err instanceof ApiError) || err.status !== 422) return []
  const { apartments } = (err.body ?? {}) as { apartments?: unknown }
  return Array.isArray(apartments) ? apartments.map(String) : []
}

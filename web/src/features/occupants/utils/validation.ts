// The declaration form's rules: a whole number, 0 or more, and a month (sent as its first day).
import { strings, type OccupancyInput } from '@qvorum/shared'

const t = strings.occupants

export interface DeclarationValues {
  /** As typed, e.g. "3". */
  occupants: string
  /** From <input type="month">, e.g. "2027-01". */
  month: string
}

export type DeclarationErrors = Partial<Record<keyof DeclarationValues, string>>

export function validateDeclaration({ occupants, month }: DeclarationValues): DeclarationErrors {
  const errors: DeclarationErrors = {}
  if (!occupants.trim()) errors.occupants = t.countRequired
  else if (!/^\d+$/.test(occupants.trim())) errors.occupants = t.countInvalid
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) errors.month = t.monthRequired
  return errors
}

export function toOccupancyInput({ occupants, month }: DeclarationValues): OccupancyInput {
  return { occupants: Number(occupants.trim()), validFrom: `${month}-01` }
}

/** The month of a date as "YYYY-MM", in local time: the form's default is the current month. */
export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

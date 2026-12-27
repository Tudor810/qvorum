// UC6 – the declaration form's rules: a whole number, 0 or more, and a month (sent as its first day).
import { strings } from '../strings'
import type { FieldErrors, OccupancyInput } from '../types'

const t = strings.occupants

export interface DeclarationValues {
  /** As typed, e.g. "3". */
  occupants: string
  /** The month the number applies from, e.g. "2027-01". */
  month: string
}

export type DeclarationErrors = FieldErrors<DeclarationValues>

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

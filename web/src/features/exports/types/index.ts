export type ExportList = 'bill' | 'payments' | 'arrears'

export interface ExportValues {
  list: ExportList
  /** For the bill: "2026-10". */
  month: string
  /** For the payments: the first and the last day. */
  from: string
  to: string
  /** For the arrears. */
  date: string
}

export type ExportErrors = Partial<Record<'from' | 'to' | 'date', string>>

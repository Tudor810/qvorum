// The rules of the export form and the name of the file.
import { strings } from '@qvorum/shared'
import { isDay, todayIso } from '../../arrears'
import { currentMonth, monthOptions } from '../../billing'
import type { ExportErrors, ExportValues } from '../types'

const t = strings.exports

/** Last month's bill (this month's is usually not published yet), this month's payments, today's arrears. */
export function initialValues(now = new Date()): ExportValues {
  const today = todayIso(now)
  const lastMonth = monthOptions(currentMonth(now), now)[1]
  return { list: 'bill', month: lastMonth, from: `${today.slice(0, 7)}-01`, to: today, date: today }
}

/** Checks only the fields of the chosen list. */
export function validateExport({ list, from, to, date }: ExportValues): ExportErrors {
  const errors: ExportErrors = {}
  if (list === 'arrears' && !isDay(date)) errors.date = t.dateRequired
  if (list === 'payments') {
    if (!isDay(from)) errors.from = t.dateRequired
    if (!isDay(to)) errors.to = t.dateRequired
    else if (isDay(from) && from > to) errors.to = t.periodInvalid
  }
  return errors
}

/** The same names as the server's: the browser does not let the page read the one in the answer. */
export function fileNameOf({ list, month, from, to, date }: ExportValues): string {
  const period = { bill: month, payments: `${from}-${to}`, arrears: date }[list]
  return `qvorum-${list}-${period}.csv`
}

/** With nothing to export, the server still sends the row with the column names. */
export function hasRows(csv: string): boolean {
  return csv.trim().includes('\n')
}

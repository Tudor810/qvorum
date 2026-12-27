import type { DeadlineType } from '@qvorum/shared'

/** What the form holds while the administrator types. */
export interface DeadlineValues {
  title: string
  description: string
  /** "2026-12-28", or '' while it is not chosen. */
  dueDate: string
  type: DeadlineType
  remindDaysBefore: string
}

export type DeadlineErrors = Partial<Record<keyof DeadlineValues, string>>

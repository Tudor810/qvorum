// The form's rules and conversions, and how a deadline is shown. Pure functions.
import { strings, type Deadline, type DeadlineInput, type DeadlineType, type Tone } from '@qvorum/shared'
import { isDay, todayIso } from '../../arrears'
import type { DeadlineErrors, DeadlineValues } from '../types'

const t = strings.calendar

export const TYPE_TONES: Record<DeadlineType, Tone> = {
  INSPECTION: 'info',
  CONTRACT: 'brand',
  PAYMENT: 'warning',
  OTHER: 'neutral',
}

export const reminderText = (days: number) => (days === 0 ? t.remindedOnDay : t.reminded(days))

/** The form for an existing deadline, or an empty one. */
export function toValues(deadline?: Deadline): DeadlineValues {
  return {
    title: deadline?.title ?? '',
    description: deadline?.description ?? '',
    dueDate: deadline?.dueDate ?? '',
    type: deadline?.type ?? 'INSPECTION',
    remindDaysBefore: String(deadline?.remindDaysBefore ?? 3),
  }
}

/** deadline: the one being edited. Its date can stay as it is, even in the past. */
export function validateDeadline(values: DeadlineValues, deadline?: Deadline, today = todayIso()): DeadlineErrors {
  const errors: DeadlineErrors = {}
  if (!values.title.trim()) errors.title = t.titleRequired
  if (!isDay(values.dueDate)) errors.dueDate = t.dateRequired
  else if (values.dueDate <= today && values.dueDate !== deadline?.dueDate) errors.dueDate = t.datePast
  const days = values.remindDaysBefore.trim()
  if (!/^\d{1,2}$/.test(days) || Number(days) > 90) errors.remindDaysBefore = t.remindInvalid
  return errors
}

export function toInput(values: DeadlineValues): DeadlineInput {
  return {
    title: values.title.trim(),
    description: values.description.trim() || null,
    dueDate: values.dueDate,
    type: values.type,
    remindDaysBefore: Number(values.remindDaysBefore),
  }
}

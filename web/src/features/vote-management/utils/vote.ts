// The new vote form's rules and conversions. Pure functions.
import { strings, type VoteInput } from '@qvorum/shared'
import type { VoteErrors, VoteValues } from '../types'

const t = strings.voteManagement

export const MIN_OPTIONS = 2

export const EMPTY_VOTE: VoteValues = {
  title: '',
  description: '',
  options: ['', ''],
  deadline: '',
  validationThreshold: '50',
}

/** now: ms, for the deadline. */
export function validateVote(values: VoteValues, now: number): VoteErrors {
  const errors: VoteErrors = {}
  if (!values.title.trim()) errors.title = t.titleRequired
  if (!values.description.trim()) errors.description = t.descriptionRequired

  // "Yes" and "yes" are the same option, as on the server.
  const options = values.options.map((o) => o.trim().toLowerCase())
  const problems = options.map((o, i) => (!o ? t.optionRequired : options.indexOf(o) < i ? t.optionDuplicate : ''))
  if (problems.some(Boolean)) errors.options = problems

  if (!values.deadline) errors.deadline = t.deadlineRequired
  else if (new Date(values.deadline).getTime() <= now) errors.deadline = t.deadlinePast

  const threshold = values.validationThreshold.trim()
  if (!/^\d{1,3}$/.test(threshold) || Number(threshold) < 1 || Number(threshold) > 100) {
    errors.validationThreshold = t.thresholdInvalid
  }
  return errors
}

export function toInput(values: VoteValues): VoteInput {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    options: values.options.map((o) => o.trim()),
    deadline: new Date(values.deadline).toISOString(), // from the user's time zone to UTC
    validationThreshold: Number(values.validationThreshold),
  }
}

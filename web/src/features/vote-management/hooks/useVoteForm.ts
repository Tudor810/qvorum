// ViewModel of the new vote form (POST /votes).
import { errorMessage, fieldErrorsFrom, type Vote } from '@qvorum/shared'
import { useState } from 'react'
import { createVoteRequest } from '../api/voteManagementApi'
import type { VoteErrors, VoteValues } from '../types'
import { EMPTY_VOTE, toInput, validateVote } from '../utils/vote'

export function useVoteForm() {
  const [values, setValues] = useState<VoteValues>(EMPTY_VOTE)
  const [errors, setErrors] = useState<VoteErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  /** How many times the form was refused, so the view can move to the first wrong field. */
  const [refusals, setRefusals] = useState(0)

  /** Shows the field errors; true when there are any. */
  function refused(found: VoteErrors): boolean {
    setErrors(found)
    if (Object.keys(found).length === 0) return false
    setRefusals((n) => n + 1)
    return true
  }

  /** Resolves to the new vote, or null when something is wrong. */
  async function submit(): Promise<Vote | null> {
    setError(null)
    if (refused(validateVote(values, Date.now()))) return null

    setLoading(true)
    try {
      return await createVoteRequest(toInput(values))
    } catch (err) {
      const { title, description, deadline, validationThreshold } = values
      if (!refused(fieldErrorsFrom(err, { title, description, deadline, validationThreshold }))) {
        setError(errorMessage(err))
      }
      return null
    } finally {
      setLoading(false)
    }
  }

  function change(name: Exclude<keyof VoteValues, 'options'>, value: string) {
    setValues((v) => ({ ...v, [name]: value }))
  }

  /** The messages belong to positions in the list, so they are cleared when the list changes. */
  function setOptions(options: string[]) {
    setValues((v) => ({ ...v, options }))
    setErrors((e) => ({ ...e, options: undefined }))
  }

  return {
    values,
    errors,
    error,
    loading,
    refusals,
    change,
    changeOption: (index: number, text: string) => setOptions(values.options.map((o, i) => (i === index ? text : o))),
    addOption: () => setOptions([...values.options, '']),
    removeOption: (index: number) => setOptions(values.options.filter((_, i) => i !== index)),
    submit,
  }
}

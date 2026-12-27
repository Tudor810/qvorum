import { strings } from '@qvorum/shared'
import { describe, expect, it } from 'vitest'
import { EMPTY_VOTE, toInput, validateVote } from './vote'

const t = strings.voteManagement
const NOW = new Date('2027-01-10T12:00').getTime()
const valid = {
  title: ' Roof ',
  description: 'Repair it?',
  options: [' Yes ', 'No'],
  deadline: '2027-01-20T18:00',
  validationThreshold: '60',
}

describe('validateVote', () => {
  it('accepts a complete vote', () => {
    expect(validateVote(valid, NOW)).toEqual({})
  })

  it('requires every field', () => {
    expect(validateVote({ ...EMPTY_VOTE, validationThreshold: '' }, NOW)).toEqual({
      title: t.titleRequired,
      description: t.descriptionRequired,
      options: [t.optionRequired, t.optionRequired],
      deadline: t.deadlineRequired,
      validationThreshold: t.thresholdInvalid,
    })
  })

  it('marks the repeated option, ignoring upper and lower case', () => {
    expect(validateVote({ ...valid, options: ['Yes', 'No', ' yes'] }, NOW).options).toEqual(['', '', t.optionDuplicate])
  })

  it('needs a deadline in the future', () => {
    expect(validateVote({ ...valid, deadline: '2027-01-10T12:00' }, NOW).deadline).toBe(t.deadlinePast)
    expect(validateVote({ ...valid, deadline: '2027-01-10T12:01' }, NOW).deadline).toBeUndefined()
  })

  it.each(['0', '101', '12.5', '-5', 'half'])('refuses the threshold %s', (validationThreshold) => {
    expect(validateVote({ ...valid, validationThreshold }, NOW).validationThreshold).toBe(t.thresholdInvalid)
  })
})

it('sends trimmed texts, the deadline in UTC and the threshold as a number', () => {
  expect(toInput(valid)).toEqual({
    title: 'Roof',
    description: 'Repair it?',
    options: ['Yes', 'No'],
    deadline: new Date(2027, 0, 20, 18).toISOString(),
    validationThreshold: 60,
  })
})

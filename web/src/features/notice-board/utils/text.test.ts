import { describe, expect, it } from 'vitest'
import { excerpt, parseType } from './text'

describe('excerpt', () => {
  it('keeps short texts and joins their lines', () => {
    expect(excerpt('Line one.\n\nLine two.')).toBe('Line one. Line two.')
  })

  it('cuts long texts at a word', () => {
    expect(excerpt('alpha beta gamma delta', 12)).toBe('alpha beta…')
  })
})

describe('parseType', () => {
  it('accepts only real announcement types', () => {
    expect(parseType('PLANNED_WORK')).toBe('PLANNED_WORK')
    expect(parseType('planned_work')).toBeUndefined()
    expect(parseType(null)).toBeUndefined()
  })
})

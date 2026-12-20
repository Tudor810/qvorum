import { strings } from '@qvorum/shared'
import { describe, expect, it } from 'vitest'
import { formatReading, parseReading, validateReading } from './reading'

const t = strings.meters
const jpeg = new File([new Uint8Array(100)], 'm.jpg', { type: 'image/jpeg' })

describe('parseReading', () => {
  it('accepts a dot or a comma and up to 3 decimals', () => {
    expect(parseReading('123.456')).toBe(123.456)
    expect(parseReading(' 123,4 ')).toBe(123.4)
    expect(parseReading('0')).toBe(0)
  })

  it('refuses negative numbers, more decimals and text', () => {
    expect(parseReading('-1')).toBeNull()
    expect(parseReading('1.2345')).toBeNull()
    expect(parseReading('12a')).toBeNull()
  })
})

describe('validateReading', () => {
  it('needs the value and the photo', () => {
    expect(validateReading({ value: '', photo: null })).toEqual({ value: t.valueRequired, photo: t.photoRequired })
    expect(validateReading({ value: 'x', photo: jpeg })).toEqual({ value: t.valueInvalid })
    expect(validateReading({ value: '230.1', photo: jpeg })).toEqual({})
  })
})

describe('formatReading', () => {
  it('groups thousands and keeps up to 3 decimals', () => {
    expect(formatReading(1610.35)).toBe('1,610.35')
    expect(formatReading(5)).toBe('5')
  })
})

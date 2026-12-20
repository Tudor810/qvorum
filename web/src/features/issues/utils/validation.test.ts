import { strings } from '@qvorum/shared'
import { describe, expect, it } from 'vitest'
import { photoError, validateReport } from './validation'

const t = strings.issues
const photo = (type: string, size: number) => new File([new Uint8Array(size)], 'photo', { type })

describe('validateReport', () => {
  it('needs a category and a description', () => {
    expect(validateReport({ category: '', description: '  ', photo: null })).toEqual({
      category: t.categoryRequired,
      description: t.descriptionRequired,
    })
    expect(validateReport({ category: 'PLUMBING', description: 'Leak', photo: null })).toEqual({})
  })
})

describe('photoError', () => {
  it('accepts JPEG and PNG up to 5 MB', () => {
    expect(photoError(photo('image/jpeg', 1000))).toBeNull()
    expect(photoError(photo('image/png', 5 * 1024 * 1024))).toBeNull()
  })

  it('refuses other types and bigger files', () => {
    expect(photoError(photo('image/gif', 1000))).toBe(t.photoType)
    expect(photoError(photo('image/jpeg', 5 * 1024 * 1024 + 1))).toBe(t.photoTooLarge)
  })
})

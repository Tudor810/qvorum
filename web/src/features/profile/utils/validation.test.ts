import { strings } from '@qvorum/shared'
import { describe, expect, it } from 'vitest'
import { toCredentialsInput, toProfileInput, validateCredentials, validateDetails } from './validation'

const t = strings.profile
const noChange = { currentPassword: 'Test1234!', newEmail: '', newPassword: '', confirmPassword: '' }

describe('validateDetails', () => {
  it('requires both names and the phone', () => {
    expect(validateDetails({ firstName: ' ', lastName: '', phone: '' })).toEqual({
      firstName: t.firstNameRequired,
      lastName: t.lastNameRequired,
      phone: t.phoneInvalid,
    })
  })

  it('accepts usual phone formats and rejects others', () => {
    expect(validateDetails({ firstName: 'Ana', lastName: 'Pop', phone: '+40 722 123 456' })).toEqual({})
    expect(validateDetails({ firstName: 'Ana', lastName: 'Pop', phone: '0722-123-456' })).toEqual({})
    expect(validateDetails({ firstName: 'Ana', lastName: 'Pop', phone: '12ab' }).phone).toBe(t.phoneInvalid)
  })

  it('sends trimmed values', () => {
    expect(toProfileInput({ firstName: ' Ana ', lastName: 'Pop', phone: ' 0722 123 456 ' })).toEqual({
      firstName: 'Ana',
      lastName: 'Pop',
      phone: '0722 123 456',
    })
  })
})

describe('validateCredentials', () => {
  it('needs the current password and something to change', () => {
    expect(validateCredentials({ ...noChange, currentPassword: '' }, 'a@b.ro')).toEqual({
      currentPassword: t.currentRequired,
      newEmail: t.nothingToChange,
    })
  })

  it('checks the new email', () => {
    expect(validateCredentials({ ...noChange, newEmail: 'nope' }, 'a@b.ro').newEmail).toBe(t.emailInvalid)
    expect(validateCredentials({ ...noChange, newEmail: 'A@b.ro' }, 'a@b.ro').newEmail).toBe(t.emailSame)
    expect(validateCredentials({ ...noChange, newEmail: 'new@b.ro' }, 'a@b.ro')).toEqual({})
  })

  it('checks the new password and its repetition', () => {
    const weak = { ...noChange, newPassword: 'short', confirmPassword: 'short' }
    expect(validateCredentials(weak, 'a@b.ro')).toEqual({ newPassword: t.passwordWeak })
    const same = { ...noChange, newPassword: 'Test1234!', confirmPassword: 'Test1234!' }
    expect(validateCredentials(same, 'a@b.ro')).toEqual({ newPassword: t.passwordSame })
    const mismatch = { ...noChange, newPassword: 'NewPass123', confirmPassword: 'NewPass124' }
    expect(validateCredentials(mismatch, 'a@b.ro')).toEqual({ confirmPassword: t.passwordMismatch })
  })

  it('sends null for what does not change', () => {
    expect(toCredentialsInput({ ...noChange, newEmail: ' new@b.ro ' })).toEqual({
      currentPassword: 'Test1234!',
      newEmail: 'new@b.ro',
      newPassword: null,
    })
  })
})

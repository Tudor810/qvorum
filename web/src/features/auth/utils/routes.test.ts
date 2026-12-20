import { describe, expect, it } from 'vitest'
import { resident } from '../../../test/fixtures'
import { CHANGE_PASSWORD_PATH, DASHBOARD_PATH, homePathFor } from './routes'

describe('homePathFor', () => {
  it('sends a user with a temporary password to the change-password page', () => {
    expect(homePathFor({ ...resident, mustChangePassword: true })).toBe(CHANGE_PASSWORD_PATH)
  })

  it('sends everyone else to their home page', () => {
    expect(homePathFor(resident)).toBe(DASHBOARD_PATH)
  })
})

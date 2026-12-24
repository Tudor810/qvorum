import { describe, expect, it } from 'vitest'
import { resident } from '../../../test/fixtures'
import { ADMIN_HOME_PATH, CHANGE_PASSWORD_PATH, DASHBOARD_PATH, RESIDENT_HOME_PATH, homePathFor } from './routes'

describe('homePathFor', () => {
  it('sends a user with a temporary password to the change-password page, whatever the role', () => {
    expect(homePathFor({ ...resident, mustChangePassword: true })).toBe(CHANGE_PASSWORD_PATH)
    expect(homePathFor({ ...resident, roles: ['ADMINISTRATOR'], mustChangePassword: true })).toBe(CHANGE_PASSWORD_PATH)
  })

  it('sends a resident to the resident home page', () => {
    expect(homePathFor(resident)).toBe(RESIDENT_HOME_PATH)
  })

  it('sends the administrator to their pages and the president (who is also a resident) to the dashboard', () => {
    expect(homePathFor({ ...resident, roles: ['ADMINISTRATOR'] })).toBe(ADMIN_HOME_PATH)
    expect(homePathFor({ ...resident, roles: ['PRESIDENT', 'RESIDENT'] })).toBe(DASHBOARD_PATH)
  })
})

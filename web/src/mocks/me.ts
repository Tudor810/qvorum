// Mocks for the /me endpoints (UC1 change password, UC2 profile), only for the tests: the server has them.
// Rules follow docs/api-contract.md. To try the error paths:
//   - current password: the seed password (Test1234!) is right, anything else gives 401;
//   - new email: an address of another test account gives 409, one ending in @fail.test gives 502.
import { isEmail, isPhone, isStrongPassword, type CredentialsInput, type ProfileInput } from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { apiError, apiUrl, latency, loggedInUser, mockDb, passwordOf, SEED_EMAILS } from './utils'

function remember(userId: number, changes: object) {
  mockDb.profileChanges.set(userId, { ...mockDb.profileChanges.get(userId), ...changes })
}

export const meHandlers = [
  // UC2 – View profile
  http.get(apiUrl('/me'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    return user instanceof Response ? user : HttpResponse.json(user)
  }),

  // UC2 – Edit details
  http.put(apiUrl('/me'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user

    const body = (await request.json()) as ProfileInput
    const fields: Record<string, string> = {}
    if (!body.firstName?.trim()) fields.firstName = 'Enter your first name.'
    if (!body.lastName?.trim()) fields.lastName = 'Enter your last name.'
    if (body.phone !== null && !isPhone(body.phone)) fields.phone = 'Enter a valid phone number.'
    if (Object.keys(fields).length > 0) return apiError(400, 'Invalid data.', fields)

    const changes = { firstName: body.firstName.trim(), lastName: body.lastName.trim(), phone: body.phone }
    remember(user.id, changes)
    return HttpResponse.json({ ...user, ...changes })
  }),

  // UC2 – Change email or password
  http.put(apiUrl('/me/credentials'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user

    const body = (await request.json()) as CredentialsInput
    if (body.newEmail === null && body.newPassword === null) {
      return apiError(400, 'Enter a new email or a new password.')
    }
    if (body.newEmail !== null && !isEmail(body.newEmail)) {
      return apiError(400, 'Invalid data.', { newEmail: 'Enter a valid email address.' })
    }
    if (body.newPassword !== null && !isStrongPassword(body.newPassword)) {
      return apiError(400, 'Invalid data.', { newPassword: 'Use at least 8 characters, with a letter and a digit.' })
    }
    if (body.currentPassword !== passwordOf(user.id)) return apiError(401, 'Current password is wrong.')
    if (body.newEmail !== null && body.newEmail !== user.email && SEED_EMAILS.includes(body.newEmail)) {
      return apiError(409, 'This email is already used.')
    }
    if (body.newEmail?.endsWith('@fail.test')) {
      return apiError(502, 'We could not send the confirmation SMS, so nothing was changed. Try again later.')
    }

    if (body.newEmail !== null) remember(user.id, { email: body.newEmail })
    if (body.newPassword !== null) mockDb.passwords.set(user.id, body.newPassword)
    return new HttpResponse(null, { status: 204 })
  }),

  // UC1 – Change the temporary password (first login)
  http.put(apiUrl('/me/password'), async ({ request }) => {
    await latency()
    const user = await loggedInUser(request)
    if (user instanceof Response) return user

    const body = (await request.json()) as { currentPassword: string; newPassword: string }
    if (!isStrongPassword(body.newPassword)) {
      return apiError(400, 'Use at least 8 characters, with a letter and a digit.')
    }
    if (body.currentPassword !== passwordOf(user.id)) return apiError(401, 'Current password is wrong.')

    mockDb.passwords.set(user.id, body.newPassword)
    remember(user.id, { mustChangePassword: false })
    return new HttpResponse(null, { status: 204 })
  }),
]

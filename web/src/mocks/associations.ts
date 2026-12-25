// Mocks for UC11 – Register administrator account and add associations (only for the tests: the server has them).
// admin@qvorum.test manages the association from the server's seed (V5) and a second one, to try the selector.
// Registering sends no email: the answer contains the activation link. Registered accounts log in with any password.
// To try the error paths:
//   - registering an email of a test account (admin@qvorum.test), or a fiscal code already used (RO12345678), gives 409;
//   - an email ending in @fail.test gives 502;
//   - /verify-email?token=wrong gives 400, and so does a link opened twice;
//   - removing a staircase that has apartments (every one in the seed) gives 409.
import {
  compactCode,
  isEmail,
  isFiscalCode,
  isIban,
  isStrongPassword,
  MAX_PENALTY_RATE,
  ROLES,
  type Association,
  type AssociationInput,
  type AssociationUpdate,
  type RegisterInput,
  type User,
} from '@qvorum/shared'
import { http, HttpResponse } from 'msw/http'
import { apartmentsOf } from './apartments'
import { mockAccountOf, mockAccounts, mockSessionToken, saveMockAccount } from './accounts'
import { apiError, apiUrl, latency, loggedInUser, mockDb, SEED_EMAILS } from './utils'

const SEED: Association[] = [
  {
    id: 1,
    name: 'Asociatia de Proprietari Bloc M3',
    address: 'Str. Observatorului 12, Cluj-Napoca',
    fiscalCode: 'RO12345678',
    iban: 'RO49AAAA1B31007593840000',
    dueDay: 20,
    readingStartDay: 1,
    readingEndDay: 5,
    penaltyRate: 0.2,
    graceDays: 30,
    approvalThreshold: 500000,
    staircases: [
      { id: 1, name: 'A' },
      { id: 2, name: 'B' },
    ],
  },
  {
    id: 2,
    name: 'Asociatia de Proprietari Bloc T5',
    address: 'Str. Republicii 45, Cluj-Napoca',
    fiscalCode: 'RO87654321',
    iban: 'RO49AAAA1B31007593840000',
    dueDay: 25,
    readingStartDay: 20,
    readingEndDay: 25,
    penaltyRate: 0.1,
    graceDays: 30,
    approvalThreshold: 300000,
    staircases: [{ id: 3, name: '1' }],
  },
]
let nextId = 100

/** The administrator's associations. Changes are kept until the page reloads. */
export function associationsOf(user: User): Association[] {
  let list = mockDb.associations.get(user.id)
  if (!list) {
    const registered = mockAccounts().find((a) => a.user.id === user.id)
    mockDb.associations.set(user.id, (list = registered ? [registered.association] : structuredClone(SEED)))
  }
  return list
}

function fiscalCodeUsed(code: string, exceptId?: number): boolean {
  const all = [...SEED, ...mockAccounts().map((a) => a.association), ...[...mockDb.associations.values()].flat()]
  return all.some((a) => a.id !== exceptId && a.fiscalCode === compactCode(code))
}

function invalid(input: AssociationInput | AssociationUpdate) {
  const between = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max
  const fields: Record<string, string> = {}
  if (!input.name?.trim()) fields.name = 'Enter the name of the association.'
  if (!input.address?.trim()) fields.address = 'Enter the address.'
  if (!isFiscalCode(input.fiscalCode ?? '')) fields.fiscalCode = 'Enter a valid fiscal code.'
  if (!isIban(input.iban ?? '')) fields.iban = 'Enter a valid IBAN.'
  if (!between(input.dueDay, 1, 28)) fields.dueDay = 'Enter a day from 1 to 28.'
  if (!between(input.readingStartDay, 1, 31)) fields.readingStartDay = 'Enter a day from 1 to 31.'
  if (!between(input.readingEndDay, input.readingStartDay, 31)) fields.readingEndDay = 'Enter a later day, up to 31.'
  if (!(input.penaltyRate >= 0 && input.penaltyRate <= MAX_PENALTY_RATE)) {
    fields.penaltyRate = 'The penalty cannot exceed 0.2% per day.'
  }
  if (!between(input.graceDays, 0, 1000)) fields.graceDays = 'Enter 0 or more days.'
  if (!Number.isInteger(input.approvalThreshold) || input.approvalThreshold < 0) {
    fields.approvalThreshold = 'Enter an amount, 0 or more.'
  }
  if (!input.staircases?.length) fields.staircases = 'Add at least one staircase.'
  return Object.keys(fields).length > 0 ? fields : null
}

const toAssociation = (input: AssociationInput): Association => ({
  ...input,
  id: nextId++,
  staircases: input.staircases.map((name) => ({ id: nextId++, name })),
})

/** The logged-in administrator, or the error to answer with. */
async function administratorOf(request: Request): Promise<User | Response> {
  const user = await loggedInUser(request)
  if (user instanceof Response) return user
  return user.roles.includes(ROLES.ADMINISTRATOR) ? user : apiError(403, 'You are not allowed to do this.')
}

/** The association in X-Association-Id (contract §1.4), or the error to answer with. */
export async function selectedAssociationOf(request: Request): Promise<Association | Response> {
  const user = await administratorOf(request)
  if (user instanceof Response) return user
  const id = request.headers.get('X-Association-Id')
  if (!id) return apiError(400, 'Select an association.')
  return associationsOf(user).find((a) => a.id === Number(id)) ?? apiError(403, 'You do not manage this association.')
}

export const associationHandlers = [
  // UC11 – Register
  http.post(apiUrl('/auth/register'), async ({ request }) => {
    await latency()
    const { administrator, association } = (await request.json()) as RegisterInput
    const fields: Record<string, string> = {}
    if (!isEmail(administrator.email)) fields['administrator.email'] = 'Enter a valid email address.'
    if (!isStrongPassword(administrator.password)) fields['administrator.password'] = 'The password is too weak.'
    for (const [name, message] of Object.entries(invalid(association) ?? {})) fields[`association.${name}`] = message
    if (Object.keys(fields).length > 0) return apiError(400, 'Invalid data.', fields)

    const emails = [...SEED_EMAILS, ...mockAccounts().map((a) => a.user.email)]
    if (emails.includes(administrator.email.toLowerCase())) return apiError(409, 'This email is already registered.')
    if (fiscalCodeUsed(association.fiscalCode)) return apiError(409, 'This fiscal code is already registered.')
    if (administrator.email.endsWith('@fail.test')) {
      return apiError(502, 'We could not send the confirmation email. Try again later.')
    }

    // Ids above the server's, different for every account also after a reload.
    const id = 1000 * (mockAccounts().length + 1)
    const { firstName, lastName, email, phone } = administrator
    saveMockAccount({
      active: false,
      user: {
        id,
        firstName,
        lastName,
        email: email.toLowerCase(),
        phone,
        roles: [ROLES.ADMINISTRATOR],
        associationId: null,
        apartmentId: null,
        mustChangePassword: false,
      },
      association: {
        ...association,
        id: id + 1,
        staircases: association.staircases.map((name, i) => ({ id: id + 2 + i, name })),
      },
    })
    const message = `Check your email to activate the account. (Mock data, no email is sent: open /verify-email?token=mock-${id})`
    return HttpResponse.json({ message }, { status: 201 })
  }),

  // UC11 – Confirm the email
  http.post(apiUrl('/auth/verify-email'), async ({ request }) => {
    await latency()
    const { token } = (await request.json()) as { token: string }
    const account = mockAccounts().find((a) => !a.active && token === `mock-${a.user.id}`)
    if (!account) return apiError(400, 'The link is invalid or has expired.')
    saveMockAccount({ ...account, active: true })
    return HttpResponse.json({ token: mockSessionToken(account), user: account.user })
  }),

  // The session of registered accounts; every other request goes on to the real server.
  http.post(apiUrl('/auth/login'), async ({ request }) => {
    const { email } = (await request.clone().json()) as { email: string }
    const account = mockAccounts().find((a) => a.user.email === email.toLowerCase())
    if (!account) return undefined
    if (!account.active) return apiError(401, 'Invalid email or password.')
    return HttpResponse.json({ token: mockSessionToken(account), user: account.user })
  }),
  http.get(apiUrl('/auth/me'), ({ request }) => {
    const account = mockAccountOf(request)
    return account ? HttpResponse.json({ ...account.user, ...mockDb.profileChanges.get(account.user.id) }) : undefined
  }),
  http.post(apiUrl('/auth/logout'), ({ request }) =>
    mockAccountOf(request) ? new HttpResponse(null, { status: 204 }) : undefined,
  ),

  // UC11 – My associations
  http.get(apiUrl('/associations'), async ({ request }) => {
    await latency()
    const user = await administratorOf(request)
    return user instanceof Response ? user : HttpResponse.json(associationsOf(user))
  }),

  // UC11 – Add another association
  http.post(apiUrl('/associations'), async ({ request }) => {
    await latency()
    const user = await administratorOf(request)
    if (user instanceof Response) return user
    const input = (await request.json()) as AssociationInput
    const fields = invalid(input)
    if (fields) return apiError(400, 'Invalid data.', fields)
    associationsOf(user) // so the check below also sees this administrator's own ones
    if (fiscalCodeUsed(input.fiscalCode)) return apiError(409, 'This fiscal code is already registered.')

    const association = toAssociation(input)
    mockDb.associations.set(user.id, [association, ...associationsOf(user)])
    return HttpResponse.json(association, { status: 201 })
  }),

  // UC11 – Edit an association and its settings
  http.put(apiUrl('/associations/:id'), async ({ request, params }) => {
    await latency()
    const user = await administratorOf(request)
    if (user instanceof Response) return user
    const current = associationsOf(user).find((a) => a.id === Number(params.id))
    if (!current) return apiError(403, 'You do not manage this association.')
    const input = (await request.json()) as AssociationUpdate
    const fields = invalid(input)
    if (fields) return apiError(400, 'Invalid data.', fields)
    if (fiscalCodeUsed(input.fiscalCode, current.id)) return apiError(409, 'This fiscal code is already registered.')
    const removed = current.staircases.find((s) => !input.staircases.some((i) => i.id === s.id))
    if (removed && apartmentsOf(current.id).some((a) => a.staircaseId === removed.id)) {
      return apiError(409, `Staircase ${removed.name} still has apartments.`)
    }

    const updated: Association = {
      ...input,
      id: current.id,
      staircases: input.staircases.map(({ id, name }) => ({ id: id ?? nextId++, name })),
    }
    mockDb.associations.set(user.id, associationsOf(user).map((a) => (a.id === updated.id ? updated : a)))
    return HttpResponse.json(updated)
  }),
]

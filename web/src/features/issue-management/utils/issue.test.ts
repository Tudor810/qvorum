import { strings, type ServiceCompany } from '@qvorum/shared'
import { expect, it } from 'vitest'
import { groupByDomain, nextStatus, parseFilter, validateCompany } from './issue'

const t = strings.issueManagement

it('reads the filters from the address and ignores unknown values', () => {
  expect(parseFilter(new URLSearchParams('status=NEW&category=ELEVATOR'))).toEqual({ status: 'NEW', category: 'ELEVATOR' })
  expect(parseFilter(new URLSearchParams('status=LOST'))).toEqual({ status: undefined, category: undefined })
})

it('only moves the status forward', () => {
  expect(nextStatus('NEW')).toBe('IN_PROGRESS')
  expect(nextStatus('IN_PROGRESS')).toBe('RESOLVED')
  expect(nextStatus('RESOLVED')).toBeNull()
})

it('puts the companies of the domain first', () => {
  const company = (id: number, domain: ServiceCompany['domain']) => ({ id, domain }) as ServiceCompany
  const [plumber, electrician] = [company(1, 'PLUMBING'), company(2, 'ELECTRICAL')]
  expect(groupByDomain([plumber, electrician], 'ELECTRICAL')).toEqual({ matching: [electrician], others: [plumber] })
})

it('checks a service company', () => {
  expect(validateCompany({ name: ' ', domain: 'OTHER', email: 'x', phone: '12' })).toEqual({
    name: t.nameRequired,
    email: t.emailInvalid,
    phone: t.phoneInvalid,
  })
  expect(validateCompany({ name: 'Lift SRL', domain: 'ELEVATOR', email: 'a@b.ro', phone: '0264 555 101' })).toEqual({})
})

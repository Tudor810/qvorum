// Rules of the issue pages. Pure functions.
import {
  ISSUE_CATEGORIES,
  ISSUE_STATUSES,
  isEmail,
  isPhone,
  strings,
  type IssueFilter,
  type IssueStatus,
  type ServiceCompany,
} from '@qvorum/shared'
import type { CompanyErrors, CompanyValues } from '../types'

const t = strings.issueManagement

/** The filters in the address (?status=NEW&category=PLUMBING); unknown values mean "all". */
export function parseFilter(params: URLSearchParams): IssueFilter {
  return {
    status: ISSUE_STATUSES.find((s) => s === params.get('status')),
    category: ISSUE_CATEGORIES.find((c) => c === params.get('category')),
  }
}

/** The only status that may follow, or null when the issue is resolved. */
export function nextStatus(status: IssueStatus): IssueStatus | null {
  return ISSUE_STATUSES[ISSUE_STATUSES.indexOf(status) + 1] ?? null
}

/** Companies of the issue's domain first; the others can be chosen too. */
export function groupByDomain(companies: ServiceCompany[], domain: ServiceCompany['domain']) {
  return {
    matching: companies.filter((c) => c.domain === domain),
    others: companies.filter((c) => c.domain !== domain),
  }
}

export function toCompanyValues(company?: ServiceCompany): CompanyValues {
  return {
    name: company?.name ?? '',
    domain: company?.domain ?? 'PLUMBING',
    email: company?.email ?? '',
    phone: company?.phone ?? '',
  }
}

export function validateCompany(values: CompanyValues): CompanyErrors {
  const errors: CompanyErrors = {}
  if (!values.name.trim()) errors.name = t.nameRequired
  if (!isEmail(values.email.trim())) errors.email = t.emailInvalid
  if (!isPhone(values.phone.trim())) errors.phone = t.phoneInvalid
  return errors
}

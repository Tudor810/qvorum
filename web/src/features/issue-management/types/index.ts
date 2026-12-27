import type { IssueCategory } from '@qvorum/shared'

/** What the service company form holds while the administrator types. */
export interface CompanyValues {
  name: string
  domain: IssueCategory
  email: string
  phone: string
}

export type CompanyErrors = Partial<Record<keyof CompanyValues, string>>

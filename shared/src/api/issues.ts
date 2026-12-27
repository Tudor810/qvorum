// UC10 – Report an issue and track its status; UC17 – Manage issue reports (docs/api-contract.md).
import type {
  AssignmentInput,
  Id,
  IssueFilter,
  IssueInput,
  IssueReport,
  IssueStatusInput,
  ServiceCompany,
  ServiceCompanyInput,
} from '../types'
import type { ApiClient } from './client'

/**
 * The resident's own issues (their apartment), newest first.
 * mine=true: without it, a president who is also a resident gets the whole building's issues.
 */
export function getMyIssues(api: ApiClient) {
  return api.get<IssueReport[]>('/issues?mine=true')
}

/** One issue. 403 when it is not the resident's, 404 when it does not exist. */
export function getIssue(api: ApiClient, id: Id) {
  return api.get<IssueReport>(`/issues/${id}`)
}

/** Sends a report as multipart/form-data. 400 "The description is required." · 413 photo over 5 MB. */
export function reportIssue(api: ApiClient, { category, description, photo }: IssueInput) {
  const form = new FormData()
  form.append('category', category)
  form.append('description', description)
  // The React Native shape is accepted by its FormData, but not by the DOM typings.
  if (photo) form.append('photo', photo as Blob)
  return api.postForm<IssueReport>('/issues', form)
}

/** UC17, administrator and president: the whole building's issues, newest first. */
export function getIssues(api: ApiClient, { status, category }: IssueFilter = {}) {
  const query = [status && `status=${status}`, category && `category=${category}`].filter(Boolean).join('&')
  return api.get<IssueReport[]>(query ? `/issues?${query}` : '/issues')
}

/**
 * Emails the issue to the company, sets IN_PROGRESS and notifies the resident. Can be repeated until it is resolved.
 * 502: the email could not be sent, and nothing was changed.
 */
export function assignCompany(api: ApiClient, issueId: Id, input: AssignmentInput) {
  return api.put<IssueReport>(`/issues/${issueId}/assignment`, input)
}

/** Only NEW → IN_PROGRESS → RESOLVED; anything else gives 409. The resident is notified. */
export function changeIssueStatus(api: ApiClient, issueId: Id, input: IssueStatusInput) {
  return api.put<IssueReport>(`/issues/${issueId}/status`, input)
}

/** Ordered by name. */
export function getServiceCompanies(api: ApiClient) {
  return api.get<ServiceCompany[]>('/service-companies')
}

export function addServiceCompany(api: ApiClient, input: ServiceCompanyInput) {
  return api.post<ServiceCompany>('/service-companies', input)
}

export function updateServiceCompany(api: ApiClient, id: Id, input: ServiceCompanyInput) {
  return api.put<ServiceCompany>(`/service-companies/${id}`, input)
}

/** 409 "The company has issues in progress." */
export function deleteServiceCompany(api: ApiClient, id: Id) {
  return api.delete<void>(`/service-companies/${id}`)
}

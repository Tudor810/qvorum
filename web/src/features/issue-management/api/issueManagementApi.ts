// Model: binds the shared issue and service company endpoints to this app's API client.
import {
  addServiceCompany,
  assignCompany,
  changeIssueStatus,
  deleteServiceCompany,
  getIssue,
  getIssues,
  getServiceCompanies,
  updateServiceCompany,
  type AssignmentInput,
  type Id,
  type IssueFilter,
  type IssueStatusInput,
  type ServiceCompanyInput,
} from '@qvorum/shared'
import { api } from '../../../lib/api'

export function issuesRequest(filter: IssueFilter) {
  return getIssues(api, filter)
}

export function issueRequest(id: Id) {
  return getIssue(api, id)
}

export function assignCompanyRequest(issueId: Id, input: AssignmentInput) {
  return assignCompany(api, issueId, input)
}

export function changeStatusRequest(issueId: Id, input: IssueStatusInput) {
  return changeIssueStatus(api, issueId, input)
}

export function companiesRequest() {
  return getServiceCompanies(api)
}

/** id: the company to change; undefined to add a new one. */
export function saveCompanyRequest(input: ServiceCompanyInput, id?: Id) {
  return id === undefined ? addServiceCompany(api, input) : updateServiceCompany(api, id, input)
}

export function deleteCompanyRequest(id: Id) {
  return deleteServiceCompany(api, id)
}

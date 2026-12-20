// Model: binds the shared issue endpoints to this app's API client.
import { getIssue, getMyIssues, reportIssue, type Id, type IssueInput } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function myIssuesRequest() {
  return getMyIssues(api)
}

export function issueRequest(id: Id) {
  return getIssue(api, id)
}

export function reportIssueRequest(input: IssueInput) {
  return reportIssue(api, input)
}

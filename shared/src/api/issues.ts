// UC10 – Report an issue and track its status (docs/api-contract.md).
import type { Id, IssueInput, IssueReport } from '../types'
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

// View: the issue reports of the president's association, read-only.
import { IssueList } from './IssueList'

export function BuildingIssuesPage() {
  return <IssueList path="/president/issues" />
}

// View: UC17 – the building's issue reports, with filters, and the service companies below them.
import { strings } from '@qvorum/shared'
import { useAssociations } from '../../associations'
import { IssueList } from './IssueList'
import { ServiceCompanies } from './ServiceCompanies'

const t = strings.issueManagement

export function ManagedIssuesPage() {
  const { selected } = useAssociations()
  if (!selected) {
    return (
      <section className="stack">
        <h2>{t.title}</h2>
        <p className="text-muted">{t.noAssociation}</p>
      </section>
    )
  }
  return (
    <>
      <IssueList path="/admin/issues" />
      <ServiceCompanies />
    </>
  )
}

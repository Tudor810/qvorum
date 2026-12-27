// View: choose the service company that repairs the issue; the server emails it the details.
import { strings, type IssueReport, type ServiceCompany } from '@qvorum/shared'
import { useId, useState } from 'react'
import { groupByDomain } from '../utils/issue'

const t = strings.issueManagement

interface AssignFormProps {
  issue: IssueReport
  companies: ServiceCompany[]
  saving: boolean
  onAssign: (company: ServiceCompany, note: string) => void
}

export function AssignForm({ issue, companies, saving, onAssign }: AssignFormProps) {
  const [companyId, setCompanyId] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState(false)
  const id = useId()
  const { matching, others } = groupByDomain(companies, issue.category)

  return (
    <form
      className="card stack"
      noValidate
      aria-labelledby={`${id}-title`}
      onSubmit={(e) => {
        e.preventDefault()
        const company = companies.find((c) => c.id === Number(companyId))
        setError(!company)
        if (company) onAssign(company, note)
      }}
    >
      <h3 id={`${id}-title`}>{t.assignTitle}</h3>
      {companies.length === 0 ? (
        <p className="text-muted">{t.noCompanies}</p>
      ) : (
        <>
          <p className="text-sm text-muted">{t.assignIntro}</p>
          <div className="field">
            <label className="label" htmlFor={`${id}-company`}>
              {t.company}
            </label>
            <select
              id={`${id}-company`}
              className="input"
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-company-error` : undefined}
            >
              <option value="">{t.chooseCompany}</option>
              <Companies label={strings.issues.categories[issue.category]} companies={matching} />
              <Companies label={t.otherCompanies} companies={others} />
            </select>
            {error && (
              <span id={`${id}-company-error`} className="error" role="alert">
                {t.companyRequired}
              </span>
            )}
          </div>
          <div className="field">
            <label className="label" htmlFor={`${id}-note`}>
              {t.note}
            </label>
            <textarea
              id={`${id}-note`}
              className="input"
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-describedby={`${id}-note-hint`}
            />
            <span id={`${id}-note-hint`} className="hint">
              {t.noteHint}
            </span>
          </div>
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {t.assign}
            </button>
          </div>
        </>
      )}
    </form>
  )
}

function Companies({ label, companies }: { label: string; companies: ServiceCompany[] }) {
  if (companies.length === 0) return null
  return (
    <optgroup label={label}>
      {companies.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </optgroup>
  )
}

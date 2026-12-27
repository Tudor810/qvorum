// View: the form that adds or edits a service company.
import { ISSUE_CATEGORIES, strings, type IssueCategory, type ServiceCompany } from '@qvorum/shared'
import { useId } from 'react'
import { FormField } from '../../../components/FormField'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { useCompanyForm } from '../hooks/useCompanyForm'

const t = strings.issueManagement

interface CompanyFormProps {
  /** undefined: add a new company. */
  company?: ServiceCompany
  onSaved: (company: ServiceCompany) => void
  onCancel: () => void
}

export function CompanyForm({ company, onSaved, onCancel }: CompanyFormProps) {
  const { values, errors, error, loading, refusals, change, submit } = useCompanyForm(company)
  const form = useFocusFirstError(refusals)
  const id = useId()

  return (
    <form
      ref={form}
      className="card stack"
      noValidate
      aria-labelledby={`${id}-title`}
      onSubmit={async (e) => {
        e.preventDefault()
        const saved = await submit()
        if (saved) onSaved(saved)
      }}
    >
      <h3 id={`${id}-title`}>{company ? t.editCompany(company.name) : t.addCompany}</h3>
      <div className="form-grid">
        <FormField
          label={t.name}
          maxLength={150}
          autoFocus
          value={values.name}
          onChange={(v) => change('name', v)}
          error={errors.name}
        />
        <div className="field">
          <label className="label" htmlFor={`${id}-domain`}>
            {t.domain}
          </label>
          <select
            id={`${id}-domain`}
            className="input"
            value={values.domain}
            onChange={(e) => change('domain', e.target.value as IssueCategory)}
          >
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {strings.issues.categories[c]}
              </option>
            ))}
          </select>
        </div>
        <FormField
          label={t.email}
          type="email"
          maxLength={255}
          value={values.email}
          onChange={(v) => change('email', v)}
          error={errors.email}
        />
        <FormField
          label={t.phone}
          type="tel"
          maxLength={20}
          value={values.phone}
          onChange={(v) => change('phone', v)}
          error={errors.phone}
        />
      </div>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {strings.common.save}
        </button>
        <button type="button" className="btn btn-secondary" disabled={loading} onClick={onCancel}>
          {strings.common.cancel}
        </button>
      </div>
    </form>
  )
}

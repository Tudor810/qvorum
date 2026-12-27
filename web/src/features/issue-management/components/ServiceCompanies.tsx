// View: UC17 – the service companies of the association: a table, and the form to add or edit one.
import { strings } from '@qvorum/shared'
import { ConfirmDelete } from '../../../components/ConfirmDelete'
import { useServiceCompanies } from '../hooks/useServiceCompanies'
import { CompanyForm } from './CompanyForm'

const t = strings.issueManagement

export function ServiceCompanies() {
  const { companies, loading, error, editing, deletingId, deleteError, done, edit, saved, remove } =
    useServiceCompanies()

  return (
    <section className="stack">
      <div className="row row-between">
        <h2>{t.companies}</h2>
        <button type="button" className="btn btn-secondary" disabled={loading} onClick={() => edit('new')}>
          {t.addCompany}
        </button>
      </div>

      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {(error ?? deleteError) && (
        <p className="alert alert-danger" role="alert">
          {error ?? deleteError}
        </p>
      )}
      {done && (
        <p className="alert alert-success" role="status">
          {done}
        </p>
      )}
      {editing && (
        <CompanyForm
          key={editing === 'new' ? 'new' : editing.id}
          company={editing === 'new' ? undefined : editing}
          onSaved={saved}
          onCancel={() => edit(null)}
        />
      )}
      {!loading && !error && companies.length === 0 && <p className="text-muted">{t.noCompaniesYet}</p>}

      {companies.length > 0 && (
        <div className="card">
          {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
          <div className="table-scroll" tabIndex={0} role="group" aria-label={t.companies}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t.name}</th>
                  <th scope="col">{t.domain}</th>
                  <th scope="col">{t.email}</th>
                  <th scope="col">{t.phone}</th>
                  <th scope="col">{t.actions}</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((company) => (
                  <tr key={company.id}>
                    <th scope="row">{company.name}</th>
                    <td>{strings.issues.categories[company.domain]}</td>
                    <td>{company.email}</td>
                    <td>{company.phone}</td>
                    <td>
                      <div className="row">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          aria-label={t.editCompany(company.name)}
                          onClick={() => edit(company)}
                        >
                          {t.edit}
                        </button>
                        <ConfirmDelete
                          label={t.deleteCompany(company.name)}
                          question={t.confirmDelete(company.name)}
                          loading={deletingId === company.id}
                          onConfirm={() => remove(company)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}

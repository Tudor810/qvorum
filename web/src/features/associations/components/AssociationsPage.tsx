// View: UC11 – "My associations": which one is selected, and the buttons to switch, edit and add.
import { strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { useAssociations } from '../hooks/useAssociations'

const t = strings.associations

export function AssociationsPage() {
  const { associations, selected, select } = useAssociations()

  return (
    <section className="stack">
      <div className="row row-between">
        <h2>{t.title}</h2>
        <Link to="/admin/associations/new" className="btn btn-primary">
          {t.add}
        </Link>
      </div>
      <p className="text-muted">{associations.length > 0 ? t.intro : t.empty}</p>

      {associations.length > 0 && (
        <ul className="stack list-plain" aria-label={t.title}>
          {associations.map((association) => (
            <li key={association.id} className="card stack">
              <div className="row">
                <h3>{association.name}</h3>
                {association.id === selected?.id && <span className="badge badge-brand">{t.selected}</span>}
              </div>
              <p className="text-sm text-muted">
                {association.address} · {t.fiscalCode}: {association.fiscalCode}
              </p>
              <div className="row">
                {association.id !== selected?.id && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    aria-label={t.selectFor(association.name)}
                    onClick={() => select(association.id)}
                  >
                    {t.select}
                  </button>
                )}
                <Link
                  to={`/admin/associations/${association.id}/edit`}
                  className="btn btn-secondary btn-sm"
                  aria-label={t.editFor(association.name)}
                >
                  {t.edit}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

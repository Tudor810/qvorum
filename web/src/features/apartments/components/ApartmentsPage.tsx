// View: UC12 – the apartments of the selected association, with their meters.
import { strings } from '@qvorum/shared'
import { Link, useLocation } from 'react-router'
import { ConfirmDelete } from '../../../components/ConfirmDelete'
import { useApartments } from '../hooks/useApartments'
import { ApartmentTable } from './ApartmentTable'

const t = strings.apartments

export function ApartmentsPage() {
  const { hasAssociation, apartments, staircases, shareTotal, loading, error, deletingId, deleteError, deleted, remove } =
    useApartments()
  // Set by the form page after saving.
  const saved = (useLocation().state as { saved?: string } | null)?.saved
  const done = deleted ? t.deleted(deleted) : saved && !deleteError ? t.saved(saved) : null

  if (!hasAssociation) {
    return (
      <section className="stack">
        <h2>{t.title}</h2>
        <p className="text-muted">{t.noAssociation}</p>
      </section>
    )
  }

  return (
    <section className="stack">
      <div className="row row-between">
        <h2>{t.title}</h2>
        <Link to="/admin/apartments/new" className="btn btn-primary">
          {t.add}
        </Link>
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
      {shareTotal && <p className="alert alert-warning">{t.sharesOff(shareTotal)}</p>}
      {!loading && !error && apartments.length === 0 && <p className="text-muted">{t.empty}</p>}

      {apartments.length > 0 && (
        <ApartmentTable
          apartments={apartments}
          staircases={staircases}
          actions={(apartment) => (
            <div className="row">
              <Link
                to={`/admin/apartments/${apartment.id}/edit`}
                className="btn btn-secondary btn-sm"
                aria-label={t.editFor(apartment.number)}
              >
                {t.edit}
              </Link>
              <ConfirmDelete
                label={t.deleteFor(apartment.number)}
                question={t.confirmDelete(apartment.number)}
                loading={deletingId === apartment.id}
                onConfirm={() => remove(apartment)}
              />
            </div>
          )}
        />
      )}
    </section>
  )
}

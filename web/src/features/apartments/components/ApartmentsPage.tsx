// View: UC12 – the apartments of the selected association, with their meters.
import { strings } from '@qvorum/shared'
import { Link, useLocation } from 'react-router'
import { ConfirmDelete } from '../../../components/ConfirmDelete'
import { useApartments } from '../hooks/useApartments'
import { shareToPercent } from '../utils/apartment'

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
        <div className="card">
          {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
          <div className="table-scroll" tabIndex={0} role="group" aria-label={t.title}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t.number}</th>
                  <th scope="col">{t.staircase}</th>
                  <th scope="col" className="num">
                    {t.floor}
                  </th>
                  <th scope="col" className="num">
                    {t.area}
                  </th>
                  <th scope="col" className="num">
                    {t.share}
                  </th>
                  <th scope="col" className="num">
                    {t.occupants}
                  </th>
                  <th scope="col">{t.resident}</th>
                  <th scope="col">{t.meters}</th>
                  <th scope="col">{t.actions}</th>
                </tr>
              </thead>
              <tbody>
                {apartments.map((apartment) => (
                  <tr key={apartment.id}>
                    <th scope="row">{apartment.number}</th>
                    <td>{staircases.find((s) => s.id === apartment.staircaseId)?.name}</td>
                    <td className="num">{apartment.floor}</td>
                    <td className="num">{apartment.area}</td>
                    <td className="num">{shareToPercent(apartment.share)}</td>
                    <td className="num">{apartment.occupants}</td>
                    <td>{apartment.residentName ?? <span className="text-muted">{t.noResident}</span>}</td>
                    <td>
                      {apartment.meters.length === 0 ? (
                        <span className="text-muted">{t.noMeters}</span>
                      ) : (
                        <ul className="list-plain">
                          {apartment.meters.map((meter) => (
                            <li key={meter.id}>
                              {strings.meters.types[meter.type]}: {meter.serialNumber}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td>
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

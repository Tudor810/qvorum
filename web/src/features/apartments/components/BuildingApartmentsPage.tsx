// View: the apartments of the president's association, read-only.
// No staircases: only the administrator can ask for the association, which has their names.
import { strings } from '@qvorum/shared'
import { useBuildingApartments } from '../hooks/useBuildingApartments'
import { ApartmentTable } from './ApartmentTable'

const t = strings.apartments

export function BuildingApartmentsPage() {
  const { apartments, shareTotal, loading, error } = useBuildingApartments()

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {shareTotal && <p className="alert alert-warning">{t.sharesOff(shareTotal)}</p>}
      {!loading && !error && apartments.length === 0 && <p className="text-muted">{t.empty}</p>}
      {apartments.length > 0 && <ApartmentTable apartments={apartments} />}
    </section>
  )
}

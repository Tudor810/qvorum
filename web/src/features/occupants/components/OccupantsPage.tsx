// View: UC6 – the current number of occupants and the form to declare a change.
import { formatDate, formatMonth, strings } from '@qvorum/shared'
import { useAuth } from '../../auth'
import { useOccupancy } from '../hooks/useOccupancy'
import { DeclarationForm } from './DeclarationForm'

const t = strings.occupants

export function OccupantsPage() {
  const { user } = useAuth()
  const apartmentId = user?.apartmentId ?? null
  const { declaration, loading, error, declared } = useOccupancy(apartmentId)

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <p className="text-muted">{t.intro}</p>

      {apartmentId === null && <p className="alert alert-info">{t.noApartment}</p>}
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

      {apartmentId !== null && !loading && !error && (
        <>
          <section className="card stack" aria-labelledby="occupants-current-title">
            <h3 id="occupants-current-title">{t.current}</h3>
            {declaration ? (
              <>
                <p>
                  <strong>{t.people(declaration.occupants)}</strong> {t.since} {formatMonth(declaration.validFrom)}
                </p>
                <p className="text-sm text-muted">
                  {t.declaredOn} {formatDate(declaration.declaredAt)}
                </p>
              </>
            ) : (
              <p className="text-muted">{t.none}</p>
            )}
          </section>
          <DeclarationForm apartmentId={apartmentId} current={declaration} onSaved={declared} />
        </>
      )}
    </section>
  )
}

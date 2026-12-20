// View: UC5 – the apartment's meters, each with its last reading and a link to send a new one.
import { formatMonth, strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { useAuth } from '../../auth'
import { useMeters } from '../hooks/useMeters'
import { formatReading } from '../utils/reading'

const t = strings.meters

export function MetersPage() {
  const { user } = useAuth()
  const apartmentId = user?.apartmentId ?? null
  const { meters, loading, error } = useMeters(apartmentId)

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
      {apartmentId !== null && !loading && !error && meters.length === 0 && <p className="text-muted">{t.empty}</p>}

      {meters.length > 0 && (
        <ul className="stack list-plain" aria-label={t.title}>
          {meters.map((meter) => (
            <li key={meter.id} className="card stack">
              <h3>{t.types[meter.type]}</h3>
              <p className="text-sm text-muted">
                {t.serial}: {meter.serialNumber}
              </p>
              {meter.lastReading ? (
                <p>
                  {t.lastReading}:{' '}
                  <strong>
                    {formatReading(meter.lastReading.value)} {t.unit}
                  </strong>{' '}
                  ({formatMonth(meter.lastReading.month)}, {t.consumption.toLowerCase()}{' '}
                  {formatReading(meter.lastReading.consumption)} {t.unit})
                </p>
              ) : (
                <p className="text-muted">{t.noReading}</p>
              )}
              <div className="row">
                <Link
                  to={`/meters/${meter.id}`}
                  className="btn btn-primary btn-sm"
                  aria-label={`${t.submitFor}: ${t.types[meter.type]}`}
                >
                  {t.submitFor}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// View: UC5 – one meter: send this month's reading and see the history.
import { strings } from '@qvorum/shared'
import { Link, useParams } from 'react-router'
import { useAuth } from '../../auth'
import { useMeterReadings } from '../hooks/useMeterReadings'
import { useMeters } from '../hooks/useMeters'
import { ReadingForm } from './ReadingForm'
import { ReadingHistory } from './ReadingHistory'

const t = strings.meters

export function MeterPage() {
  const { id } = useParams()
  const { user } = useAuth()
  // The contract has no "one meter" endpoint: the meter comes from the apartment's list.
  const { meters, loading: metersLoading, error: metersError } = useMeters(user?.apartmentId ?? null)
  const meter = meters.find((m) => m.id === Number(id)) ?? null
  const history = useMeterReadings(meter?.id ?? null)

  const notFound = !metersLoading && !metersError && !meter

  return (
    <section className="stack">
      <p>
        <Link to="/meters">← {t.backToList}</Link>
      </p>

      {metersLoading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {metersError && (
        <p className="alert alert-danger" role="alert">
          {metersError}
        </p>
      )}
      {notFound && (
        <p className="alert alert-danger" role="alert">
          {t.notFound}
        </p>
      )}

      {meter && (
        <>
          <h2>{t.types[meter.type]}</h2>
          <p className="text-sm text-muted">
            {t.serial}: {meter.serialNumber}
          </p>

          <ReadingForm meterId={meter.id} onSaved={history.added} />

          <section className="card stack" aria-labelledby="meter-history-title">
            <h3 id="meter-history-title">{t.history}</h3>
            {history.loading && (
              <p className="text-muted" role="status">
                {strings.common.loading}
              </p>
            )}
            {history.error && (
              <p className="alert alert-danger" role="alert">
                {history.error}
              </p>
            )}
            {!history.loading && !history.error && <ReadingHistory readings={history.readings} />}
          </section>
        </>
      )}
    </section>
  )
}

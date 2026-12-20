// View: one meter's readings, newest first, with the consumption and a link to each photo.
import { formatDate, formatMonth, strings, type MeterReading } from '@qvorum/shared'
import { photoSrc } from '../../../lib/photoSrc'
import { formatReading } from '../utils/reading'

const t = strings.meters

export function ReadingHistory({ readings }: { readings: MeterReading[] }) {
  if (readings.length === 0) return <p className="text-muted">{t.noHistory}</p>

  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">{t.month}</th>
            <th scope="col" className="num">
              {t.value} ({t.unit})
            </th>
            <th scope="col" className="num">
              {t.consumption} ({t.unit})
            </th>
            <th scope="col">{t.submittedOn}</th>
            <th scope="col">{t.viewPhoto}</th>
          </tr>
        </thead>
        <tbody>
          {readings.map((r) => (
            <tr key={r.id}>
              <th scope="row">{formatMonth(r.month)}</th>
              <td className="num">{formatReading(r.value)}</td>
              <td className="num">{formatReading(r.consumption)}</td>
              <td>{formatDate(r.submittedAt)}</td>
              <td>
                <a href={photoSrc(r.photoUrl)} target="_blank" rel="noreferrer" aria-label={t.photoAlt(formatMonth(r.month))}>
                  {t.viewPhoto}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

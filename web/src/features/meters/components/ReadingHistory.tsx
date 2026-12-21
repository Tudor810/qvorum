// View: one meter's readings, newest first, with the consumption; a reading's photo opens below the table.
import { formatDate, formatMonth, strings, type MeterReading } from '@qvorum/shared'
import { useState } from 'react'
import { photoSrc } from '../../../lib/photoSrc'
import { formatReading } from '../utils/reading'

const t = strings.meters

export function ReadingHistory({ readings }: { readings: MeterReading[] }) {
  // Shown in the page, not in a new tab: browsers refuse to open data: URLs (the mocks' photos) as a page.
  const [openId, setOpenId] = useState<number | null>(null)
  const open = readings.find((r) => r.id === openId) ?? null

  if (readings.length === 0) return <p className="text-muted">{t.noHistory}</p>

  return (
    <div className="stack">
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
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={t.showPhoto(formatMonth(r.month))}
                    aria-pressed={r.id === openId}
                    onClick={() => setOpenId(r.id === openId ? null : r.id)}
                  >
                    {t.viewPhoto}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <figure className="stack">
          <img
            src={photoSrc(open.photoUrl)}
            alt={t.photoAlt(formatMonth(open.month))}
            style={{ maxWidth: '100%', width: 360, borderRadius: 8 }}
          />
          <figcaption className="row text-sm text-muted">
            {t.photoAlt(formatMonth(open.month))}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenId(null)}>
              {t.hidePhoto}
            </button>
          </figcaption>
        </figure>
      )}
    </div>
  )
}

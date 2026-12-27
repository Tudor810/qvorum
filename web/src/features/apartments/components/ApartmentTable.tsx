// View: the apartments with their meters. The administrator's page adds the buttons; the president only reads.
import { strings, type Apartment, type Staircase } from '@qvorum/shared'
import type { ReactNode } from 'react'
import { shareToPercent } from '../utils/apartment'

const t = strings.apartments

interface ApartmentTableProps {
  apartments: Apartment[]
  /** For the staircase names; without it there is no such column. */
  staircases?: Staircase[]
  /** The buttons of a row. */
  actions?: (apartment: Apartment) => ReactNode
}

export function ApartmentTable({ apartments, staircases, actions }: ApartmentTableProps) {
  return (
    <div className="card">
      {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
      <div className="table-scroll" tabIndex={0} role="group" aria-label={t.title}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t.number}</th>
              {staircases && <th scope="col">{t.staircase}</th>}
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
              {actions && <th scope="col">{t.actions}</th>}
            </tr>
          </thead>
          <tbody>
            {apartments.map((apartment) => (
              <tr key={apartment.id}>
                <th scope="row">{apartment.number}</th>
                {staircases && <td>{staircases.find((s) => s.id === apartment.staircaseId)?.name}</td>}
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
                {actions && <td>{actions(apartment)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

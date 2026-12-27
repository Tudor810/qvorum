// View: UC19 – the apartments in arrears at a day. The president sees the same page, at /president/arrears.
import { formatMoney, ROLES, strings } from '@qvorum/shared'
import { Link } from 'react-router'
import { useAuth } from '../../auth'
import { useArrears } from '../hooks/useArrears'
import { useDay } from '../hooks/useDay'
import { ApartmentPicker } from './ApartmentPicker'
import { DayField } from './DayField'

const t = strings.arrears

export function ArrearsPage() {
  const { user } = useAuth()
  const { day, changeDay } = useDay()
  const { rows, loading, error } = useArrears(day)
  const sum = (field: 'amountDue' | 'penalties' | 'total') => rows.reduce((total, row) => total + row[field], 0)

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <p className="text-muted">{t.intro}</p>
      <DayField day={day} onChange={changeDay} />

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
      {!loading && !error && rows.length === 0 && <p className="text-muted">{t.empty}</p>}

      {rows.length > 0 && (
        <div className="card">
          {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
          <div className="table-scroll" tabIndex={0} role="group" aria-label={t.title}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t.apartment}</th>
                  <th scope="col" className="num">
                    {t.total}
                  </th>
                  <th scope="col" className="num">
                    {t.amountDue}
                  </th>
                  <th scope="col" className="num">
                    {t.penalties}
                  </th>
                  <th scope="col" className="num">
                    {t.daysLate}
                  </th>
                  <th scope="col">{t.resident}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.apartmentId}>
                    <th scope="row">
                      <Link to={`${row.apartmentId}?date=${day}`} aria-label={t.openFor(row.apartmentNumber)}>
                        {row.apartmentNumber}
                      </Link>
                    </th>
                    <td className="num">
                      <strong>{formatMoney(row.total)}</strong>
                    </td>
                    <td className="num">{formatMoney(row.amountDue)}</td>
                    <td className="num">{formatMoney(row.penalties)}</td>
                    <td className="num">{row.daysLate}</td>
                    <td>{row.residentName ?? '–'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{t.total}</th>
                  <td className="num">
                    <strong>{formatMoney(sum('total'))}</strong>
                  </td>
                  <td className="num">{formatMoney(sum('amountDue'))}</td>
                  <td className="num">{formatMoney(sum('penalties'))}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* The president only reads, so there is nothing to record. */}
      {user?.roles.includes(ROLES.ADMINISTRATOR) && <ApartmentPicker />}
    </section>
  )
}

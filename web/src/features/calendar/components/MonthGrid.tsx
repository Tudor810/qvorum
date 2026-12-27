// View: one month as a table, from Monday to Sunday. Each deadline opens its edit page.
import { formatMonth, strings, type Deadline } from '@qvorum/shared'
import { Link } from 'react-router'
import { todayIso } from '../../arrears'
import { TYPE_TONES } from '../utils/deadline'
import { weeksOf } from '../utils/month'

const t = strings.calendar

export function MonthGrid({ month, deadlines }: { month: string; deadlines: Deadline[] }) {
  const today = todayIso()

  return (
    <table className="calendar" aria-label={formatMonth(month)}>
      <thead>
        <tr>
          {t.weekdays.map((weekday) => (
            <th key={weekday} scope="col" abbr={weekday}>
              {weekday.slice(0, 3)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeksOf(month).map((week, i) => (
          <tr key={i}>
            {week.map((day, weekday) => (
              <td key={weekday}>
                {day && (
                  <>
                    <span
                      className={`calendar-day${day === today ? ' calendar-today' : ''}`}
                      aria-current={day === today ? 'date' : undefined}
                    >
                      {Number(day.slice(8))}
                    </span>
                    {deadlines
                      .filter((d) => d.dueDate === day)
                      .map((d) => (
                        <Link
                          key={d.id}
                          to={`/admin/calendar/${d.id}/edit`}
                          className={`calendar-item badge badge-${TYPE_TONES[d.type]}`}
                          title={d.title}
                        >
                          {d.title}
                        </Link>
                      ))}
                  </>
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

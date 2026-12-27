// View: one column per month, made of one or more parts. Pointing at a month, or moving to it with the arrow
// keys, shows its values; the same numbers are also in a table under the chart.
import { formatMonth, strings } from '@qvorum/shared'
import { useState, type KeyboardEvent } from 'react'
import { axisTicks, showsLabel, sum } from '../utils/chart'

const t = strings.statistics

export interface ChartSeries {
  name: string
  /** The class with its colour, from global.css. */
  color: 'chart-primary' | 'chart-secondary'
}

interface ColumnChartProps {
  title: string
  /** From the bottom of the column to its top. */
  series: ChartSeries[]
  /** values: one for each series. */
  months: { month: string; values: number[] }[]
  format: (value: number) => string
  formatAxis: (value: number) => string
}

/** "2026-10" → "Oct 26" */
const shortMonth = (month: string) => `${formatMonth(month).slice(0, 3)} ${month.slice(2, 4)}`

export function ColumnChart({ title, series, months, format, formatAxis }: ColumnChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const ticks = axisTicks(Math.max(...months.map((m) => sum(m.values)), 0))
  const top = ticks[ticks.length - 1]
  if (top === 0) return <p className="text-muted">{t.noData}</p>

  const last = months.length - 1
  // Another period can have fewer months than the active one.
  const shown = active !== null && active <= last ? active : null

  function moveWithKeys(e: KeyboardEvent) {
    const next = {
      ArrowLeft: Math.max((shown ?? months.length) - 1, 0),
      ArrowRight: Math.min((shown ?? -1) + 1, last),
      Home: 0,
      End: last,
      Escape: null,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    setActive(next)
  }

  return (
    <figure className="chart">
      {series.length > 1 && (
        <div className="chart-legend">
          {series.map((s) => (
            <span key={s.name}>
              <span className={`chart-key ${s.color}`} />
              {s.name}
            </span>
          ))}
        </div>
      )}

      <div
        className="chart-plot"
        role="group"
        aria-label={t.chartHint(title)}
        tabIndex={0}
        onKeyDown={moveWithKeys}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
      >
        <div aria-hidden="true">
          {ticks.map((tick) => (
            <div key={tick} className="chart-tick" style={{ bottom: `${(tick / top) * 100}%` }}>
              <span>{formatAxis(tick)}</span>
            </div>
          ))}
          <div className="chart-columns">
            {months.map(({ month, values }, i) => (
              <div
                key={month}
                className={`chart-column${i === shown ? ' is-active' : ''}`}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
              >
                {/* In the page the top part comes first. */}
                {series
                  .map((s, n) => ({ ...s, value: values[n] }))
                  .filter((part) => part.value > 0)
                  .reverse()
                  .map((part) => (
                    <div
                      key={part.name}
                      className={`chart-bar ${part.color}`}
                      style={{ height: `${(part.value / top) * 100}%` }}
                    />
                  ))}
                {/* A phone has room for fewer labels; the CSS shows one of the two. */}
                {showsLabel(i, months.length, 6) && (
                  <span className="chart-label chart-label-wide">{shortMonth(month)}</span>
                )}
                {showsLabel(i, months.length, 3) && (
                  <span className="chart-label chart-label-narrow">{shortMonth(month)}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Always on the page: screen readers only announce what changes inside an existing region. */}
        <div role="status">
          {shown !== null && (
            <div className="chart-tooltip" style={tooltipPosition(shown, months.length)}>
              <div className="text-muted">{formatMonth(months[shown].month)}</div>
              {series.map((s, n) => (
                <div key={s.name}>
                  {series.length > 1 && <span className={`chart-key ${s.color}`} />}
                  <strong>{format(months[shown].values[n])}</strong> {s.name}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <details>
        <summary className="text-sm">{t.showTable}</summary>
        <div className="table-scroll" tabIndex={0} role="group" aria-label={title}>
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t.month}</th>
                {series.map((s) => (
                  <th key={s.name} scope="col" className="num">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map(({ month, values }) => (
                <tr key={month}>
                  <th scope="row">{formatMonth(month)}</th>
                  {values.map((value, n) => (
                    <td key={series[n].name} className="num">
                      {format(value)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}

/** Above its column; near the edges it moves inwards, so it never leaves the chart. */
function tooltipPosition(index: number, count: number) {
  const center = ((index + 0.5) / count) * 100
  return { left: `${center}%`, transform: `translateX(-${center}%)` }
}

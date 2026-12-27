// View: UC20 – consumption, expenses and collections in a period. The president sees the same page.
import {
  formatMoney,
  formatMonth,
  METER_TYPES,
  strings,
  type CategoryExpense,
  type MeterType,
  type MonthCollection,
  type MonthConsumption,
} from '@qvorum/shared'
import { useId } from 'react'
import { useStatistics } from '../hooks/useStatistics'
import { sum } from '../utils/chart'
import { monthOptions } from '../utils/period'
import { ColumnChart, type ChartSeries } from './ColumnChart'

const t = strings.statistics

const number = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 })
const percent = (value: number) => `${number.format(value)}%`
/** Whole lei on the axis: 125000 → "RON 1,250" */
const formatAxisMoney = (value: number) => formatMoney(value).replace(/\.00$/, '')

export function StatisticsPage() {
  const { from, to, meterType, periodError, data, loading, error, changeFilter } = useStatistics()
  const id = useId()

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      <div className="form-grid">
        <div className="field">
          <label className="label" htmlFor={`${id}-from`}>
            {t.from}
          </label>
          <MonthSelect
            id={`${id}-from`}
            value={from}
            errorId={periodError ? `${id}-error` : undefined}
            onChange={(month) => changeFilter('from', month)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor={`${id}-to`}>
            {t.to}
          </label>
          <MonthSelect
            id={`${id}-to`}
            value={to}
            errorId={periodError ? `${id}-error` : undefined}
            onChange={(month) => changeFilter('to', month)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor={`${id}-meter`}>
            {t.meterType}
          </label>
          <select
            id={`${id}-meter`}
            className="input"
            value={meterType}
            onChange={(e) => changeFilter('meter', e.target.value)}
          >
            {METER_TYPES.map((type) => (
              <option key={type} value={type}>
                {strings.meters.types[type]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {(periodError ?? error) && (
        <p id={`${id}-error`} className="alert alert-danger" role="alert">
          {periodError ?? error}
        </p>
      )}
      {loading && !data && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {data && (
        <div className={`stack${loading ? ' chart-loading' : ''}`} aria-busy={loading}>
          <Consumption months={data.consumption} meterType={data.meterType} />
          <Collections months={data.collections} />
          <Expenses expenses={data.expenses} />
        </div>
      )}
    </section>
  )
}

interface MonthSelectProps {
  id: string
  value: string
  /** The id of the error about the period, when there is one. */
  errorId?: string
  onChange: (month: string) => void
}

function MonthSelect({ id, value, errorId, onChange }: MonthSelectProps) {
  return (
    <select
      id={id}
      className="input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={errorId ? true : undefined}
      aria-describedby={errorId}
    >
      {monthOptions(value).map((month) => (
        <option key={month} value={month}>
          {formatMonth(month)}
        </option>
      ))}
    </select>
  )
}

function Consumption({ months, meterType }: { months: MonthConsumption[]; meterType: MeterType }) {
  const title = t.consumption(strings.meters.types[meterType])
  const unit = months[0]?.unit ?? strings.meters.unit
  const format = (value: number) => `${number.format(value)} ${unit}`
  const total = sum(months.map((m) => m.value))

  return (
    <section className="card stack">
      <h3>{title}</h3>
      {total > 0 && <p className="text-sm text-muted">{t.consumptionTotal(format(total), format(total / months.length))}</p>}
      <ColumnChart
        title={title}
        series={[{ name: t.consumptionValue, color: 'chart-primary' }]}
        months={months.map((m) => ({ month: m.month, values: [m.value] }))}
        format={format}
        formatAxis={format}
      />
    </section>
  )
}

const COLLECTION_SERIES: ChartSeries[] = [
  { name: t.collected, color: 'chart-primary' },
  { name: t.outstanding, color: 'chart-secondary' },
]

function Collections({ months }: { months: MonthCollection[] }) {
  const collected = sum(months.map((m) => m.collected))
  const billed = collected + sum(months.map((m) => m.outstanding))

  return (
    <section className="card stack">
      <h3>{t.collections}</h3>
      <p className="text-sm text-muted">
        {billed > 0 &&
          `${t.collectionsTotal(formatMoney(collected), formatMoney(billed), percent((collected / billed) * 100))} `}
        {t.collectionsIntro}
      </p>
      <ColumnChart
        title={t.collections}
        series={COLLECTION_SERIES}
        months={months.map((m) => ({ month: m.month, values: [m.collected, m.outstanding] }))}
        format={formatMoney}
        formatAxis={formatAxisMoney}
      />
    </section>
  )
}

function Expenses({ expenses }: { expenses: CategoryExpense[] }) {
  const largestFirst = [...expenses].sort((a, b) => b.amount - a.amount)

  return (
    <section className="card stack">
      <h3>{t.expenses}</h3>
      <p className="text-sm text-muted">{t.expensesIntro}</p>
      {expenses.length === 0 && <p className="text-muted">{t.noData}</p>}
      {expenses.length > 0 && (
        <ul className="stack list-plain" aria-label={t.expenses}>
          {largestFirst.map((expense) => (
            <li key={expense.category}>
              <div className="row row-between">
                <span>{expense.category}</span>
                <span className="text-sm text-muted">
                  {t.expenseShare(formatMoney(expense.amount), percent(expense.percent))}
                </span>
              </div>
              {/* The numbers are in the text above; the bar only repeats them. */}
              <progress className="progress" value={expense.percent} max={100} aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// View: UC21 – choose a list and its period, then download it as a CSV file.
import { formatMonth, strings } from '@qvorum/shared'
import { useId } from 'react'
import { FormField } from '../../../components/FormField'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { useAssociations } from '../../associations'
import { monthOptions } from '../../billing'
import { useExport } from '../hooks/useExport'
import type { ExportList } from '../types'

const t = strings.exports
const LISTS: ExportList[] = ['bill', 'payments', 'arrears']

export function ExportsPage() {
  const { selected } = useAssociations()

  return (
    <section className="stack">
      <h2>{t.title}</h2>
      {selected ? (
        <>
          <p className="text-muted">{t.intro}</p>
          <ExportForm />
        </>
      ) : (
        <p className="text-muted">{t.noAssociation}</p>
      )}
    </section>
  )
}

function ExportForm() {
  const { values, errors, error, result, loading, refusals, change, download } = useExport()
  const form = useFocusFirstError(refusals)
  const id = useId()

  return (
    <form
      ref={form}
      className="card stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void download()
      }}
    >
      <div className="field">
        <label className="label" htmlFor={`${id}-list`}>
          {t.list}
        </label>
        <select
          id={`${id}-list`}
          className="input"
          value={values.list}
          disabled={loading}
          onChange={(e) => change({ list: e.target.value as ExportList })}
          aria-describedby={`${id}-list-hint`}
        >
          {LISTS.map((list) => (
            <option key={list} value={list}>
              {t.lists[list]}
            </option>
          ))}
        </select>
        <span id={`${id}-list-hint`} className="hint">
          {t.hints[values.list]}
        </span>
      </div>

      <div className="form-grid">
        {values.list === 'bill' && (
          <div className="field">
            <label className="label" htmlFor={`${id}-month`}>
              {t.month}
            </label>
            <select
              id={`${id}-month`}
              className="input"
              value={values.month}
              disabled={loading}
              onChange={(e) => change({ month: e.target.value })}
            >
              {monthOptions(values.month).map((month) => (
                <option key={month} value={month}>
                  {formatMonth(month)}
                </option>
              ))}
            </select>
          </div>
        )}
        {values.list === 'payments' && (
          <>
            <FormField
              label={t.from}
              type="date"
              value={values.from}
              disabled={loading}
              onChange={(from) => change({ from })}
              error={errors.from}
            />
            <FormField
              label={t.to}
              type="date"
              value={values.to}
              disabled={loading}
              onChange={(to) => change({ to })}
              error={errors.to}
            />
          </>
        )}
        {values.list === 'arrears' && (
          <FormField
            label={t.date}
            type="date"
            value={values.date}
            disabled={loading}
            onChange={(date) => change({ date })}
            error={errors.date}
          />
        )}
      </div>

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {result && (
        <p className={`alert ${result.saved ? 'alert-success' : 'alert-info'}`} role="status">
          {result.message}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {t.download}
        </button>
      </div>
    </form>
  )
}

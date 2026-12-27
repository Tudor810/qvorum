// View: UC16 – add an invoice (/admin/invoices/new?month=) or edit one (/admin/invoices/:id/edit).
import {
  CONSUMPTION_CATEGORIES,
  formatMoney,
  formatMonth,
  SPLIT_METHODS,
  strings,
  type Invoice,
  type SplitMethod,
} from '@qvorum/shared'
import { useId } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { FormField } from '../../../components/FormField'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { useAssociations } from '../../associations'
import { useInvoice } from '../hooks/useInvoice'
import { useInvoiceForm } from '../hooks/useInvoiceForm'
import { monthOptions, parseMonth } from '../utils/month'

const t = strings.billing

export function InvoiceFormPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const { selected } = useAssociations()
  const { invoice, loading, error } = useInvoice(id)
  const month = invoice?.month ?? parseMonth(searchParams.get('month'))
  const problem = selected ? error : t.noAssociation

  return (
    <section className="stack">
      <p>
        <Link to={`/admin/invoices?month=${month}`}>← {t.backToList}</Link>
      </p>
      <h2>{id === undefined ? t.add : t.editTitle}</h2>
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {problem && (
        <p className="alert alert-danger" role="alert">
          {problem}
        </p>
      )}
      {selected && !loading && !problem && (
        <InvoiceForm key={id ?? 'new'} invoice={invoice} month={month} threshold={selected.approvalThreshold} />
      )}
    </section>
  )
}

function InvoiceForm({ invoice, month, threshold }: { invoice?: Invoice; month: string; threshold: number }) {
  const navigate = useNavigate()
  const { values, errors, error, loading, refusals, change, changeSplitMethod, submit } = useInvoiceForm(invoice, month)
  const form = useFocusFirstError(refusals)
  const id = useId()

  return (
    <form
      ref={form}
      className="card stack"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        const saved = await submit()
        if (!saved) return
        const message = saved.status === 'PENDING_APPROVAL' ? t.savedPending : t.saved
        navigate(`/admin/invoices?month=${saved.month}`, { state: { message } })
      }}
    >
      <div className="form-grid">
        <FormField
          label={t.supplier}
          maxLength={150}
          value={values.supplier}
          onChange={(v) => change('supplier', v)}
          error={errors.supplier}
        />
        <FormField
          label={t.number}
          maxLength={50}
          value={values.number}
          onChange={(v) => change('number', v)}
          error={errors.number}
        />
        <FormField
          label={t.issueDate}
          type="date"
          value={values.issueDate}
          onChange={(v) => change('issueDate', v)}
          error={errors.issueDate}
        />
        <FormField
          label={t.amount}
          inputMode="decimal"
          maxLength={12}
          value={values.amount}
          onChange={(v) => change('amount', v)}
          error={errors.amount}
          hint={t.thresholdHint(formatMoney(threshold))}
        />
        <div className="field">
          <label className="label" htmlFor={`${id}-month`}>
            {t.billMonth}
          </label>
          <select
            id={`${id}-month`}
            className="input"
            value={values.month}
            onChange={(e) => change('month', e.target.value)}
          >
            {monthOptions(values.month).map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor={`${id}-split`}>
            {t.split}
          </label>
          <select
            id={`${id}-split`}
            className="input"
            value={values.splitMethod}
            onChange={(e) => changeSplitMethod(e.target.value as SplitMethod)}
          >
            {SPLIT_METHODS.map((method) => (
              <option key={method} value={method}>
                {strings.bills.splitMethods[method]}
              </option>
            ))}
          </select>
        </div>
        {values.splitMethod === 'CONSUMPTION' ? (
          <div className="field">
            <label className="label" htmlFor={`${id}-category`}>
              {t.category}
            </label>
            <select
              id={`${id}-category`}
              className="input"
              value={values.category}
              onChange={(e) => change('category', e.target.value)}
              aria-invalid={errors.category ? true : undefined}
              aria-describedby={errors.category ? `${id}-category-error` : undefined}
            >
              <option value="">{t.chooseCategory}</option>
              {CONSUMPTION_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            {errors.category && (
              <span id={`${id}-category-error`} className="error">
                {errors.category}
              </span>
            )}
          </div>
        ) : (
          <FormField
            label={t.category}
            maxLength={30}
            value={values.category}
            onChange={(v) => change('category', v)}
            error={errors.category}
            hint={t.categoryHint}
          />
        )}
      </div>

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {strings.common.save}
        </button>
      </div>
    </form>
  )
}

// View: the maintenance bill of the month: generate the preview, check what each apartment pays, publish it.
import { formatDate, formatMoney, strings, type BillItem, type MaintenanceBill } from '@qvorum/shared'
import { useState } from 'react'
import { StatusBadge } from '../../../components/StatusBadge'
import { amountFor, categoriesOf, totalOf } from '../utils/bill'

const t = strings.billing

interface MonthBillProps {
  bill: MaintenanceBill | null
  hasInvoices: boolean
  /** For the president: no buttons. */
  readOnly: boolean
  busy: boolean
  error: { message: string; apartments: string[] } | null
  done: string | null
  onGenerate: () => Promise<void>
  onPublish: (billId: number) => Promise<void>
}

export function MonthBill({
  bill,
  hasInvoices,
  readOnly,
  busy,
  error,
  done,
  onGenerate,
  onPublish,
}: MonthBillProps) {
  const published = bill?.status === 'PUBLISHED'

  return (
    <section className="stack">
      <div className="row">
        <h3>{t.bill}</h3>
        {bill && <StatusBadge status={bill.status} label={t.billStatuses[bill.status]} />}
      </div>
      {error && (
        <div className="alert alert-danger" role="alert">
          <p>{error.message}</p>
          {error.apartments.length > 0 && <p>{t.missingReadings(error.apartments.join(', '))}</p>}
        </div>
      )}
      {done && (
        <p className="alert alert-success" role="status">
          {done}
        </p>
      )}

      {bill ? (
        <p className="text-sm text-muted">
          {t.due(formatDate(bill.dueDate))}
          {bill.publishedAt && `, ${t.publishedOn(formatDate(bill.publishedAt))}`}
        </p>
      ) : (
        <p className="text-muted">
          {t.noBill} {!readOnly && t.billIntro}
        </p>
      )}
      {bill && <BillTable items={bill.items} published={published} />}

      {!published && !readOnly && (
        <div className="row">
          <button
            type="button"
            className={bill ? 'btn btn-secondary' : 'btn btn-primary'}
            disabled={busy || !hasInvoices}
            onClick={() => void onGenerate()}
          >
            {bill ? t.generateAgain : t.generate}
          </button>
          {/* key: a new preview has to be confirmed again. */}
          {bill && <PublishBill key={bill.id} busy={busy} onConfirm={() => onPublish(bill.id)} />}
        </div>
      )}
    </section>
  )
}

function BillTable({ items, published }: { items: BillItem[]; published: boolean }) {
  const categories = categoriesOf(items)

  return (
    <div className="card">
      {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
      <div className="table-scroll" tabIndex={0} role="group" aria-label={t.bill}>
        <table className="table">
          <thead>
            <tr>
              <th scope="col">{t.apartment}</th>
              {[t.total, ...categories, t.arrears, t.penalties].map((column, i) => (
                // Not keyed by name: a category can be called "Total" too.
                <th key={i} scope="col" className="num">
                  {column}
                </th>
              ))}
              {published && <th scope="col">{t.payment}</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <th scope="row">{item.apartmentNumber}</th>
                <Amounts items={[item]} categories={categories} />
                {published && (
                  <td>
                    <StatusBadge status={item.status} label={strings.bills.statuses[item.status]} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t.total}</th>
              <Amounts items={items} categories={categories} />
              {published && <td />}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

/** The amounts of one apartment, or of all of them for the last row. The total is first, so it never scrolls away. */
function Amounts({ items, categories }: { items: BillItem[]; categories: string[] }) {
  return (
    <>
      <td className="num">
        <strong>{formatMoney(totalOf(items, 'total'))}</strong>
      </td>
      {categories.map((category) => (
        <td key={category} className="num">
          {formatMoney(amountFor(items, category))}
        </td>
      ))}
      <td className="num">{formatMoney(totalOf(items, 'arrears'))}</td>
      <td className="num">{formatMoney(totalOf(items, 'penalties'))}</td>
    </>
  )
}

/** Asks first: a published bill cannot be changed. */
function PublishBill({ busy, onConfirm }: { busy: boolean; onConfirm: () => Promise<void> }) {
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => setAsking(true)}>
        {t.publish}
      </button>
    )
  }
  return (
    <div className="row confirm" role="group" aria-label={t.publishQuestion}>
      <span className="text-sm">{t.publishQuestion}</span>
      <button
        type="button"
        className="btn btn-primary"
        disabled={busy}
        onClick={async () => {
          await onConfirm()
          setAsking(false)
        }}
      >
        {t.confirmPublish}
      </button>
      <button type="button" className="btn btn-secondary" autoFocus disabled={busy} onClick={() => setAsking(false)}>
        {strings.common.cancel}
      </button>
    </div>
  )
}

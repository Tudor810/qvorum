// View: the month's invoices. Once the bill is published they can only be read; the president always only reads.
import { formatDate, formatMoney, strings, type Invoice } from '@qvorum/shared'
import { Link } from 'react-router'
import { ConfirmDelete } from '../../../components/ConfirmDelete'
import { StatusBadge } from '../../../components/StatusBadge'

const t = strings.billing

interface InvoiceTableProps {
  month: string
  invoices: Invoice[]
  readOnly: boolean
  busy: boolean
  error: string | null
  done: string | null
  onDelete: (id: number) => Promise<void>
}

export function InvoiceTable({ month, invoices, readOnly, busy, error, done, onDelete }: InvoiceTableProps) {
  return (
    <section className="stack">
      <div className="row row-between">
        <h3>{t.invoices}</h3>
        {!readOnly && (
          <Link to={`/admin/invoices/new?month=${month}`} className="btn btn-primary">
            {t.add}
          </Link>
        )}
      </div>
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {done && (
        <p className="alert alert-success" role="status">
          {done}
        </p>
      )}
      {invoices.length === 0 && <p className="text-muted">{t.empty}</p>}

      {invoices.length > 0 && (
        <div className="card stack">
          {/* Focusable, so the table can also be scrolled with the keyboard on narrow screens. */}
          <div className="table-scroll" tabIndex={0} role="group" aria-label={t.invoices}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">{t.supplier}</th>
                  <th scope="col">{t.number}</th>
                  <th scope="col">{t.status}</th>
                  <th scope="col" className="num">
                    {t.amountColumn}
                  </th>
                  <th scope="col">{t.issueDate}</th>
                  <th scope="col">{t.category}</th>
                  <th scope="col">{t.split}</th>
                  {!readOnly && <th scope="col">{t.actions}</th>}
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => {
                  const name = t.invoiceName(invoice.supplier, invoice.number)
                  return (
                    <tr key={invoice.id}>
                      <th scope="row">{invoice.supplier}</th>
                      <td>{invoice.number}</td>
                      <td>
                        <StatusBadge status={invoice.status} label={t.statuses[invoice.status]} />
                      </td>
                      <td className="num">{formatMoney(invoice.amount)}</td>
                      <td>{formatDate(invoice.issueDate)}</td>
                      <td>{invoice.category}</td>
                      <td>{strings.bills.splitMethods[invoice.splitMethod]}</td>
                      {!readOnly && (
                        <td>
                          <div className="row">
                            <Link
                              to={`/admin/invoices/${invoice.id}/edit`}
                              className="btn btn-secondary btn-sm"
                              aria-label={t.editInvoice(name)}
                            >
                              {t.edit}
                            </Link>
                            <ConfirmDelete
                              label={t.deleteInvoice(name)}
                              question={t.confirmDelete(name)}
                              loading={busy}
                              onConfirm={() => onDelete(invoice.id)}
                            />
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {invoices.some((i) => i.status === 'REJECTED') && <p className="text-sm text-muted">{t.rejectedNote}</p>}
        </div>
      )}
    </section>
  )
}

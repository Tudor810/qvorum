// View: what a request is about, so the president can decide: the invoice, or the vote with its results.
import { formatDate, formatMoney, formatMonth, strings, type Invoice } from '@qvorum/shared'
import { VoteResultsSummary } from '../../votes'
import type { Approval } from '../api/approvalsApi'

const t = strings.approvals

export function ApprovalDetails({ approval }: { approval: Approval }) {
  if (approval.type === 'EXPENSE') return <InvoiceDetails invoice={approval.invoice} />
  const { vote, voteResults } = approval
  return (
    <>
      {vote && <p className="pre-line">{vote.description}</p>}
      {vote && <VoteResultsSummary results={voteResults} vote={vote} open={false} />}
    </>
  )
}

function InvoiceDetails({ invoice }: { invoice: Invoice }) {
  const rows = [
    [t.amount, formatMoney(invoice.amount)],
    [t.category, invoice.category],
    [t.split, strings.bills.splitMethods[invoice.splitMethod]],
    [t.billMonth, formatMonth(invoice.month)],
    [t.invoiceNumber, invoice.number],
    [t.issueDate, formatDate(invoice.issueDate)],
  ]
  return (
    <table className="table">
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            <td>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

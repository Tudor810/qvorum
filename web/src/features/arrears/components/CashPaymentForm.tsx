// View: records that the administrator received the money for a bill. Asks first: it cannot be undone.
import { formatMoney, formatMonth, strings, type BillItem } from '@qvorum/shared'
import { useId, useState } from 'react'
import { FormField } from '../../../components/FormField'
import { paidOnProblem, todayIso } from '../utils/date'

const t = strings.arrears

interface CashPaymentFormProps {
  /** The newest unpaid bill; null when everything is paid. */
  bill: BillItem | null
  saving: boolean
  onRecord: (bill: BillItem, paidOn: string) => Promise<void>
}

export function CashPaymentForm({ bill, saving, onRecord }: CashPaymentFormProps) {
  const [paidOn, setPaidOn] = useState(todayIso)
  const [problem, setProblem] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const id = useId()

  if (!bill) return <p className="text-muted">{t.nothingToPay}</p>
  const question = t.recordQuestion(formatMoney(bill.total))

  return (
    <form
      className="card stack"
      noValidate
      aria-labelledby={`${id}-title`}
      onSubmit={(e) => {
        e.preventDefault()
        const found = paidOnProblem(paidOn)
        setProblem(found)
        setAsking(!found)
      }}
    >
      <h3 id={`${id}-title`}>{t.cashTitle}</h3>
      <p>
        {t.cashBill(formatMonth(bill.month))} <strong>{formatMoney(bill.total)}</strong>
      </p>
      <p className="text-sm text-muted">{t.cashNote}</p>
      <div className="row">
        <FormField
          label={t.paidOn}
          type="date"
          max={todayIso()}
          value={paidOn}
          onChange={(value) => {
            setPaidOn(value)
            setAsking(false)
          }}
          error={problem ?? undefined}
        />
      </div>
      {asking ? (
        <div className="row" role="group" aria-label={question}>
          <span className="text-sm">{question}</span>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={async () => {
              await onRecord(bill, paidOn)
              setAsking(false)
            }}
          >
            {t.confirmRecord}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            autoFocus
            disabled={saving}
            onClick={() => setAsking(false)}
          >
            {strings.common.cancel}
          </button>
        </div>
      ) : (
        <div className="row">
          <button type="submit" className="btn btn-primary">
            {t.record}
          </button>
        </div>
      )}
    </form>
  )
}

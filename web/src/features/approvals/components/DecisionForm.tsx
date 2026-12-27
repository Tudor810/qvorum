// View: Approve or Reject. Approving asks first, rejecting asks for the reason.
import { strings, type DecisionInput } from '@qvorum/shared'
import { useId, useState } from 'react'

const t = strings.approvals

interface DecisionFormProps {
  /** What is decided, for the labels: many cards have the same buttons. */
  name: string
  /** The residents are told about vote results. */
  isVote: boolean
  saving: boolean
  onDecide: (input: DecisionInput) => Promise<void>
}

export function DecisionForm({ name, isVote, saving, onDecide }: DecisionFormProps) {
  const [step, setStep] = useState<'choose' | 'approve' | 'reject'>('choose')
  const [reason, setReason] = useState('')
  const [reasonMissing, setReasonMissing] = useState(false)
  const id = useId()

  const cancel = (
    <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setStep('choose')}>
      {strings.common.cancel}
    </button>
  )

  if (step === 'choose') {
    return (
      <div className="row">
        <button
          type="button"
          className="btn btn-primary"
          aria-label={t.approveNamed(name)}
          onClick={() => setStep('approve')}
        >
          {t.approve}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          aria-label={t.rejectNamed(name)}
          onClick={() => setStep('reject')}
        >
          {t.reject}
        </button>
      </div>
    )
  }

  if (step === 'approve') {
    const question = isVote ? t.confirmApproveVote : t.confirmApprove
    return (
      <div className="row" role="group" aria-label={question}>
        <span className="text-sm">{question}</span>
        <button
          type="button"
          className="btn btn-primary"
          autoFocus
          disabled={saving}
          onClick={() => void onDecide({ decision: 'APPROVED', reason: null })}
        >
          {t.approve}
        </button>
        {cancel}
      </div>
    )
  }

  return (
    <form
      className="stack"
      noValidate
      aria-label={t.rejectNamed(name)}
      onSubmit={(e) => {
        e.preventDefault()
        const text = reason.trim()
        setReasonMissing(!text)
        if (text) void onDecide({ decision: 'REJECTED', reason: text })
      }}
    >
      <div className="field">
        <label className="label" htmlFor={`${id}-reason`}>
          {t.reason}
        </label>
        <textarea
          id={`${id}-reason`}
          className="input"
          rows={2}
          maxLength={500}
          autoFocus
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          aria-invalid={reasonMissing ? true : undefined}
          aria-describedby={`${id}-message`}
        />
        <span id={`${id}-message`} className={reasonMissing ? 'error' : 'hint'}>
          {reasonMissing ? t.reasonRequired : isVote ? t.reasonHintVote : t.reasonHint}
        </span>
      </div>
      <div className="row">
        <button type="submit" className="btn btn-danger" disabled={saving}>
          {t.reject}
        </button>
        {cancel}
      </div>
    </form>
  )
}

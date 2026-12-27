// View: the "Close the vote" button, which asks first, because closing cannot be undone.
import { formatDateTime, strings } from '@qvorum/shared'
import { useState } from 'react'

const t = strings.voteManagement

interface CloseVoteProps {
  /** Set while residents can still vote, to warn about closing early. */
  deadline: string | null
  loading: boolean
  onConfirm: () => Promise<void>
}

export function CloseVote({ deadline, loading, onConfirm }: CloseVoteProps) {
  const [asking, setAsking] = useState(false)
  const question = deadline ? t.confirmCloseEarly(formatDateTime(deadline)) : t.confirmClose

  if (!asking) {
    return (
      <div className="stack">
        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={() => setAsking(true)}>
            {t.close}
          </button>
        </div>
        <span className="hint">{t.closeHint}</span>
      </div>
    )
  }
  return (
    <div className="card stack" role="group" aria-label={question}>
      <p>{question}</p>
      <div className="row">
        <button
          type="button"
          className="btn btn-danger"
          disabled={loading}
          onClick={async () => {
            await onConfirm()
            setAsking(false)
          }}
        >
          {t.close}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          autoFocus
          disabled={loading}
          onClick={() => setAsking(false)}
        >
          {strings.common.cancel}
        </button>
      </div>
    </div>
  )
}

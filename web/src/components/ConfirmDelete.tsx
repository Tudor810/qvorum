// A Delete button that asks before it deletes: the first click shows the question, with Cancel focused.
import { strings } from '@qvorum/shared'
import { useState } from 'react'

interface ConfirmDeleteProps {
  /** Says what is deleted, e.g. "Delete apartment 3" (many rows have the same button). */
  label: string
  question: string
  loading: boolean
  /** The question closes when it is done, whatever the result. */
  onConfirm: () => Promise<unknown>
}

export function ConfirmDelete({ label, question, loading, onConfirm }: ConfirmDeleteProps) {
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <button type="button" className="btn btn-ghost btn-sm" aria-label={label} onClick={() => setAsking(true)}>
        {strings.common.delete}
      </button>
    )
  }
  return (
    <div className="row confirm" role="group" aria-label={question}>
      <span className="text-sm">{question}</span>
      <button
        type="button"
        className="btn btn-danger btn-sm"
        disabled={loading}
        onClick={async () => {
          await onConfirm()
          setAsking(false)
        }}
      >
        {strings.common.delete}
      </button>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        autoFocus
        disabled={loading}
        onClick={() => setAsking(false)}
      >
        {strings.common.cancel}
      </button>
    </div>
  )
}

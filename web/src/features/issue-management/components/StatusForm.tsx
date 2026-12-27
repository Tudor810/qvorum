// View: move the issue to its next status, with a comment for the resident.
import { strings, type IssueStatus } from '@qvorum/shared'
import { useId, useState } from 'react'

const t = strings.issueManagement

interface StatusFormProps {
  next: IssueStatus
  saving: boolean
  onSubmit: (comment: string) => void
}

export function StatusForm({ next, saving, onSubmit }: StatusFormProps) {
  const [comment, setComment] = useState('')
  const id = useId()

  return (
    <form
      className="card stack"
      aria-labelledby={`${id}-title`}
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(comment)
      }}
    >
      <h3 id={`${id}-title`}>{t.statusTitle}</h3>
      <div className="field">
        <label className="label" htmlFor={`${id}-comment`}>
          {t.comment}
        </label>
        <textarea
          id={`${id}-comment`}
          className="input"
          rows={2}
          maxLength={500}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </div>
      <div className="row">
        <button type="submit" className="btn btn-secondary" disabled={saving}>
          {next === 'RESOLVED' ? t.resolve : t.start}
        </button>
      </div>
    </form>
  )
}

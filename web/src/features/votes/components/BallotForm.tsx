// View: the options of an open vote and the button that sends the apartment's ballot.
import { strings, type Vote } from '@qvorum/shared'
import { useId } from 'react'

const t = strings.votes

interface BallotFormProps {
  vote: Vote
  optionId: number | null
  optionError: string | null
  sending: boolean
  onChoose: (optionId: number) => void
  onSubmit: () => void
}

export function BallotForm({ vote, optionId, optionError, sending, onChoose, onSubmit }: BallotFormProps) {
  const id = useId()

  return (
    <form
      className="card stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      <fieldset className="choices" aria-describedby={`${id}-hint${optionError ? ` ${id}-error` : ''}`}>
        <legend className="label">{t.choose}</legend>
        {vote.options.map((option) => (
          <label key={option.id} className="choice">
            <input
              type="radio"
              name={`${id}-option`}
              checked={optionId === option.id}
              onChange={() => onChoose(option.id)}
            />
            {option.text}
          </label>
        ))}
      </fieldset>
      {optionError && (
        <span id={`${id}-error`} className="error" role="alert">
          {optionError}
        </span>
      )}
      <span id={`${id}-hint`} className="hint">
        {t.finalHint} {t.resultsAfterVoting}
      </span>
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={sending}>
          {t.submit}
        </button>
      </div>
    </form>
  )
}

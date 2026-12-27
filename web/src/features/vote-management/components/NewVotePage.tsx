// View: UC15 – the form that opens a new vote.
import { strings } from '@qvorum/shared'
import { useId } from 'react'
import { Link, useNavigate } from 'react-router'
import { FormField } from '../../../components/FormField'
import { useFocusFirstError } from '../../../hooks/useFocusFirstError'
import { useAssociations } from '../../associations'
import { useVoteForm } from '../hooks/useVoteForm'
import { MIN_OPTIONS } from '../utils/vote'

const t = strings.voteManagement

export function NewVotePage() {
  const { selected } = useAssociations()

  return (
    <section className="stack">
      <p>
        <Link to="/admin/votes">← {t.backToList}</Link>
      </p>
      <h2>{t.add}</h2>
      {selected ? (
        <VoteForm />
      ) : (
        <p className="alert alert-danger" role="alert">
          {t.noAssociation}
        </p>
      )}
    </section>
  )
}

function VoteForm() {
  const navigate = useNavigate()
  const { values, errors, error, loading, refusals, change, changeOption, addOption, removeOption, submit } =
    useVoteForm()
  const form = useFocusFirstError(refusals)
  const id = useId()

  return (
    <form
      ref={form}
      className="card stack"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault()
        const vote = await submit()
        if (vote) navigate(`/admin/votes/${vote.id}`, { state: { message: t.created } })
      }}
    >
      <FormField
        label={t.name}
        maxLength={150}
        value={values.title}
        onChange={(v) => change('title', v)}
        error={errors.title}
      />
      <div className="field">
        <label className="label" htmlFor={`${id}-description`}>
          {t.description}
        </label>
        <textarea
          id={`${id}-description`}
          className="input"
          rows={5}
          value={values.description}
          onChange={(e) => change('description', e.target.value)}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? `${id}-description-error` : undefined}
        />
        {errors.description && (
          <span id={`${id}-description-error`} className="error">
            {errors.description}
          </span>
        )}
      </div>

      <fieldset className="choices">
        <legend className="label">{t.options}</legend>
        {values.options.map((option, i) => (
          // The position is the identity here: options have no id until the vote is saved.
          <div key={i} className="stack">
            <FormField
              label={t.option(i + 1)}
              maxLength={150}
              value={option}
              onChange={(v) => changeOption(i, v)}
              error={errors.options?.[i] || undefined}
            />
            {values.options.length > MIN_OPTIONS && (
              <div className="row">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-label={t.removeOption(i + 1)}
                  onClick={() => removeOption(i)}
                >
                  {t.remove}
                </button>
              </div>
            )}
          </div>
        ))}
        <div className="row">
          <button type="button" className="btn btn-secondary btn-sm" onClick={addOption}>
            {t.addOption}
          </button>
        </div>
      </fieldset>

      <div className="form-grid">
        <FormField
          label={t.deadline}
          type="datetime-local"
          value={values.deadline}
          onChange={(v) => change('deadline', v)}
          error={errors.deadline}
        />
        <FormField
          label={t.threshold}
          inputMode="numeric"
          maxLength={3}
          value={values.validationThreshold}
          onChange={(v) => change('validationThreshold', v)}
          error={errors.validationThreshold}
          hint={t.thresholdHint}
        />
      </div>

      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      <span className="hint">{t.noChanges}</span>
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {t.create}
        </button>
      </div>
    </form>
  )
}

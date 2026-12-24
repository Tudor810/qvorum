// View: the fields of an association, its staircases and its settings (without the form around them).
import { strings } from '@qvorum/shared'
import { useId } from 'react'
import { FormField } from '../../../components/FormField'
import type { AssociationFieldsModel } from '../hooks/useAssociationFields'
import type { AssociationTexts } from '../types'

const t = strings.associations

export function AssociationFields({ model }: { model: AssociationFieldsModel }) {
  const { values, errors, change, renameStaircase, addStaircase, removeStaircase } = model
  const staircasesErrorId = useId()

  const field = (name: keyof AssociationTexts) => ({
    value: values[name],
    onChange: (value: string) => change(name, value),
    error: errors[name],
  })

  return (
    <>
      <fieldset className="fieldset stack">
        <legend>
          <h3>{t.details}</h3>
        </legend>
        <FormField label={t.name} maxLength={150} {...field('name')} />
        <FormField label={t.address} maxLength={255} {...field('address')} />
        <div className="form-grid">
          <FormField label={t.fiscalCode} hint={t.fiscalCodeHint} {...field('fiscalCode')} />
          <FormField label={t.iban} hint={t.ibanHint} {...field('iban')} />
        </div>
      </fieldset>

      <fieldset className="fieldset stack" aria-describedby={errors.staircases ? staircasesErrorId : undefined}>
        <legend>
          <h3>{t.staircases}</h3>
        </legend>
        {values.staircases.map((staircase, i) => (
          <div key={staircase.key} className="row">
            <input
              className="input input-short"
              aria-label={t.staircase(i + 1)}
              aria-invalid={errors.staircases ? true : undefined}
              maxLength={20}
              value={staircase.name}
              onChange={(e) => renameStaircase(staircase.key, e.target.value)}
            />
            {values.staircases.length > 1 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={t.removeStaircase(i + 1)}
                onClick={() => removeStaircase(staircase.key)}
              >
                {t.remove}
              </button>
            )}
          </div>
        ))}
        {errors.staircases && (
          <span id={staircasesErrorId} className="error">
            {errors.staircases}
          </span>
        )}
        <div className="row">
          <button type="button" className="btn btn-secondary btn-sm" onClick={addStaircase}>
            {t.addStaircase}
          </button>
        </div>
      </fieldset>

      <fieldset className="fieldset stack">
        <legend>
          <h3>{t.settings}</h3>
        </legend>
        <div className="form-grid">
          <FormField label={t.dueDay} hint={t.dueDayHint} inputMode="numeric" {...field('dueDay')} />
          <FormField label={t.readingStartDay} inputMode="numeric" {...field('readingStartDay')} />
          <FormField label={t.readingEndDay} inputMode="numeric" {...field('readingEndDay')} />
          <FormField label={t.penaltyRate} hint={t.penaltyRateHint} inputMode="decimal" {...field('penaltyRate')} />
          <FormField label={t.graceDays} hint={t.graceDaysHint} inputMode="numeric" {...field('graceDays')} />
          <FormField
            label={t.approvalThreshold}
            hint={t.approvalThresholdHint}
            inputMode="decimal"
            {...field('approvalThreshold')}
          />
        </div>
      </fieldset>
    </>
  )
}

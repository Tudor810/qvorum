// View: the meters of the apartment form: type and serial number, add and remove.
import { METER_TYPES, strings, type MeterType } from '@qvorum/shared'
import { useId } from 'react'
import type { useApartmentForm } from '../hooks/useApartmentForm'

const t = strings.apartments

export function MeterFields({ model }: { model: ReturnType<typeof useApartmentForm> }) {
  const { values, errors, metersRemoved, addMeter, changeMeter, removeMeter } = model
  const id = useId()

  return (
    <fieldset className="fieldset stack">
      <legend>
        <h3>{t.meters}</h3>
      </legend>
      {values.meters.length === 0 && <p className="text-muted">{t.noMetersYet}</p>}
      {values.meters.map((meter, i) => {
        const error = errors.meters?.[meter.key]
        const errorId = `${id}-${meter.key}-error`
        return (
          <div key={meter.key} className="field">
            <div className="row">
              <select
                className="input input-short"
                aria-label={t.meterType(i + 1)}
                value={meter.type}
                onChange={(e) => changeMeter(meter.key, { type: e.target.value as MeterType })}
              >
                {METER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {strings.meters.types[type]}
                  </option>
                ))}
              </select>
              <input
                className="input input-short"
                aria-label={t.meterSerial(i + 1)}
                placeholder={t.serialPlaceholder}
                maxLength={50}
                value={meter.serialNumber}
                onChange={(e) => changeMeter(meter.key, { serialNumber: e.target.value })}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label={t.removeMeter(i + 1)}
                onClick={() => removeMeter(meter.key)}
              >
                {t.remove}
              </button>
            </div>
            {error && (
              <span id={errorId} className="error">
                {error}
              </span>
            )}
          </div>
        )
      })}
      {metersRemoved && (
        <p className="alert alert-warning" role="status">
          {t.metersRemoved}
        </p>
      )}
      <div className="row">
        <button type="button" className="btn btn-secondary btn-sm" onClick={addMeter}>
          {t.addMeter}
        </button>
      </div>
    </fieldset>
  )
}

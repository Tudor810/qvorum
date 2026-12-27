// View: the day the arrears are calculated at. Only complete days are applied, not what is still being typed.
import { strings } from '@qvorum/shared'
import { useState } from 'react'
import { FormField } from '../../../components/FormField'
import { isDay } from '../utils/date'

export function DayField({ day, onChange }: { day: string; onChange: (day: string) => void }) {
  /** What is typed while it is not a whole day; null when the field shows `day`. */
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <div className="row">
      <FormField
        label={strings.arrears.date}
        type="date"
        value={draft ?? day}
        onChange={(value) => {
          setDraft(isDay(value) ? null : value)
          if (isDay(value)) onChange(value)
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  )
}

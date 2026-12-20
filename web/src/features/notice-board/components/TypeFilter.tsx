// The "Show: All · Announcements · Planned work · Building changes" buttons above the list.
import { ANNOUNCEMENT_TYPES, strings, type AnnouncementType } from '@qvorum/shared'

const t = strings.noticeBoard

interface TypeFilterProps {
  value: AnnouncementType | undefined
  onChange: (type: AnnouncementType | undefined) => void
}

export function TypeFilter({ value, onChange }: TypeFilterProps) {
  const options = [{ type: undefined, label: t.all }, ...ANNOUNCEMENT_TYPES.map((type) => ({ type, label: t.types[type] }))]

  return (
    <div className="row" role="group" aria-label={t.filterLabel}>
      {options.map(({ type, label }) => (
        <button
          key={label}
          type="button"
          className={`btn btn-sm ${value === type ? 'btn-primary' : 'btn-secondary'}`}
          aria-pressed={value === type}
          onClick={() => onChange(type)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

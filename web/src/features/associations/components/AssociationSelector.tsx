// View: chooses the association the administrator works on (in the header of every administrator page).
import { strings } from '@qvorum/shared'
import { useAssociations } from '../hooks/useAssociations'

export function AssociationSelector() {
  const { associations, selected, select } = useAssociations()
  if (!selected) return null

  return (
    <div className="app-header-select">
      <select
        className="input"
        aria-label={strings.associations.selector}
        value={selected.id}
        onChange={(e) => select(Number(e.target.value))}
      >
        {associations.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </div>
  )
}

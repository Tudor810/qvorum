// View: the current administrator page, once the associations are loaded. Changing the association opens the
// page again (the key), so it loads the data of the new one.
import { strings } from '@qvorum/shared'
import { Outlet } from 'react-router'
import { useAssociations } from '../hooks/useAssociations'

export function AssociationOutlet() {
  const { selected, loading, error, reload } = useAssociations()

  if (loading) {
    return (
      <p className="text-muted" role="status">
        {strings.common.loading}
      </p>
    )
  }
  if (error) {
    return (
      <>
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={reload}>
            {strings.associations.retry}
          </button>
        </div>
      </>
    )
  }
  return <Outlet key={selected?.id} />
}

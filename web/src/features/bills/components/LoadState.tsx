// View: the "Loading…" and error lines shared by the pages of this feature.
import { strings } from '@qvorum/shared'

export function LoadState({ loading, error }: { loading: boolean; error: string | null }) {
  if (loading) {
    return (
      <p className="text-muted" role="status">
        {strings.common.loading}
      </p>
    )
  }
  if (error) {
    return (
      <p className="alert alert-danger" role="alert">
        {error}
      </p>
    )
  }
  return null
}

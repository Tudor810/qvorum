// View: UC2 – Manage own profile. Loads the profile, then shows the two independent forms.
import { strings } from '@qvorum/shared'
import { useProfile } from '../hooks/useProfile'
import { CredentialsForm } from './CredentialsForm'
import { DetailsForm } from './DetailsForm'

export function ProfilePage() {
  const { profile, loading, error, profileChanged } = useProfile()

  return (
    <section className="stack">
      <h2>{strings.profile.title}</h2>
      {loading && (
        <p className="text-muted" role="status">
          {strings.common.loading}
        </p>
      )}
      {error && (
        <p className="alert alert-danger" role="alert">
          {error}
        </p>
      )}
      {profile && (
        <>
          <DetailsForm profile={profile} onSaved={profileChanged} />
          <CredentialsForm profile={profile} onSaved={profileChanged} />
        </>
      )}
    </section>
  )
}

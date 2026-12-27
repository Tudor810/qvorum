// View: UC2 – Manage own profile. Loads the profile, then shows the two independent forms.
import { LoadStatus } from '@/components/LoadStatus';
import { Screen } from '@/components/Screen';
import { useProfile } from '../hooks/useProfile';
import { CredentialsForm } from './CredentialsForm';
import { DetailsForm } from './DetailsForm';

export function ProfileScreen() {
  const { profile, loading, error, retry, profileChanged } = useProfile();

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <LoadStatus loading={loading} error={error} onRetry={retry} />
      {profile ? (
        <>
          <DetailsForm profile={profile} onSaved={profileChanged} />
          <CredentialsForm profile={profile} onSaved={profileChanged} />
        </>
      ) : null}
    </Screen>
  );
}

// ViewModel of the profile page: loads the profile (GET /me) and keeps it up to date after a save.
import { errorMessage, type User } from '@qvorum/shared';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/features/auth';
import { profileRequest } from '../api/profileApi';

export function useProfile() {
  const { userUpdated } = useAuth();
  const [profile, setProfile] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) return;
    let cancelled = false;
    profileRequest()
      .then((me) => {
        if (!cancelled) setProfile(me);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loading]);

  const retry = useCallback(() => {
    setError(null);
    setLoading(true);
  }, []);

  /** After a save: show the new data here and everywhere else (e.g. the name on the More page). */
  const profileChanged = useCallback(
    (updated: User) => {
      setProfile(updated);
      userUpdated(updated);
    },
    [userUpdated],
  );

  return { profile, loading, error, retry, profileChanged };
}

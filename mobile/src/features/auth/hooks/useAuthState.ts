// ViewModel of the session: owns "who is logged in" and the actions that change it.
// Used once, by <AuthProvider>; every other component reads the result with useAuth().
import { ApiError, type User } from '@qvorum/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { session, tokenStore } from '@/lib/api';
import { currentUserRequest, loginRequest, logoutRequest } from '../api/authApi';
import type { AuthContextValue, AuthStatus } from '../context/authContext';
import type { LoginCredentials } from '../types';

export function useAuthState(): AuthContextValue {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>(() => (tokenStore.get() ? 'loading' : 'anonymous'));

  const sessionEnded = useCallback(() => {
    tokenStore.set(null);
    setUser(null);
    setStatus('anonymous');
  }, []);

  // When the app opens (and on retry), restore the session from the saved token (GET /auth/me).
  useEffect(() => {
    if (status !== 'loading') return;
    let cancelled = false;
    currentUserRequest()
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus('authenticated');
      })
      .catch((err) => {
        if (cancelled) return;
        // Only an invalid or expired token means "logged out". A phone is often without a connection:
        // then the token stays and the user can try again.
        if (err instanceof ApiError && err.status === 401) sessionEnded();
        else setStatus('unreachable');
      });
    return () => {
      cancelled = true;
    };
  }, [status, sessionEnded]);

  const login = useCallback(async (credentials: LoginCredentials) => {
    const response = await loginRequest(credentials);
    tokenStore.set(response.token);
    setUser(response.user);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(() => {
    // The request reads the token as soon as it is called, so the token can be forgotten right after,
    // without waiting for an answer that may never come (no connection).
    logoutRequest().catch(() => {});
    sessionEnded();
  }, [sessionEnded]);

  const retry = useCallback(() => setStatus('loading'), []);

  const passwordChanged = useCallback(() => {
    setUser((current) => (current ? { ...current, mustChangePassword: false } : current));
  }, []);

  const userUpdated = useCallback((updated: User) => setUser(updated), []);

  // A 401 does not always mean "session ended": a wrong current password (UC2) gives one too. So on any
  // 401 of a logged-in user, ask the server before logging out.
  const checking = useRef(false);
  useEffect(() => {
    if (status !== 'authenticated') return;
    session.onUnauthorized = async () => {
      // This request can itself answer 401 and lead back here: one check at a time.
      if (checking.current || !tokenStore.get()) return;
      checking.current = true;
      const token = tokenStore.get();
      try {
        await currentUserRequest();
      } catch (err) {
        // A new login may have started meanwhile: the answer is about the old session only.
        if (err instanceof ApiError && err.status === 401 && tokenStore.get() === token) sessionEnded();
      } finally {
        checking.current = false;
      }
    };
    return () => {
      session.onUnauthorized = () => {};
    };
  }, [status, sessionEnded]);

  return useMemo(
    () => ({ status, user, login, logout, retry, passwordChanged, userUpdated }),
    [status, user, login, logout, retry, passwordChanged, userUpdated],
  );
}

// The shape of the auth state shared by the whole app. The value is provided by <AuthProvider>.
import type { User } from '@qvorum/shared';
import { createContext } from 'react';
import type { LoginCredentials } from '../types';

export type AuthStatus =
  | 'loading' //       checking a saved token with the server (app just opened)
  | 'unreachable' //   there is a saved token, but the server cannot be reached to check it
  | 'authenticated' // a user is logged in
  | 'anonymous'; //    nobody is logged in

export interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  /** Logs in and keeps the token and the user; the root layout then shows the right pages. */
  login: (credentials: LoginCredentials) => Promise<void>;
  /** Forgets the token and the user, and ends the session on the server (best effort). */
  logout: () => void;
  /** Tries again to check the saved token, when the server was unreachable. */
  retry: () => void;
  /** Call after the temporary password was changed, so the user gets to the resident's pages. */
  passwordChanged: () => void;
  /** Call after the user's own data changed (UC2 profile), so every page shows the new values. */
  userUpdated: (user: User) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

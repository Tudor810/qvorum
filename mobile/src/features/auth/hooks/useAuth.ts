// Reads the auth state anywhere under <AuthProvider>: const { user, logout } = useAuth();
import { useContext } from 'react';
import { AuthContext, type AuthContextValue } from '../context/authContext';

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  return value;
}

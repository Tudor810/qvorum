// Makes the session available to the whole app. The logic lives in useAuthState(); this component
// puts its result into the context and covers the app until a saved session is checked.
import { strings } from '@qvorum/shared';
import type { ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';
import { Screen } from '@/components/Screen';
import { AppText, Button } from '@/components/ui';
import { useTheme } from '@/lib/theme';
import { AuthContext } from '../context/authContext';
import { useAuthState } from '../hooks/useAuthState';

export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useAuthState();
  const theme = useTheme();

  let content = children;
  if (auth.status === 'loading') {
    content = (
      <Screen centered>
        <ActivityIndicator size="large" color={theme.colors.primary} accessibilityLabel={strings.common.loading} />
      </Screen>
    );
  } else if (auth.status === 'unreachable') {
    content = (
      <Screen centered>
        <AppText accessibilityRole="alert">{strings.auth.networkError}</AppText>
        <Button title={strings.mobile.tryAgain} onPress={auth.retry} />
        <Button title={strings.auth.logOut} variant="ghost" onPress={auth.logout} />
      </Screen>
    );
  }

  return <AuthContext.Provider value={auth}>{content}</AuthContext.Provider>;
}

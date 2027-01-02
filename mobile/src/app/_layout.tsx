import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { areaFor, AuthProvider, useAuth } from '@/features/auth';
import { useNavigationTheme } from '@/lib/navigation';

export default function RootLayout() {
  const theme = useNavigationTheme();
  const { background } = theme.colors;

  // The window behind the whole app, which is white by default.
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(background);
  }, [background]);

  return (
    <ThemeProvider value={theme}>
      <AuthProvider>
        <StatusBar style="auto" />
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}

// Exactly one group of pages is available at a time. When the user logs in, changes the temporary
// password or logs out, the available group changes and the router moves there by itself.
function RootNavigator() {
  const area = areaFor(useAuth().user);
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={area === 'resident'}>
        <Stack.Screen name="(resident)" />
      </Stack.Protected>
      <Stack.Protected guard={area === 'login'}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={area === 'changePassword'}>
        <Stack.Screen name="change-password" />
      </Stack.Protected>
      <Stack.Protected guard={area === 'webOnly'}>
        <Stack.Screen name="web-only" />
      </Stack.Protected>
    </Stack>
  );
}

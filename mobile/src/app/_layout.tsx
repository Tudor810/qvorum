import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { areaFor, AuthProvider, useAuth } from '@/features/auth';

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="auto" />
      <RootNavigator />
    </AuthProvider>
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

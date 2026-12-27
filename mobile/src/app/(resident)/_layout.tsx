import { strings } from '@qvorum/shared';
import { Stack } from 'expo-router';
import { useHeaderOptions } from '@/lib/navigation';

const { residentNav } = strings;

// A page opened directly (e.g. from a link) still has the tabs behind it, so there is a way back.
export const unstable_settings = { anchor: '(tabs)' };

// The tabs, and above them the pages opened from the More tab, which have a back button.
export default function ResidentLayout() {
  return (
    <Stack screenOptions={{ ...useHeaderOptions(), headerBackTitle: strings.common.back }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="notices/[id]" options={{ title: residentNav.noticeBoard }} />
      <Stack.Screen name="meters" options={{ title: residentNav.meters }} />
      <Stack.Screen name="occupants" options={{ title: residentNav.occupants }} />
      <Stack.Screen name="issues" options={{ title: residentNav.issues }} />
      <Stack.Screen name="notifications" options={{ title: residentNav.notifications }} />
      <Stack.Screen name="profile" options={{ title: residentNav.profile }} />
    </Stack>
  );
}

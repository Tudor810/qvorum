import { strings } from '@qvorum/shared';
import { Stack } from 'expo-router';
import { LiveNotification, NotificationsProvider } from '@/features/notifications';
import { useHeaderOptions } from '@/lib/navigation';

const { residentNav } = strings;

// A page opened directly (e.g. from a link) still has the tabs behind it, so there is a way back.
export const unstable_settings = { anchor: '(tabs)' };

// The tabs, and above them the pages opened from the More tab, which have a back button.
// The live notifications are received on all of them.
export default function ResidentLayout() {
  return (
    <NotificationsProvider>
      <Stack screenOptions={{ ...useHeaderOptions(), headerBackTitle: strings.common.back }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="notices/[id]" options={{ title: residentNav.noticeBoard }} />
        <Stack.Screen name="bills/[month]" options={{ title: residentNav.bills }} />
        <Stack.Screen name="bills/[month]/pay" options={{ title: strings.pay.pay }} />
        <Stack.Screen name="bills/payments" options={{ title: strings.payments.title }} />
        <Stack.Screen name="bills/payments/[id]" options={{ title: strings.payments.receipt }} />
        <Stack.Screen name="votes/[id]" options={{ title: residentNav.votes }} />
        <Stack.Screen name="meters" options={{ title: residentNav.meters }} />
        <Stack.Screen name="meters/[id]" options={{ title: residentNav.meters }} />
        <Stack.Screen name="occupants" options={{ title: residentNav.occupants }} />
        <Stack.Screen name="issues" options={{ title: residentNav.issues }} />
        <Stack.Screen name="issues/new" options={{ title: strings.issues.newTitle }} />
        <Stack.Screen name="issues/[id]" options={{ title: residentNav.issues }} />
        <Stack.Screen name="notifications" options={{ title: residentNav.notifications }} />
        <Stack.Screen name="profile" options={{ title: residentNav.profile }} />
      </Stack>
      <LiveNotification />
    </NotificationsProvider>
  );
}

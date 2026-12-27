// Opens the page a notification is about and marks it as read.
import type { AppNotification } from '@qvorum/shared';
import { useRouter } from 'expo-router';
import { targetOf } from '../utils/target';
import { useNotifications } from './useNotifications';

export function useOpenNotification() {
  const router = useRouter();
  const { markRead } = useNotifications();

  return (notification: AppNotification) => {
    const target = targetOf(notification);
    if (!target) return;
    void markRead(notification.id);
    // A tab is already open behind the other pages: go back to it, instead of opening it a second time.
    if (target.isTab) router.dismissTo(target.href);
    else router.push(target.href);
  };
}

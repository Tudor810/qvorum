import type { ReactNode } from 'react';
import { NotificationsContext } from '../context/notificationsContext';
import { useNotificationsState } from '../hooks/useNotificationsState';

/** Loads the user's notifications and keeps the live connection open while its children are on screen. */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  return <NotificationsContext value={useNotificationsState()}>{children}</NotificationsContext>;
}

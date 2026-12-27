// The notifications shared by the badges, the live banner and the page. Provided by <NotificationsProvider>.
import type { AppNotification } from '@qvorum/shared';
import { createContext } from 'react';

export interface NotificationsContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  /** Loads the list again; resolves when it is done. */
  reload: () => Promise<void>;
  /** The last one received live, until it is opened or dismissed. */
  live: AppNotification | null;
  dismissLive: () => void;
  markRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
}

export const NotificationsContext = createContext<NotificationsContextValue | null>(null);

// The notifications shared by the menu badge, the live banner and the page. Provided by <NotificationsProvider>.
import type { AppNotification } from '@qvorum/shared'
import { createContext } from 'react'

export interface NotificationsContextValue {
  notifications: AppNotification[]
  unreadCount: number
  loading: boolean
  error: string | null
  /** The last one received live, until it is opened or dismissed. */
  live: AppNotification | null
  dismissLive: () => void
  /** The page of the item it is about, or null when there is none. */
  pathOf: (notification: AppNotification) => string | null
  markRead: (id: number) => Promise<void>
  markAllRead: () => Promise<void>
}

export const NotificationsContext = createContext<NotificationsContextValue | null>(null)

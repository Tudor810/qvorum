// UC4 – View notifications (docs/api-contract.md, and §1.7 for the live ones).
import type { AppNotification, Id } from '../types'
import type { ApiClient } from './client'

/** Where the server publishes the user's live notifications (STOMP over WebSocket). */
export const NOTIFICATIONS_QUEUE = '/user/queue/notifications'

/** WebSocket close code: the system administrator disconnected this client (UC24). */
export const DISCONNECTED_BY_ADMIN = 4001

/** WebSocket close code: the session ended (logout, or the password or email was changed from another session). */
export const SESSION_ENDED = 1008

/** "http://host:8080" + token → "ws://host:8080/ws?token=..." (https becomes wss) */
export function liveUpdatesUrl(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, '').replace(/^http/, 'ws')}/ws?token=${encodeURIComponent(token)}`
}

/** The user's notifications, newest first. */
export function getNotifications(api: ApiClient) {
  return api.get<AppNotification[]>('/notifications')
}

/** 404 not found. */
export function markNotificationRead(api: ApiClient, id: Id) {
  return api.put<void>(`/notifications/${id}/read`)
}

export function markAllNotificationsRead(api: ApiClient) {
  return api.put<void>('/notifications/read-all')
}

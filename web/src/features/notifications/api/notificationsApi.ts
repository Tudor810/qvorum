// Model: binds the shared notification endpoints to this app's API client.
import { getNotifications, markAllNotificationsRead, markNotificationRead, type Id } from '@qvorum/shared'
import { api } from '../../../lib/api'

export function notificationsRequest() {
  return getNotifications(api)
}

export function markReadRequest(id: Id) {
  return markNotificationRead(api, id)
}

export function markAllReadRequest() {
  return markAllNotificationsRead(api)
}

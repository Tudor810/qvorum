// ViewModel of the notifications: the saved list, the live connection, and marking as read.
// Used once, by <NotificationsProvider>; every other component reads the result with useNotifications().
import { errorMessage, type AppNotification } from '@qvorum/shared'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth'
import { connectLive } from '../api/liveNotifications'
import { markAllReadRequest, markReadRequest, notificationsRequest } from '../api/notificationsApi'
import type { NotificationsContextValue } from '../context/notificationsContext'
import { mergeNotifications, targetPath } from '../utils/notifications'

export function useNotificationsState(): NotificationsContextValue {
  const { user, checkSession } = useAuth()
  const [notifications, setNotifications] = useState<AppNotification[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [live, setLive] = useState<AppNotification | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      notificationsRequest()
        .then((latest) => {
          if (cancelled) return
          setNotifications((current) => mergeNotifications(current ?? [], latest))
          setError(null)
        })
        .catch((err) => {
          if (!cancelled) setError(errorMessage(err))
        })

    void load()
    const disconnect = connectLive({
      onConnected: () => void load(),
      onNotification: (notification) => {
        if (cancelled) return
        setNotifications((current) => mergeNotifications(current ?? [], [notification]))
        setLive(notification)
      },
      onSessionEnded: () => void checkSession(),
    })
    return () => {
      cancelled = true
      disconnect()
    }
  }, [checkSession])

  const setRead = (id: number, read: boolean) =>
    setNotifications((current) => current?.map((n) => (n.id === id ? { ...n, read } : n)) ?? null)

  async function markRead(id: number) {
    setLive((current) => (current?.id === id ? null : current))
    if (notifications?.find((n) => n.id === id)?.read) return
    // Shown as read at once, since the user is already moving to the item; undone if the server refuses.
    setRead(id, true)
    await markReadRequest(id).catch(() => setRead(id, false))
  }

  async function markAllRead() {
    setError(null)
    try {
      await markAllReadRequest()
      setNotifications((current) => current?.map((n) => ({ ...n, read: true })) ?? null)
      setLive(null)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const list = notifications ?? []
  return {
    notifications: list,
    unreadCount: list.filter((n) => !n.read).length,
    loading: !notifications && !error,
    error,
    live,
    dismissLive: () => setLive(null),
    pathOf: (notification) => targetPath(notification, user?.roles ?? []),
    markRead,
    markAllRead,
  }
}

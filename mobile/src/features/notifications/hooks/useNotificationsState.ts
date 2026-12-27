// ViewModel of the notifications: the saved list, the live connection, and marking as read.
// Used once, by <NotificationsProvider>; every other component reads the result with useNotifications().
import { errorMessage, mergeNotifications, type AppNotification } from '@qvorum/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { session } from '@/lib/api';
import { connectLive } from '../api/liveNotifications';
import { markAllReadRequest, markReadRequest, notificationsRequest } from '../api/notificationsApi';
import type { NotificationsContextValue } from '../context/notificationsContext';

export function useNotificationsState(): NotificationsContextValue {
  const [notifications, setNotifications] = useState<AppNotification[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<AppNotification | null>(null);
  const mounted = useRef(true);

  const reload = useCallback(async () => {
    try {
      const latest = await notificationsRequest();
      if (!mounted.current) return;
      setNotifications((current) => mergeNotifications(current ?? [], latest));
      setError(null);
    } catch (err) {
      if (mounted.current) setError(errorMessage(err));
    }
  }, []);

  // The phone closes the connections of an app in the background. So we connect only while the app is on
  // screen, and right away when it comes back; the list then brings what was missed.
  useEffect(() => {
    mounted.current = true;
    let disconnect: (() => void) | null = null;
    const start = () => {
      if (disconnect) return;
      void reload();
      disconnect = connectLive({
        onConnected: () => void reload(),
        onNotification: (notification) => {
          if (!mounted.current) return;
          setNotifications((current) => mergeNotifications(current ?? [], [notification]));
          setLive(notification);
        },
        onSessionEnded: () => session.onUnauthorized(), // asks the server, then goes to the login page
      });
    };
    const stop = () => {
      disconnect?.();
      disconnect = null;
    };

    if (AppState.currentState !== 'background') start();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') start();
      else if (state === 'background') stop();
    });
    return () => {
      mounted.current = false;
      subscription.remove();
      stop();
    };
  }, [reload]);

  const setRead = (id: number, read: boolean) =>
    setNotifications((current) => current?.map((n) => (n.id === id ? { ...n, read } : n)) ?? null);

  async function markRead(id: number) {
    setLive((current) => (current?.id === id ? null : current));
    if (notifications?.find((n) => n.id === id)?.read) return;
    // Shown as read at once, since the user is already moving to the item; undone if the server refuses.
    setRead(id, true);
    await markReadRequest(id).catch(() => setRead(id, false));
  }

  async function markAllRead() {
    setError(null);
    try {
      await markAllReadRequest();
      setNotifications((current) => current?.map((n) => ({ ...n, read: true })) ?? null);
      setLive(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const list = notifications ?? [];
  return {
    notifications: list,
    unreadCount: list.filter((n) => !n.read).length,
    loading: !notifications && !error,
    error,
    reload,
    live,
    dismissLive: () => setLive(null),
    markRead,
    markAllRead,
  };
}

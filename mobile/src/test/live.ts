// The live connection for the tests, used instead of api/liveNotifications.ts:
//   act(() => live.handlers?.onNotification(notification))      the server sends one
import type { LiveHandlers } from '@/features/notifications/api/liveNotifications';

/** handlers: null while the app is not connected. connections: how many times it connected. */
export const live: { handlers: LiveHandlers | null; connections: number } = { handlers: null, connections: 0 };

export function resetLive() {
  live.handlers = null;
  live.connections = 0;
}

export function connectLive(handlers: LiveHandlers) {
  live.handlers = handlers;
  live.connections++;
  return () => {
    if (live.handlers === handlers) live.handlers = null;
  };
}

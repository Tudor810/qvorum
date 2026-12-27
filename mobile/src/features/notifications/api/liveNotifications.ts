// Model: the live connection (STOMP over WebSocket, contract §1.7).
import { DISCONNECTED_BY_ADMIN, liveUpdatesUrl, NOTIFICATIONS_QUEUE, SESSION_ENDED, type AppNotification } from '@qvorum/shared';
import { Client, ReconnectionTimeMode } from '@stomp/stompjs';
import { tokenStore } from '@/lib/api';

export interface LiveHandlers {
  /** After every successful connection, also after a lost one: the list may have missed something. */
  onConnected: () => void;
  onNotification: (notification: AppNotification) => void;
  /** The session ended, or the system administrator closed it (UC24): there is no point in reconnecting. */
  onSessionEnded: () => void;
}

/** Connects and stays connected, retrying after 5 s, 10 s... up to a minute. Returns how to disconnect. */
export function connectLive({ onConnected, onNotification, onSessionEnded }: LiveHandlers): () => void {
  const client = new Client({
    // React Native cuts text messages at the NULL character that ends every STOMP frame. So we send binary
    // ones, and put back the NULL that is missing from what we receive.
    forceBinaryWSFrames: true,
    appendMissingNULLonIncoming: true,
    reconnectDelay: 5_000,
    maxReconnectDelay: 60_000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    // Before each attempt, so a reconnection uses the current token.
    beforeConnect: () => {
      client.brokerURL = liveUpdatesUrl(process.env.EXPO_PUBLIC_API_URL ?? '', tokenStore.get() ?? '');
    },
    onConnect: () => {
      client.subscribe(NOTIFICATIONS_QUEUE, (message) => onNotification(JSON.parse(message.body) as AppNotification));
      onConnected();
    },
    onWebSocketClose: (event: CloseEvent) => {
      if (event.code !== DISCONNECTED_BY_ADMIN && event.code !== SESSION_ENDED) return;
      void client.deactivate();
      onSessionEnded();
    },
  });
  client.activate();
  return () => void client.deactivate();
}

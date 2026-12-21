// Model: the live connection (STOMP over WebSocket, contract §1.7).
import { DISCONNECTED_BY_ADMIN, liveUpdatesUrl, NOTIFICATIONS_QUEUE, type AppNotification } from '@qvorum/shared'
import { Client, ReconnectionTimeMode } from '@stomp/stompjs'
import { tokenStore } from '../../../lib/api'

interface LiveHandlers {
  /** After every successful connection, also after a lost one: the list may have missed something. */
  onConnected: () => void
  onNotification: (notification: AppNotification) => void
  /** The system administrator closed the session (UC24): there is no point in reconnecting. */
  onDisconnectedByAdmin: () => void
}

/** Connects and stays connected, retrying after 5 s, 10 s... up to a minute. Returns how to disconnect. */
export function connectLive({ onConnected, onNotification, onDisconnectedByAdmin }: LiveHandlers): () => void {
  const client = new Client({
    reconnectDelay: 5_000,
    maxReconnectDelay: 60_000,
    reconnectTimeMode: ReconnectionTimeMode.EXPONENTIAL,
    // Before each attempt, so a reconnection uses the current token.
    beforeConnect: () => {
      client.brokerURL = liveUpdatesUrl(import.meta.env.VITE_API_URL, tokenStore.get() ?? '')
    },
    onConnect: () => {
      client.subscribe(NOTIFICATIONS_QUEUE, (message) => onNotification(JSON.parse(message.body) as AppNotification))
      onConnected()
    },
    onWebSocketClose: (event: CloseEvent) => {
      if (event.code !== DISCONNECTED_BY_ADMIN) return
      void client.deactivate()
      onDisconnectedByAdmin()
    },
  })
  client.activate()
  return () => void client.deactivate()
}

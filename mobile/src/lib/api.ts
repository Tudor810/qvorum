import { createApiClient } from '@qvorum/shared';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'qvorum.token';

// expo-secure-store (the phone's encrypted storage) does not exist in the browser, where the app
// runs only during development.
const storage =
  Platform.OS === 'web'
    ? {
        read: () => localStorage.getItem(TOKEN_KEY),
        write: (value: string) => localStorage.setItem(TOKEN_KEY, value),
      }
    : {
        read: () => SecureStore.getItem(TOKEN_KEY),
        write: (value: string) => SecureStore.setItem(TOKEN_KEY, value),
      };

// undefined = not read from the storage yet.
let token: string | null | undefined;

export const tokenStore = {
  get(): string | null {
    if (token === undefined) {
      try {
        token = storage.read() || null;
      } catch {
        token = null; // the saved value cannot be decrypted any more: log in again
      }
    }
    return token;
  },
  set(value: string | null) {
    token = value;
    try {
      // "No token" is saved as an empty text: SecureStore can delete only asynchronously, and a late
      // delete could remove the token of the next login.
      storage.write(value ?? '');
    } catch {
      // Not saved: the session still works until the app is closed.
    }
  },
};

/** Set by the auth feature: what to do when the server answers 401. */
export const session: { onUnauthorized: () => void } = { onUnauthorized: () => {} };

export const api = createApiClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
  getToken: tokenStore.get,
  onUnauthorized: () => session.onUnauthorized(),
});

// Runs before every test file: an in-memory secure store, and no request without a prepared answer.
import { tokenStore } from '@/lib/api';
import { resetLive } from './live';
import { installFakeServer, respond } from './server';

jest.mock('expo-secure-store', () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
});

// Stripe's package needs the phone. Tests that pay replace openCardSheet().
jest.mock('@stripe/stripe-react-native', () => ({}));

// No real WebSocket in tests: './live' plays the server's part.
jest.mock('@/features/notifications/api/liveNotifications', () => jest.requireActual('./live'));

beforeEach(() => {
  tokenStore.set(null);
  installFakeServer();
  resetLive();
  respond('GET /notifications', 200, []); // every page of a resident asks for them
});

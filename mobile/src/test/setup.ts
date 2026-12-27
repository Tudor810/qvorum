// Runs before every test file: an in-memory secure store, and no request without a prepared answer.
import { tokenStore } from '@/lib/api';
import { installFakeServer } from './server';

jest.mock('expo-secure-store', () => {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
});

beforeEach(() => {
  tokenStore.set(null);
  installFakeServer();
});

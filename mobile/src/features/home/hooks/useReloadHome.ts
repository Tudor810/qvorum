// Loads Home again when a live notification arrives or the app comes back on screen, and when it is pulled down.
import { useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useNotifications } from '@/features/notifications';

/** `reload` must stay the same function: wrap it in useCallback. */
export function useReloadHome(reload: () => Promise<unknown>) {
  const { live } = useNotifications();
  const navigation = useNavigation();
  const [refreshing, setRefreshing] = useState(false);

  // While another page is on top there is nothing to do: coming back to Home loads it anyway.
  const reloadIfShown = useCallback(() => {
    if (navigation.isFocused()) void reload();
  }, [navigation, reload]);

  const liveId = live?.id ?? null;
  const lastLiveId = useRef(liveId);
  useEffect(() => {
    // Only a new notification counts, not one that was dismissed.
    if (liveId === null || liveId === lastLiveId.current) return;
    lastLiveId.current = liveId;
    reloadIfShown();
  }, [liveId, reloadIfShown]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reloadIfShown();
    });
    return () => subscription.remove();
  }, [reloadIfShown]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  return { refreshing, refresh };
}

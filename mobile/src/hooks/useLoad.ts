// Loads the data of a page. Pages stay open behind others (tabs, back button), so the data is loaded
// again every time the page is shown; the old data stays visible meanwhile.
import { errorMessage } from '@qvorum/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

interface Result<T> {
  /** The request it answers, so an answer for other parameters (e.g. another filter) is never shown. */
  load: () => Promise<T>;
  data: T | null;
  error: string | null;
}

/** `load` must stay the same function while its parameters do: wrap it in useCallback. */
export function useLoad<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<Result<T> | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const lastCall = useRef(0); // only the answer of the last call counts

  const run = useCallback(async () => {
    const call = ++lastCall.current;
    try {
      const data = await load();
      if (call === lastCall.current) setResult({ load, data, error: null });
    } catch (err) {
      if (call !== lastCall.current) return;
      const error = errorMessage(err);
      setResult((old) => ({ load, data: old?.load === load ? old.data : null, error }));
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void run();
      return () => {
        lastCall.current++; // the page is hidden: ignore the answer still on its way
      };
    }, [run]),
  );

  /** For the "Try again" button. */
  const retry = useCallback(() => {
    setResult(null);
    void run();
  }, [run]);

  /** For pulling the page down. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await run();
    setRefreshing(false);
  }, [run]);

  /** Changes the data on the screen after the user's own action, without asking the server again. */
  const setData = useCallback((data: T) => {
    lastCall.current++; // an answer still on its way is older than this change
    setResult((old) => (old ? { ...old, data, error: null } : old));
  }, []);

  const current = result?.load === load ? result : null;
  return {
    data: current?.data ?? null,
    loading: !current,
    error: current?.error ?? null,
    refreshing,
    refresh,
    retry,
    setData,
  };
}

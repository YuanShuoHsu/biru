import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

const getServerSnapshot = () => true;

const getLocalStorage = () => localStorage;

export const useDismissed = (
  key: string,
  getStorage: () => Storage = getLocalStorage,
) => {
  const dismissed = useSyncExternalStore(
    subscribe,
    () => getStorage().getItem(key) !== null,
    getServerSnapshot,
  );

  const dismiss = useCallback(() => {
    getStorage().setItem(key, "true");
    listeners.forEach((listener) => listener());
  }, [getStorage, key]);

  return { dismissed, dismiss };
};

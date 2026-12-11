import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** `false` during server rendering and hydration, `true` once the page runs in the browser. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

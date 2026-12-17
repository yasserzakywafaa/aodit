import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False on the server and during hydration, true afterwards.
 *
 * Use it for values the prerendered HTML can't know (stored theme, screen
 * size): render the server value first so hydration matches, then the real
 * one right after.
 */
export const useHydrated = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

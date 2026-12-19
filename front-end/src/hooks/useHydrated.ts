"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True after the client has hydrated; false during SSR. */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

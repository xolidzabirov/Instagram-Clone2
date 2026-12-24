"use client";

import { useSyncExternalStore } from "react";

const subscribeNever = () => () => {};
let clientNow: number | undefined;
const getClientNow = () => (clientNow ??= Date.now());
const getServerNow = () => null;

/** Browser timestamp that stays `null` during SSR/prerender so Cache Components can prerender safely */
export function useClientNow(): number | null {
  return useSyncExternalStore(subscribeNever, getClientNow, getServerNow);
}

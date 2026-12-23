"use client";

import * as React from "react";
import { sessionAt, type SessionStatus } from "@/lib/market/session";

const STEP = 20_000;
const subscribe = (cb: () => void) => {
  const id = window.setInterval(cb, STEP);
  return () => window.clearInterval(id);
};
const snapshot = () => Math.floor(Date.now() / STEP) * STEP;

/** Heure courante, rafraîchie toutes les 20 secondes. `null` au rendu serveur : il ne connaît pas l'heure du visiteur. */
export function useNow(): Date | null {
  const ms = React.useSyncExternalStore(subscribe, snapshot, () => 0);
  return React.useMemo(() => (ms ? new Date(ms) : null), [ms]);
}

export function useSession(): SessionStatus | null {
  const now = useNow();
  return React.useMemo(() => (now ? sessionAt(now) : null), [now]);
}

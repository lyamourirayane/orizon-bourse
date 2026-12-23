"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Scores } from "@/lib/academy/progress";
import { currentCodes } from "@/lib/market/mergers";
import { getSupabase } from "@/lib/supabase/client";

/** Favoris et scores de quiz : sur l'appareil, et recopiés dans `user_state` pour un compte connecté. */
interface PrefsState {
  favourites: string[];
  scores: Scores;
  /** Compte auquel appartiennent ces données ; `null` tant qu'elles sont anonymes. */
  owner: string | null;
}
const EMPTY: PrefsState = { favourites: [], scores: {}, owner: null };

export const usePrefs = create<PrefsState>()(
  persist(() => EMPTY, { name: "orizon-bourse-prefs", storage: createJSONStorage(() => localStorage), skipHydration: true, merge: (saved, initial) => { const s = { ...initial, ...(saved as Partial<PrefsState>) }; return { ...s, favourites: currentCodes(s.favourites) }; } }),
);

async function push(): Promise<void> {
  const { owner, favourites, scores } = usePrefs.getState();
  if (owner) await getSupabase()?.from("user_state").upsert({ user_id: owner, favourites, scores, updated_at: new Date().toISOString() });
}

export function toggleFavourite(code: string): void {
  usePrefs.setState((s) => ({ favourites: s.favourites.includes(code) ? s.favourites.filter((c) => c !== code) : [...s.favourites, code] }));
  void push();
}
/** On garde le meilleur score : refaire un quiz ne fait jamais perdre un module validé. */
export function recordScore(slug: string, score: number): void {
  usePrefs.setState((s) => ({ scores: { ...s.scores, [slug]: Math.max(score, s.scores[slug] ?? 0) } }));
  void push();
}

export function mergeScores(a: Scores, b: Scores): Scores {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(v, out[k] ?? 0);
  return out;
}

/** À la connexion, les données anonymes de l'appareil rejoignent le compte ; à la déconnexion, l'appareil est vidé. */
export async function syncPrefs(userId: string | null): Promise<void> {
  const local = usePrefs.getState();
  if (!userId) {
    if (local.owner) usePrefs.setState(EMPTY);
    return;
  }
  const mine = local.owner === null || local.owner === userId ? local : EMPTY;
  const client = getSupabase();
  if (!client) return;
  const { data, error } = await client.from("user_state").select("favourites, scores").eq("user_id", userId).maybeSingle();
  if (error) return;
  const anonymous = local.owner === null;
  usePrefs.setState({
    owner: userId,
    // Un favori retiré sur un autre appareil ne doit pas revenir : on ne fusionne que les données anonymes.
    favourites: currentCodes(data ? (anonymous ? [...data.favourites, ...mine.favourites] : data.favourites) : mine.favourites),
    scores: mergeScores((data?.scores ?? {}) as Scores, mine.scores),
  });
  await push();
}

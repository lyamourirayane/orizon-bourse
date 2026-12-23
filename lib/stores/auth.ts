"use client";

import { create } from "zustand";
import type { Session } from "@supabase/supabase-js";
import { api } from "@/lib/client/api";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";

export interface Account {
  email: string;
  name: string;
  isAdmin: boolean;
  isPrincipal: boolean;
}
interface AuthState {
  /** `disabled` : le site tourne sans comptes, donc sans portefeuille virtuel. Le reste est ouvert. */
  status: "disabled" | "loading" | "signed-out" | "signed-in";
  userId: string | null;
  account: Account | null;
  /** Arrivée par un lien « mot de passe oublié » : il faut en choisir un nouveau. */
  recovery: boolean;
}

export const useAuth = create<AuthState>()(() => ({ status: isSupabaseConfigured() ? "loading" : "disabled", userId: null, account: null, recovery: false }));

export async function loadAccount(): Promise<void> {
  const id = useAuth.getState().userId;
  try {
    const account = await api<Account>("/api/account");
    if (useAuth.getState().userId === id) useAuth.setState({ account });
  } catch {
    // Le nom et les droits manquent, la session reste valable : l'interface affiche l'essentiel.
  }
}

function apply(session: Session | null) {
  const userId = session?.user.id ?? null;
  const { userId: before, status } = useAuth.getState();
  if (userId === before && status !== "loading") return;
  useAuth.setState({ status: userId ? "signed-in" : "signed-out", userId, account: null });
  if (userId) void loadAccount();
}

let started = false;
export function startAuth(): void {
  const client = getSupabase();
  if (!client || started) return;
  started = true;
  client.auth.onAuthStateChange((event, session) => {
    // Aucun appel Supabase directement dans ce rappel : la bibliothèque y tient un verrou.
    window.setTimeout(() => {
      if (event === "PASSWORD_RECOVERY") useAuth.setState({ recovery: true });
      apply(session);
    }, 0);
  });
  client.auth.getSession().then(
    ({ data }) => apply(data.session),
    () => apply(null),
  );
}

export async function signOut(): Promise<void> {
  await getSupabase()?.auth.signOut({ scope: "local" });
}

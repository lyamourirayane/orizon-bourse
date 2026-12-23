"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { ApiFailure, api } from "@/lib/client/api";
import { MASI, companyOf } from "@/lib/market/companies";
import { sessionAt } from "@/lib/market/session";
import { START_CAPITAL, emptyWallet, placeOrder, settle, withSnapshot, type Context, type OrderInput, type Trade, type WalletState } from "@/lib/trading/engine";
import { isOutdated, useMarket } from "./market";

export interface Wallet {
  id: string;
  leagueId: string | null;
  leagueName: string | null;
  window: { startsAt: string; endsAt: string } | null;
  startCapital: number;
  state: WalletState;
}
export interface OrderOutcome {
  outcome: "filled" | "queued";
  trade: Trade | null;
}

/** Portefeuille sans compte : conservé sur l'appareil, exécuté par le même moteur que le serveur. */
export const useLocalWallet = create<{ state: WalletState }>()(
  persist(() => ({ state: emptyWallet() }), { name: "orizon-bourse-wallet", storage: createJSONStorage(() => localStorage), skipHydration: true }),
);

interface WalletsState {
  mode: "loading" | "local" | "cloud";
  wallets: Wallet[];
  error: string | null;
}
export const useWallets = create<WalletsState>()(() => ({ mode: "loading", wallets: [], error: null }));

const LOCAL_ID = "local";
const localView = (state: WalletState): Wallet => ({ id: LOCAL_ID, leagueId: null, leagueName: null, window: null, startCapital: START_CAPITAL, state });

function setLocal(state: WalletState): void {
  if (state !== useLocalWallet.getState().state) useLocalWallet.setState({ state });
  useWallets.setState({ mode: "local", wallets: [localView(state)], error: null });
}
function localContext(): Context {
  const now = new Date();
  const session = sessionAt(now);
  const market = useMarket.getState();
  return { now, today: session.date, sessionOpen: session.open && !isOutdated(market, now), priceOf: (code) => market.quotes[code]?.price ?? null };
}

export async function loadWallets(): Promise<void> {
  try {
    const { wallets } = await api<{ wallets: Wallet[] }>("/api/wallets");
    useWallets.setState({ mode: "cloud", wallets, error: null });
  } catch (e) {
    useWallets.setState({ error: e instanceof ApiFailure ? e.code : "server" });
  }
}

export function showLocalWallet(): void {
  setLocal(useLocalWallet.getState().state);
}

/** À chaque relevé de cours : exécute les ordres atteints et met à jour le point du jour. */
export function onMarketUpdate(): void {
  const { mode, wallets } = useWallets.getState();
  const { status, stale, quotes } = useMarket.getState();
  if (status !== "ready" || stale) return;
  if (mode === "local") {
    const ctx = localContext();
    setLocal(withSnapshot(settle(useLocalWallet.getState().state, ctx), ctx, quotes[MASI]?.price ?? null));
  } else if (mode === "cloud" && wallets.some((w) => w.state.orders.length > 0)) {
    void loadWallets();
  }
}

const replace = (wallet: Wallet) => useWallets.setState((s) => ({ wallets: s.wallets.map((w) => (w.id === wallet.id ? wallet : w)) }));
const post = async <R>(body: object): Promise<R> => {
  const res = await api<{ wallet: Wallet; result: R }>("/api/wallets", { body });
  replace(res.wallet);
  return res.result;
};

export async function submitOrder(walletId: string, order: OrderInput): Promise<OrderOutcome> {
  if (walletId !== LOCAL_ID) return (await post<OrderOutcome | null>({ action: "order", walletId, order })) ?? { outcome: "queued", trade: null };
  const res = placeOrder(useLocalWallet.getState().state, order, localContext(), (code) => companyOf(code)?.code === code);
  if (!res.ok) throw new ApiFailure(res.error);
  setLocal(res.state);
  return { outcome: res.outcome, trade: res.trade };
}
export async function cancelOrder(walletId: string, orderId: string): Promise<void> {
  if (walletId !== LOCAL_ID) return void (await post({ action: "cancel", walletId, orderId }));
  const { state } = useLocalWallet.getState();
  setLocal({ ...state, orders: state.orders.filter((o) => o.id !== orderId) });
}
export async function dismissRejected(walletId: string): Promise<void> {
  if (walletId !== LOCAL_ID) return void (await post({ action: "dismiss", walletId }));
  setLocal({ ...useLocalWallet.getState().state, rejected: [] });
}
export async function resetWallet(walletId: string): Promise<void> {
  if (walletId !== LOCAL_ID) return void (await post({ action: "reset", walletId }));
  setLocal(emptyWallet());
}

"use client";

import * as React from "react";
import { startAuth, useAuth } from "@/lib/stores/auth";
import { startMarket, useMarket } from "@/lib/stores/market";
import { syncPrefs, usePrefs } from "@/lib/stores/prefs";
import { loadWallets, onMarketUpdate, showLocalWallet, useLocalWallet, useWallets } from "@/lib/stores/wallet";

/** Branche les données de l'application, une seule fois, hors de l'arbre que le changement de langue remonte. */
export function AppData() {
  const status = useAuth((s) => s.status);
  const userId = useAuth((s) => s.userId);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    // Les données de l'appareil ne sont lues qu'après le premier rendu, identique à celui du serveur.
    void Promise.all([usePrefs.persist.rehydrate(), useLocalWallet.persist.rehydrate()]).then(() => setReady(true));
    startAuth();
    const stop = startMarket();
    const unsubscribe = useMarket.subscribe(onMarketUpdate);
    return () => {
      stop();
      unsubscribe();
    };
  }, []);

  React.useEffect(() => {
    if (!ready || status === "loading") return;
    void syncPrefs(userId);
    if (userId) {
      useWallets.setState({ mode: "loading", wallets: [], error: null });
      void loadWallets();
    } else {
      showLocalWallet();
      onMarketUpdate();
    }
  }, [ready, status, userId]);

  return null;
}

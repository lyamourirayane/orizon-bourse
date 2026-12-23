"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type Theme = "light" | "dark";

/** Clé localStorage — partagée avec le script inline anti-flash de `app/layout.tsx`. */
export const THEME_STORAGE_KEY = "orizon-bourse-theme";

interface ThemeState {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", theme === "dark");
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      theme: "light",
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
      toggleTheme: () => get().setTheme(get().theme === "dark" ? "light" : "dark"),
    }),
    {
      name: THEME_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ theme: s.theme }),
      onRehydrateStorage: () => (state) => {
        if (state) applyTheme(state.theme);
      },
    },
  ),
);

/**
 * Script exécuté dans <head> avant le premier paint : lit la préférence persistée par Zustand
 * ({"state":{"theme":"dark"},"version":0}) et pose la classe `.dark`. Évite le flash de thème.
 */
export const themeInitScript = `(function(){document.documentElement.classList.add("js");try{var v=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(v&&JSON.parse(v).state.theme==="dark")document.documentElement.classList.add("dark")}catch(e){}})()`;

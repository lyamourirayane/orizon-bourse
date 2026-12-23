"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DEFAULT_LOCALE, type Locale } from "./index";

export const LOCALE_STORAGE_KEY = "orizon-bourse-locale";

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

/**
 * Langue persistée. `skipHydration` : le premier rendu client doit être identique au prérendu (français) ;
 * `LocaleProvider` réhydrate après le montage puis bascule si besoin.
 */
export const useLocaleStore = create<LocaleState>()(
  persist(
    (set) => ({
      locale: DEFAULT_LOCALE,
      setLocale: (locale) => set({ locale }),
    }),
    {
      name: LOCALE_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ locale: s.locale }),
      skipHydration: true,
    },
  ),
);

/**
 * Script inline (<head>) : si la langue enregistrée n’est pas le français, masque brièvement le contenu
 * jusqu'à la bascule (évite un flash de texte français). Filet de sécurité : réaffiché après 1,5 s quoi qu'il arrive.
 */
export const localeInitScript = `(function(){try{var v=localStorage.getItem(${JSON.stringify(LOCALE_STORAGE_KEY)});var l=v&&JSON.parse(v).state.locale;if(l&&l!=="fr"){var d=document.documentElement;d.lang=l;if(l==="ar")d.dir="rtl";d.setAttribute("data-locale-pending","");setTimeout(function(){d.removeAttribute("data-locale-pending")},1500)}}catch(e){}})()`;

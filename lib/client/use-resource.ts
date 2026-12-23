"use client";

import * as React from "react";
import { api } from "./api";

export interface Resource<T> {
  data: T | null;
  error: unknown;
  loading: boolean;
  reload: () => void;
}

/** Lecture d'une route au montage, relisible à la demande. `null` : rien à lire pour l'instant. */
export function useResource<T>(path: string | null): Resource<T> {
  const [version, setVersion] = React.useState(0);
  const key = path === null ? null : `${path}#${version}`;
  const [state, setState] = React.useState<{ key: string | null; path: string | null; data: T | null; error: unknown }>({ key: null, path: null, data: null, error: null });
  React.useEffect(() => {
    if (path === null || key === null) return;
    let live = true;
    api<T>(path).then(
      (data) => live && setState({ key, path, data, error: null }),
      (error: unknown) => live && setState((s) => ({ key, path, data: s.path === path ? s.data : null, error })),
    );
    return () => {
      live = false;
    };
  }, [path, key]);
  const reload = React.useCallback(() => setVersion((v) => v + 1), []);
  // Pendant une relecture, on garde l'affichage précédent plutôt que de vider l'écran.
  return { data: state.path === path ? state.data : null, error: state.key === key ? state.error : null, loading: path !== null && state.key !== key, reload };
}

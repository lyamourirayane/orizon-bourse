import { getSupabase } from "@/lib/supabase/client";
import { t } from "@/lib/i18n";

export class ApiFailure extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** Appel d'une route /api. La session est jointe si elle existe ; une erreur revient sous forme de code. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const session = (await getSupabase()?.auth.getSession())?.data.session;
  if (session) headers.authorization = `Bearer ${session.access_token}`;
  if (init.body !== undefined) headers["content-type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(path, { method: init.method ?? (init.body === undefined ? "GET" : "POST"), headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
  } catch {
    throw new ApiFailure("network");
  }
  const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || json === null) throw new ApiFailure(json?.error ?? "server");
  return json;
}

/** Une phrase par code : ce qui s'est passé, et ce qu'on peut faire. */
export const ERROR_TEXTS: Record<string, string> = {
  network: "La connexion a échoué. Vérifiez votre réseau puis réessayez.",
  server: "Le serveur n'a pas pu répondre. Réessayez dans un instant.",
  busy: "Votre portefeuille vient d'être modifié ailleurs. Réessayez.",
  "signed-out": "Votre session a expiré. Connectez-vous à nouveau.",
  forbidden: "Votre compte n'a pas les droits nécessaires.",
  principal: "Un compte d'administrateur principal ne peut pas être modifié ici.",
  "accounts-unavailable": "Les comptes ne sont pas activés sur ce site.",
  "bad-request": "La demande est incomplète. Vérifiez les champs.",
  "bad-name": "Le nom doit compter entre 2 et 40 caractères.",
  "bad-dates": "La date de fin doit suivre la date de début.",
  "no-league": "Cette ligue n'existe plus.",
  "no-wallet": "Ce portefeuille n'existe plus. Rechargez la page.",
  "no-user": "Ce compte n'existe plus.",
  "no-reset": "Le portefeuille d'une ligue ne peut pas être remis à zéro.",
  "unknown-stock": "Choisissez une société cotée.",
  merged: "Cette société a fusionné et son titre n'est plus coté.",
  "bad-quantity": "Indiquez un nombre entier d'actions, à partir de 1.",
  "bad-limit": "Indiquez un cours limite supérieur à zéro.",
  "no-price": "Aucun cours n'est disponible pour cette valeur. Réessayez plus tard, ou passez un ordre à cours limité.",
  "no-cash": "Vos liquidités disponibles ne couvrent pas cet ordre.",
  "no-shares": "Vous n'avez pas assez d'actions disponibles pour cette vente.",
  "too-many-orders": "Vous avez déjà 50 ordres en attente. Annulez-en un pour continuer.",
  "league-not-started": "La ligue n'a pas encore commencé.",
  "league-ended": "La ligue est terminée.",
};
export const errorText = (e: unknown): string => t(ERROR_TEXTS[typeof e === "string" ? e : e instanceof ApiFailure ? e.code : "server"] ?? ERROR_TEXTS.server);

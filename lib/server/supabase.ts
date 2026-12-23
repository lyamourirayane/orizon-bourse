import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

/**
 * Client service_role, réservé aux routes /api. `null` si le serveur n'a pas la clé : les comptes, le portefeuille
 * virtuel, le classement et les ligues sont alors indisponibles, et le reste du site fonctionne.
 */
let admin: SupabaseClient | null | undefined;

export function getAdmin(): SupabaseClient | null {
  if (admin !== undefined) return admin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  admin = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return admin;
}

/** Erreur attendue, renvoyée telle quelle au client : un code stable que l'interface traduit. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

export interface Caller {
  admin: SupabaseClient;
  user: User;
  isAdmin: boolean;
  isPrincipal: boolean;
}

/**
 * Administrateurs principaux : liste d'e-mails dans PRINCIPAL_ADMIN_EMAILS (serveur uniquement). Ils distribuent les
 * rôles et suppriment des comptes ; hors de la base, personne ne peut se l'accorder ni la leur retirer.
 */
export function isPrincipalEmail(user: Pick<User, "email" | "email_confirmed_at">): boolean {
  const list = (process.env.PRINCIPAL_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return Boolean(user.email && user.email_confirmed_at && list.includes(user.email.toLowerCase()));
}

export async function requireUser(req: Request): Promise<Caller> {
  const client = getAdmin();
  if (!client) throw new ApiError(503, "accounts-unavailable");
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new ApiError(401, "signed-out");
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, "signed-out");
  const { data: profile } = await client.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  const isPrincipal = isPrincipalEmail(data.user);
  return { admin: client, user: data.user, isPrincipal, isAdmin: isPrincipal || profile?.role === "admin" };
}

/** Lecture publique : l'appelant est reconnu s'il est connecté, et reste anonyme sinon. */
export async function optionalUser(req: Request): Promise<{ admin: SupabaseClient; userId: string | null }> {
  const client = getAdmin();
  if (!client) throw new ApiError(503, "accounts-unavailable");
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const user = token ? (await client.auth.getUser(token)).data.user : null;
  return { admin: client, userId: user?.id ?? null };
}

export async function requireAdmin(req: Request): Promise<Caller> {
  const caller = await requireUser(req);
  if (!caller.isAdmin) throw new ApiError(403, "forbidden");
  return caller;
}

/** Réponse identique pour tous les visiteurs anonymes : le CDN la garde une minute au lieu de relire la base. */
export const publicJson = (body: unknown): Response =>
  Response.json(body, { headers: { "cache-control": "public, max-age=0, s-maxage=60", vary: "authorization" } });

/** Enveloppe commune : une erreur attendue garde son code, une erreur imprévue est journalisée et reste opaque. */
export function handle<A extends unknown[]>(fn: (req: Request, ...args: A) => Promise<unknown>) {
  return async (req: Request, ...args: A): Promise<Response> => {
    try {
      const body = await fn(req, ...args);
      return body instanceof Response ? body : Response.json(body, { headers: { "cache-control": "no-store" } });
    } catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.code }, { status: e.status });
      console.error(e);
      return Response.json({ error: "server" }, { status: 500 });
    }
  };
}

/** Lève si la requête Supabase a échoué, rend la donnée sinon. */
export function must<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  return res.data as NonNullable<T>;
}

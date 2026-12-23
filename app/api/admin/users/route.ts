import { z } from "zod";
import { getMarket } from "@/lib/server/quotes";
import { ApiError, handle, isPrincipalEmail, must, requireAdmin } from "@/lib/server/supabase";
import { valuate, type WalletState } from "@/lib/trading/engine";

/** Comptes et activité. Réservé aux administrateurs ; les actions sensibles, plus bas, aux principaux. */
export const GET = handle(async (req) => {
  const { admin, isPrincipal } = await requireAdmin(req);
  const market = await getMarket();
  const users = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 500 });
    if (error) throw new Error(error.message);
    users.push(...data.users);
    if (data.users.length < 500) break;
  }
  const profiles = new Map(must(await admin.from("profiles").select("id, display_name, role").limit(20_000)).map((p) => [p.id, p]));
  const wallets = new Map((must(await admin.from("portfolios").select("user_id, state").is("league_id", null).limit(20_000)) as unknown as { user_id: string; state: WalletState }[]).map((w) => [w.user_id, w.state]));
  const states = new Map(must(await admin.from("user_state").select("user_id, scores").limit(20_000)).map((s) => [s.user_id, s.scores as Record<string, number>]));
  return {
    isPrincipal,
    users: users.map((u) => {
      const state = wallets.get(u.id);
      return {
        id: u.id,
        email: u.email ?? "",
        name: profiles.get(u.id)?.display_name ?? "",
        role: isPrincipalEmail(u) ? "principal" : (profiles.get(u.id)?.role ?? "member"),
        createdAt: u.created_at,
        lastSeen: u.last_sign_in_at ?? null,
        value: state ? valuate(state, (c) => market.quotes[c]?.price ?? null).value : null,
        trades: state?.trades.length ?? 0,
        lessons: Object.values(states.get(u.id) ?? {}).filter((s) => s >= 80).length,
      };
    }),
  };
});

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("role"), id: z.uuid(), role: z.enum(["member", "admin"]) }),
  z.object({ action: z.literal("rename"), id: z.uuid(), name: z.string().trim().min(2).max(40) }),
  z.object({ action: z.literal("password"), id: z.uuid(), password: z.string().min(8).max(72) }),
  z.object({ action: z.literal("delete"), id: z.uuid() }),
]);

export const POST = handle(async (req) => {
  const { admin, isPrincipal } = await requireAdmin(req);
  if (!isPrincipal) throw new ApiError(403, "forbidden");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, "bad-request");
  const body = parsed.data;
  const { data: target } = await admin.auth.admin.getUserById(body.id);
  if (!target.user) throw new ApiError(404, "no-user");
  // Un compte principal ne peut être ni supprimé, ni rétrogradé, ni pris par un autre : la console reste joignable.
  if (isPrincipalEmail(target.user) && body.action !== "rename") throw new ApiError(403, "principal");

  if (body.action === "role") must(await admin.from("profiles").update({ role: body.role }).eq("id", body.id).select("id"));
  else if (body.action === "rename") must(await admin.from("profiles").update({ display_name: body.name }).eq("id", body.id).select("id"));
  else {
    const { error } = body.action === "password" ? await admin.auth.admin.updateUserById(body.id, { password: body.password }) : await admin.auth.admin.deleteUser(body.id);
    if (error) throw new Error(error.message);
  }
  return { ok: true };
});

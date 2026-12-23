import { z } from "zod";
import { ApiError, handle, must, optionalUser, publicJson, requireAdmin, requireUser } from "@/lib/server/supabase";
import type { League } from "@/lib/trading/leaderboard";
import { emptyWallet } from "@/lib/trading/engine";

export const GET = handle(async (req) => {
  const { admin, userId } = await optionalUser(req);
  const leagues = must(await admin.from("leagues").select("id, name, starts_at, ends_at, start_capital").order("starts_at", { ascending: false }).limit(200));
  const members = must(await admin.from("portfolios").select("league_id, user_id").not("league_id", "is", null).limit(50_000));
  const body = {
    leagues: leagues.map((l): League => {
      const mine = members.filter((m) => m.league_id === l.id);
      return { id: l.id, name: l.name, startsAt: l.starts_at, endsAt: l.ends_at, startCapital: Number(l.start_capital), entrants: mine.length, joined: mine.some((m) => m.user_id === userId) };
    }),
  };
  return userId ? body : publicJson(body);
});

const Dates = { name: z.string().trim().min(3).max(60), startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }) };
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), ...Dates, startCapital: z.number().min(1_000).max(100_000_000) }),
  // Le capital n'est pas modifiable : il est déjà versé à chaque participant.
  z.object({ action: z.literal("update"), id: z.uuid(), ...Dates }),
  z.object({ action: z.literal("delete"), id: z.uuid() }),
  z.object({ action: z.literal("join"), id: z.uuid() }),
]);

export const POST = handle(async (req) => {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, "bad-request");
  const body = parsed.data;
  if ("startsAt" in body && Date.parse(body.endsAt) <= Date.parse(body.startsAt)) throw new ApiError(400, "bad-dates");

  if (body.action === "join") {
    const { admin, user } = await requireUser(req);
    const league = (await admin.from("leagues").select("id, ends_at, start_capital").eq("id", body.id).maybeSingle()).data;
    if (!league) throw new ApiError(404, "no-league");
    if (Date.parse(league.ends_at) <= Date.now()) throw new ApiError(422, "league-ended");
    const capital = Number(league.start_capital);
    const { error } = await admin.from("portfolios").insert({ user_id: user.id, league_id: league.id, start_capital: capital, state: emptyWallet(capital) });
    // 23505 : déjà inscrit. Rejoindre deux fois ne crédite rien.
    if (error && error.code !== "23505") throw new Error(error.message);
    return { ok: true };
  }

  const { admin, user, isPrincipal } = await requireAdmin(req);
  if (body.action === "delete") {
    // Supprime aussi le portefeuille de ligue de chaque participant : réservé aux administrateurs principaux.
    if (!isPrincipal) throw new ApiError(403, "forbidden");
    must(await admin.from("leagues").delete().eq("id", body.id).select("id"));
    return { ok: true };
  }
  const dates = { name: body.name, starts_at: body.startsAt, ends_at: body.endsAt };
  if (body.action === "create") must(await admin.from("leagues").insert({ ...dates, start_capital: body.startCapital, created_by: user.id }).select("id"));
  else must(await admin.from("leagues").update(dates).eq("id", body.id).select("id"));
  return { ok: true };
});

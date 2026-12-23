import { z } from "zod";
import { ApiError, handle, must, requireUser } from "@/lib/server/supabase";

export const GET = handle(async (req) => {
  const { admin, user, isAdmin, isPrincipal } = await requireUser(req);
  const profile = (await admin.from("profiles").select("display_name").eq("id", user.id).maybeSingle()).data;
  return { email: user.email ?? "", name: profile?.display_name ?? "", isAdmin, isPrincipal };
});

export const PATCH = handle(async (req) => {
  const { admin, user } = await requireUser(req);
  const parsed = z.object({ name: z.string().trim().min(2).max(40) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, "bad-name");
  must(await admin.from("profiles").update({ display_name: parsed.data.name }).eq("id", user.id).select("id"));
  return { ok: true };
});

/** Suppression définitive : portefeuilles, scores et favoris partent avec le compte (ON DELETE CASCADE). */
export const DELETE = handle(async (req) => {
  const { admin, user, isPrincipal } = await requireUser(req);
  if (isPrincipal) throw new ApiError(403, "principal");
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) throw new Error(error.message);
  return { ok: true };
});

import { z } from "zod";
import { getFeed } from "@/lib/server/news";
import { ApiError, handle, must, requireAdmin } from "@/lib/server/supabase";

export const maxDuration = 30;

export async function GET(req: Request) {
  const lang = z.enum(["fr", "en", "ar"]).catch("fr").parse(new URL(req.url).searchParams.get("lang"));
  return Response.json(await getFeed(lang), { headers: { "cache-control": "public, max-age=0, s-maxage=60, stale-while-revalidate=600" } });
}

/** Commentaire de la rédaction sous un article. Texte vide : le commentaire est retiré. */
export const PUT = handle(async (req) => {
  const { admin, user } = await requireAdmin(req);
  const parsed = z.object({ id: z.string().min(1).max(300), body: z.string().trim().max(4_000), lang: z.enum(["fr", "en", "ar"]) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, "bad-request");
  const { id, body, lang } = parsed.data;
  if (!body) must(await admin.from("news_insights").delete().eq("item_id", id).select("item_id"));
  else must(await admin.from("news_insights").upsert({ item_id: id, body, lang, author: user.id, updated_at: new Date().toISOString() }).select("item_id"));
  return { ok: true };
});

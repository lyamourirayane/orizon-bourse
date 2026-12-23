import "server-only";
import { currentKeywords } from "@/lib/market/mergers";
import { extractKeywords } from "@/lib/news/keywords";
import { PAGES, SOURCES, mergeItems, type NewsItem, type RawItem, type SourceId } from "@/lib/news/sources";
import { getAdmin } from "./supabase";

const TTL = 15 * 60_000;
const UA = "Mozilla/5.0 (compatible; OrizonBourse/1.0)";

export interface Insight {
  body: string;
  lang: string;
  updatedAt: string;
}
export type FeedItem = NewsItem & { insight: Insight | null; translated: boolean };
export interface Feed {
  items: FeedItem[];
  failed: SourceId[];
}
type Translation = { title: string; excerpt: string };
type Stored = NewsItem & { translations: Partial<Record<"en" | "ar", Translation>> };

let memo: { items: NewsItem[]; failed: SourceId[]; until: number } | null = null;
const translated = new Map<string, Translation>();

async function crawl(): Promise<{ items: NewsItem[]; failed: SourceId[] }> {
  if (memo && memo.until > Date.now()) return memo;
  const results = await Promise.allSettled(
    PAGES.map(async (p): Promise<RawItem[]> => {
      const res = await fetch(p.url, { headers: { "user-agent": UA, accept: "text/html" }, signal: AbortSignal.timeout(8_000), cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return p.parse(await res.text()).slice(0, 15);
    }),
  );
  const items = mergeItems(results.flatMap((r) => (r.status === "fulfilled" ? r.value : []))).map((i) => ({ ...i, keywords: extractKeywords(i.title, i.excerpt) }));
  const failed = (Object.keys(SOURCES) as SourceId[]).filter((s) => !items.some((i) => i.source === s));
  memo = { items: items.length ? items : (memo?.items ?? []), failed, until: Date.now() + (items.length ? TTL : 60_000) };
  const admin = getAdmin();
  if (admin && items.length) {
    const { error } = await admin.from("news_items").upsert(items.map((i) => ({ id: i.id, source: i.source, url: i.url, title: i.title, excerpt: i.excerpt, published_at: i.publishedAt, keywords: i.keywords })));
    if (error) console.warn("news:", error.message);
  }
  return memo;
}

/** Avec une base, le fil garde les 300 derniers articles ; sans base, ceux que les sources affichent en ce moment. */
async function stored(live: NewsItem[]): Promise<{ items: Stored[]; insights: Map<string, Insight> }> {
  const admin = getAdmin();
  const fallback = { items: live.map((i) => ({ ...i, translations: {} })), insights: new Map<string, Insight>() };
  if (!admin) return fallback;
  const [rows, notes] = await Promise.all([
    admin.from("news_items").select("id, source, url, title, excerpt, published_at, keywords, translations").order("published_at", { ascending: false, nullsFirst: false }).limit(300),
    admin.from("news_insights").select("item_id, body, lang, updated_at").order("updated_at", { ascending: false }).limit(300),
  ]);
  if (rows.error || !rows.data?.length) return fallback;
  return {
    items: rows.data.map((r) => ({ id: r.id, source: r.source, url: r.url, title: r.title, excerpt: r.excerpt, publishedAt: r.published_at, keywords: currentKeywords(r.keywords), translations: r.translations ?? {} })),
    insights: new Map((notes.data ?? []).map((n) => [n.item_id, { body: n.body, lang: n.lang, updatedAt: n.updated_at }])),
  };
}

/** Point d'accès public de Google Traduction, non garanti : en cas d'échec l'article reste en français. */
async function translateLines(lines: string[], target: "en" | "ar"): Promise<string[] | null> {
  const q = lines.map((l) => l.replace(/\s+/g, " ")).join("\n");
  const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=fr&tl=${target}&dt=t`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ q }),
    signal: AbortSignal.timeout(7_000),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = (await res.json()) as [([string] | null)[]?];
  const out = (json[0] ?? []).map((s) => s?.[0] ?? "").join("").split("\n");
  // Une ligne en trop ou en moins décalerait tous les titres : on renonce plutôt que d'attribuer un titre au mauvais article.
  return out.length === lines.length ? out.map((l) => l.trim()) : null;
}

async function translateMissing(items: Stored[], target: "en" | "ar"): Promise<void> {
  const missing = items.filter((i) => !i.translations[target] && !translated.has(`${target}:${i.id}`)).slice(0, 60);
  const batches = Array.from({ length: Math.ceil(missing.length / 12) }, (_, i) => missing.slice(i * 12, i * 12 + 12));
  await Promise.allSettled(
    batches.map(async (batch) => {
      const lines = await translateLines(batch.flatMap((i) => [i.title, i.excerpt || "-"]), target);
      if (!lines) return;
      batch.forEach((item, k) => {
        const tr = { title: lines[k * 2], excerpt: item.excerpt ? lines[k * 2 + 1] : "" };
        if (tr.title) translated.set(`${target}:${item.id}`, tr);
      });
      const admin = getAdmin();
      if (!admin) return;
      await Promise.allSettled(batch.map((item) => admin.from("news_items").update({ translations: { ...item.translations, [target]: translated.get(`${target}:${item.id}`) } }).eq("id", item.id)));
    }),
  );
}

export async function getFeed(lang: "fr" | "en" | "ar"): Promise<Feed> {
  const { items: live, failed } = await crawl();
  const { items, insights } = await stored(live);
  if (lang !== "fr") await translateMissing(items, lang);
  return {
    failed,
    items: items.map(({ translations, ...item }) => {
      const tr = lang === "fr" ? undefined : (translations[lang] ?? translated.get(`${lang}:${item.id}`));
      return { ...item, ...(tr ?? {}), translated: Boolean(tr), insight: insights.get(item.id) ?? null };
    }),
  };
}

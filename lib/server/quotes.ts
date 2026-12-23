import "server-only";
import { ALL_SYMBOLS, SCAN_COLUMNS, parseHistory, parseQuotes, type History, type Quotes, type ScanRow } from "@/lib/market/quotes";
import { casablancaClock, isTradingDay, sessionAt } from "@/lib/market/session";
import { getAdmin } from "./supabase";

/**
 * Cours de la Bourse de Casablanca, repris du screener public de TradingView (non documenté, sans clé).
 * Un seul appel pour toute la cote, gardé 60 secondes en mémoire. En cas de panne : dernier relevé de cette instance,
 * puis dernière clôture enregistrée en base, signalés comme tels. On n'exécute jamais un ordre sur un cours périmé.
 */
const SCANNER = "https://scanner.tradingview.com/morocco/scan";
const TTL = 60_000;
const RETRY = 15_000;

export interface Market {
  quotes: Quotes;
  history: History;
  /** Heure du relevé, ISO. */
  asOf: string | null;
  /** Vrai si la source n'a pas répondu : cours d'un relevé antérieur. */
  stale: boolean;
}

let memo: { market: Market; until: number } | null = null;
let inflight: Promise<Market> | null = null;

async function scan(body: object): Promise<ScanRow[]> {
  const res = await fetch(SCANNER, {
    method: "POST",
    headers: { "content-type": "text/plain;charset=UTF-8" },
    body: JSON.stringify({ columns: SCAN_COLUMNS, ...body }),
    signal: AbortSignal.timeout(8_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`TradingView: HTTP ${res.status}`);
  return ((await res.json()) as { data?: ScanRow[] }).data ?? [];
}

async function fetchMarket(now: Date): Promise<Market> {
  // Par symbole : le balayage par place omet les valeurs peu liquides et les indices.
  const rows = await scan({ symbols: { tickers: ALL_SYMBOLS } });
  const quotes = parseQuotes(rows);
  if (Object.keys(quotes).length === 0) throw new Error("TradingView: empty response");
  return { quotes, history: parseHistory(rows, now), asOf: now.toISOString(), stale: false };
}

async function lastCloses(): Promise<Market | null> {
  const admin = getAdmin();
  if (!admin) return null;
  const { data: last } = await admin.from("quotes_daily").select("date").order("date", { ascending: false }).limit(1).maybeSingle();
  if (!last) return null;
  const { data } = await admin.from("quotes_daily").select("code, close, change").eq("date", last.date);
  const quotes: Quotes = Object.fromEntries((data ?? []).map((r) => [r.code, { price: Number(r.close), change: r.change === null ? null : Number(r.change), ytd: null }]));
  return Object.keys(quotes).length ? { quotes, history: {}, asOf: `${last.date}T15:30:00Z`, stale: true } : null;
}

export async function getMarket(): Promise<Market> {
  const now = Date.now();
  if (memo && memo.until > now) return memo.market;
  inflight ??= fetchMarket(new Date(now))
    .then((market) => {
      memo = { market, until: Date.now() + TTL };
      return market;
    })
    .catch(async (e: unknown) => {
      console.warn("quotes:", e instanceof Error ? e.message : e);
      const market = memo ? { ...memo.market, stale: true } : ((await lastCloses().catch(() => null)) ?? { quotes: {}, history: {}, asOf: null, stale: true });
      memo = { market, until: Date.now() + RETRY };
      return market;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Enregistre les cours du jour ; le dernier relevé de la séance devient la clôture. */
export async function recordCloses(market: Market): Promise<void> {
  const admin = getAdmin();
  if (!admin || market.stale) return;
  const now = new Date();
  const { date } = casablancaClock(now);
  if (!isTradingDay(date) || sessionAt(now).state === "preopen") return;
  const rows = Object.entries(market.quotes).map(([code, q]) => ({ code, date, close: q.price, change: q.change }));
  if (rows.length) await admin.from("quotes_daily").upsert(rows);
}

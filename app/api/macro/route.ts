import { POLICY_RATE, WORLD_BANK_CODES, parseWorldBank, type MacroSeries } from "@/lib/macro";

const HOUR = 3_600_000;
let memo: { series: MacroSeries; until: number } | null = null;

/** Séries annuelles de la Banque mondiale (accès libre). Une série en échec revient vide sans emporter les autres. */
export async function GET() {
  if (!memo || memo.until < Date.now()) {
    const codes = Object.entries(WORLD_BANK_CODES);
    const lists = await Promise.all(
      codes.map(async ([, code]) => {
        try {
          const res = await fetch(`https://api.worldbank.org/v2/country/MAR/indicator/${code}?format=json&per_page=80&date=1995:2035`, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
          return res.ok ? parseWorldBank(await res.json()) : [];
        } catch {
          return [];
        }
      }),
    );
    const series = { policy: POLICY_RATE, ...Object.fromEntries(codes.map(([id], i) => [id, lists[i]])) } as MacroSeries;
    memo = { series, until: Date.now() + (lists.every((l) => l.length) ? 12 * HOUR : 60_000) };
  }
  return Response.json(memo.series, { headers: { "cache-control": "public, max-age=0, s-maxage=600, stale-while-revalidate=86400" } });
}

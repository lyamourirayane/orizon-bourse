import type { HistoryPoint } from "@/lib/market/quotes";

/** Tendance sur un an, à partir des seuls cours observés, placés à leur date. Décorative : les chiffres sont à côté. */
export function Sparkline({ points, width = 96, height = 28 }: { points: HistoryPoint[] | undefined; width?: number; height?: number }) {
  if (!points || points.length < 3) return <span className="inline-block" style={{ width, height }} />;
  const xs = points.map((p) => Date.parse(p.date));
  const ys = points.map((p) => p.close);
  const [x0, x1] = [xs[0], xs[xs.length - 1]];
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
  const path = points
    .map((_, i) => {
      const x = ((xs[i] - x0) / (x1 - x0 || 1)) * (width - 2) + 1;
      const y = height - 2 - ((ys[i] - lo) / (hi - lo || 1)) * (height - 4);
      return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join("");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="inline-block text-brand" aria-hidden="true">
      <path d={path} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

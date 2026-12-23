/** Carte proportionnelle en deux niveaux (secteurs, puis sociétés). Géométrie pure, en pixels. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface MapGroup<K extends string = string> {
  key: K;
  items: { key: string; value: number }[];
}
export interface MapTile extends Rect {
  key: string;
  /** Vrai si la case a reçu la taille minimale, donc plus que sa part. */
  floored: boolean;
}
export interface MapBlock<K extends string = string> extends Rect {
  key: K;
  /** Hauteur du bandeau du nom, comprise dans `h`. */
  header: number;
  tiles: MapTile[];
}

const sum = (v: number[]): number => v.reduce((a, b) => a + b, 0);

/** Découpe un rectangle selon des aires décroissantes, en gardant des cases proches du carré (Bruls, Huizing, van Wijk). */
export function squarify(areas: number[], box: Rect): Rect[] {
  const total = sum(areas);
  if (total <= 0 || box.w <= 0 || box.h <= 0) return areas.map(() => ({ x: box.x, y: box.y, w: 0, h: 0 }));
  const scaled = areas.map((a) => (a * box.w * box.h) / total);
  const out: Rect[] = [];
  let { x, y, w, h } = box;
  let i = 0;
  while (i < scaled.length) {
    const side = Math.min(w, h);
    const worst = (row: number[]): number => {
      const s = sum(row);
      return Math.max((side * side * Math.max(...row)) / (s * s), (s * s) / (side * side * Math.min(...row)));
    };
    const row = [scaled[i]];
    while (i + row.length < scaled.length && worst([...row, scaled[i + row.length]]) <= worst(row)) row.push(scaled[i + row.length]);
    i += row.length;
    const last = i >= scaled.length;
    const depth = last ? Math.max(w, h) : sum(row) / side;
    let at = 0;
    for (const a of row) {
      const length = (a / sum(row)) * side;
      out.push(w >= h ? { x, y: y + at, w: depth, h: length } : { x: x + at, y, w: length, h: depth });
      at += length;
    }
    if (w >= h) {
      x += depth;
      w -= depth;
    } else {
      y += depth;
      h -= depth;
    }
  }
  return out;
}

/** Partage `budget` au prorata des valeurs, sans descendre sous `min` par case. */
export function shareArea(values: number[], budget: number, min: number): { areas: number[]; floored: boolean[] } {
  // Les tailles minimales ne prennent jamais plus du tiers de la carte.
  const least = Math.min(min, budget / 3 / Math.max(values.length, 1));
  const floored = values.map((v) => !(v > 0));
  for (;;) {
    const free = budget - least * floored.filter(Boolean).length;
    const total = sum(values.filter((_, i) => !floored[i]));
    if (total <= 0) return { areas: values.map(() => budget / values.length), floored };
    const k = free / total;
    const under = values.flatMap((v, i) => (!floored[i] && v * k < least ? [i] : []));
    if (under.length === 0) return { areas: values.map((v, i) => (floored[i] ? least : v * k)), floored };
    for (const i of under) floored[i] = true;
  }
}

/** Cases plus larges que hautes, comme le texte qu'elles portent : on découpe dans un repère resserré en largeur. */
const squarifyWide = (areas: number[], box: Rect, ratio: number): Rect[] =>
  squarify(areas, { x: 0, y: 0, w: box.w / ratio, h: box.h }).map((r) => ({ x: box.x + r.x * ratio, y: box.y + r.y, w: r.w * ratio, h: r.h }));

/** Une case plus étroite ne peut pas porter un code de trois lettres. */
const MIN_WIDTH = 30;
const MIN_HEIGHT = 18;
const MIN_SECTOR_WIDTH = 84;
const tooThin = (r: Rect): boolean => r.w < MIN_WIDTH || r.h < MIN_HEIGHT;

/** Agrandit juste assez les cases trop étroites, aux dépens de leurs voisines. `extra` : part du secteur ainsi déplacée. */
function widen(areas: number[], box: Rect, ratio: number): { rects: Rect[]; grown: boolean[]; thin: number; extra: number } {
  const wanted = [...areas];
  const total = sum(areas);
  let rects = squarifyWide(wanted, box, ratio);
  for (let i = 0; i < 10 && rects.some(tooThin); i++) {
    rects.forEach((r, k) => {
      if (tooThin(r)) wanted[k] *= Math.min(1.8, Math.max(MIN_WIDTH / r.w, MIN_HEIGHT / r.h) * 1.03);
    });
    rects = squarifyWide(wanted, box, ratio);
  }
  return { rects, grown: wanted.map((w, k) => w > areas[k] * 1.001), thin: rects.filter(tooThin).length, extra: sum(wanted) / total - 1 };
}

/**
 * Place les secteurs puis leurs sociétés. Le bandeau de chaque secteur prend de la place : on l'ajoute à l'aire du
 * secteur et on recommence quelques fois. On garde l'essai qui respecte le mieux les parts, sans case trop étroite.
 */
export function layoutMap<K extends string>(groups: MapGroup<K>[], width: number, height: number, { header = 20, min = 1000, gap = 2 } = {}): MapBlock<K>[] {
  const filled = groups.filter((g) => g.items.length > 0);
  const flat = filled.flatMap((g) => g.items.map((i) => i.value));
  if (flat.length === 0 || width <= 0 || height <= 0) return [];

  let best: { score: number; blocks: MapBlock<K>[] } | null = null;
  for (const outer of [1, 1.3, 0.8, 1.6, 0.65]) {
    let frame = filled.map(() => header * Math.sqrt((width * height) / filled.length));
    for (let pass = 0; pass < 10; pass++) {
      const { areas, floored } = shareArea(flat, Math.max(width * height - sum(frame), (width * height) / 2), min);
      let n = 0;
      const sectors = filled
        .map((g, i) => {
          const items = g.items.map((item) => ({ key: item.key, area: areas[n], floored: floored[n++] })).sort((a, b) => b.area - a.area);
          return { key: g.key, i, items, area: sum(items.map((x) => x.area)) };
        })
        .sort((a, b) => b.area + frame[b.i] - (a.area + frame[a.i]));
      const boxes = squarifyWide(sectors.map((s) => s.area + frame[s.i]), { x: 0, y: 0, w: width, h: height }, outer);
      const next = [...frame];
      let error = 0;
      let thin = 0;
      const blocks = sectors.map((s, j): MapBlock<K> => {
        const box = { x: boxes[j].x + gap / 2, y: boxes[j].y + gap / 2, w: Math.max(boxes[j].w - gap, 0), h: Math.max(boxes[j].h - gap, 0) };
        const top = Math.min(header, box.h / 2);
        const inner = { x: box.x, y: box.y + top, w: box.w, h: box.h - top };
        next[s.i] = boxes[j].w * boxes[j].h - inner.w * inner.h;
        error = Math.max(error, Math.abs((inner.w * inner.h) / s.area - 1));
        // Dans chaque secteur, la proportion de cases qui laisse le moins de cases étroites.
        const pick = [1.3, 1, 1.6, 2, 0.7].map((ratio) => widen(s.items.map((x) => x.area), inner, ratio)).reduce((a, b) => (b.thin < a.thin || (b.thin === a.thin && b.extra < a.extra - 0.01) ? b : a));
        thin += pick.thin;
        error = Math.max(error, pick.extra);
        return { key: s.key, ...box, header: top, tiles: pick.rects.map((r, k) => ({ key: s.items[k].key, floored: s.items[k].floored || pick.grown[k], ...r })) };
      });
      // Un secteur trop étroit perdrait son nom.
      const cramped = blocks.filter((b) => b.w < MIN_SECTOR_WIDTH).length;
      const score = error + thin * 0.1 + cramped * 0.05;
      if (!best || score < best.score) best = { score, blocks };
      if (score < 0.01) return blocks;
      frame = frame.map((f, i) => (f + next[i]) / 2);
    }
  }
  return best!.blocks;
}

/** Vrai si une part a assez bougé pour redessiner la carte ; sinon les cases restent en place d'un relevé à l'autre. */
export function sharesMoved(before: Record<string, number>, after: Record<string, number>, threshold = 0.004): boolean {
  const keys = Object.keys(after);
  if (keys.length !== Object.keys(before).length) return true;
  const [a, b] = [sum(Object.values(before)) || 1, sum(Object.values(after)) || 1];
  return keys.some((k) => !(k in before) || Math.abs(before[k] / a - after[k] / b) > threshold);
}

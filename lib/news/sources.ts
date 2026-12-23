/**
 * Fil d'actualités : lecture des pages de liste de la presse boursière marocaine.
 *
 * On ne reprend que ce qu'une revue de presse a le droit de reprendre : le titre, la date et l'extrait public de la
 * carte, avec un lien vers l'éditeur. Le corps des articles n'est ni téléchargé ni affiché.
 * Le texte est nettoyé en texte brut ; aucun HTML de tiers n'atteint l'interface.
 */
export const SOURCES = {
  boursenews: { name: "Boursenews", host: "boursenews.ma" },
  alphabourse: { name: "AlphaBourse", host: "alphabourse.ma" },
  leboursier: { name: "Le Boursier (Medias24)", host: "medias24.com" },
} as const;
export type SourceId = keyof typeof SOURCES;

export interface NewsItem {
  id: string;
  source: SourceId;
  url: string;
  title: string;
  excerpt: string;
  publishedAt: string | null;
  keywords: string[];
}
export type RawItem = Omit<NewsItem, "keywords">;

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", eacute: "é", egrave: "è", agrave: "à", acirc: "â", ccedil: "ç", ecirc: "ê", euml: "ë",
  icirc: "î", iuml: "ï", ocirc: "ô", ugrave: "ù", ucirc: "û", uuml: "ü", oelig: "œ", laquo: "«", raquo: "»", rsquo: "’", lsquo: "‘", ldquo: "“",
  rdquo: "”", hellip: "…", mdash: "—", ndash: "–", deg: "°", euro: "€", Agrave: "À", Ccedil: "Ç", Egrave: "È", Eacute: "É", Ecirc: "Ê", Ocirc: "Ô",
};

function unescapeHtml(s: string): string {
  return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, name: string) => {
    if (!name.startsWith("#")) return ENTITIES[name] ?? m;
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
  });
}
export const cleanText = (s: string): string => unescapeHtml(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

const MONTHS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];

/** « Vendredi 11 Septembre 2026 » → ISO à midi UTC, pour ne pas glisser d'un jour selon le fuseau. */
export function parseFrenchDate(text: string): string | null {
  const m = /(\d{1,2})\s+([A-Za-zÀ-ÿ]+)\s+(\d{4})/.exec(text);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase());
  const day = Number(m[1]);
  if (month < 0 || day < 1 || day > 31) return null;
  return new Date(Date.UTC(Number(m[3]), month, day, 12)).toISOString();
}

export function parseBoursenews(html: string): RawItem[] {
  const re = /<h3>\s*<a\s+href="(\/article\/[a-z]+\/([a-z0-9-]+))"[^>]*>([\s\S]*?)<\/a>\s*<\/h3>\s*<p>([\s\S]*?)<\/p>/g;
  return [...html.matchAll(re)].flatMap(([, path, slug, inner, excerpt]) => {
    const at = inner.indexOf("<span>");
    const title = cleanText(at < 0 ? inner : inner.slice(0, at));
    if (!title) return [];
    return [{ id: slug, source: "boursenews" as const, url: `https://www.boursenews.ma${path}`, title, excerpt: cleanText(excerpt), publishedAt: at < 0 ? null : parseFrenchDate(cleanText(inner.slice(at))) }];
  });
}

export function parseAlphabourse(html: string): RawItem[] {
  return html.split(/(?=<div class="article[ "])/).filter((b) => b.startsWith("<div class=\"article")).flatMap((block) => {
    const link = /href="(\/fr\/[a-z0-9-]+\/[a-z0-9-]*-([0-9a-f]{13}))"/.exec(block);
    const title = cleanText(/<h3>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/.exec(block)?.[1] ?? "");
    if (!link || !title) return [];
    const date = /<ul class="date_tag">[\s\S]*?<li><span>([\s\S]*?)<\/span>/.exec(block)?.[1] ?? "";
    return [{ id: `alphabourse-${link[2]}`, source: "alphabourse" as const, url: `https://www.alphabourse.ma${link[1]}`, title, excerpt: cleanText(/<\/h3>\s*<p>([\s\S]*?)<\/p>/.exec(block)?.[1] ?? ""), publishedAt: parseFrenchDate(cleanText(date)) }];
  });
}

export function parseLeboursier(html: string): RawItem[] {
  const re = /<a[^>]*href="(?:https?:\/\/(?:www\.)?medias24\.com)?(\/(\d{4})\/(\d{2})\/(\d{2})\/[a-z0-9-]+-(\d+)\/)"[^>]*>([\s\S]*?)<\/a>/g;
  return [...html.matchAll(re)].flatMap(([, path, y, m, d, id, inner]) => {
    const title = cleanText(inner);
    // Ancres d'image et entrées de menu : pas de vrai titre.
    if (title.length < 10) return [];
    return [{ id: `leboursier-${id}`, source: "leboursier" as const, url: `https://medias24.com${path}`, title, excerpt: "", publishedAt: new Date(Date.UTC(Number(y), Number(m) - 1, Number(d), 12)).toISOString() }];
  });
}

export const PAGES: { source: SourceId; url: string; parse: (html: string) => RawItem[] }[] = [
  ...["marches", "actualite", "decryptage"].map((c) => ({ source: "boursenews" as const, url: `https://www.boursenews.ma/articles/${c}`, parse: parseBoursenews })),
  ...["actualite-et-flux", "actualite-macro", "gouvernance-cotee"].map((c) => ({ source: "alphabourse" as const, url: `https://www.alphabourse.ma/fr/${c}`, parse: parseAlphabourse })),
  { source: "leboursier", url: "https://medias24.com/categorie/leboursier/", parse: parseLeboursier },
];

/** Dédoublonne, puis trie du plus récent au plus ancien (articles sans date à la fin). */
export function mergeItems<T extends RawItem>(items: T[]): T[] {
  const byId = new Map<string, T>();
  for (const i of items) if (!byId.has(i.id)) byId.set(i.id, i);
  return [...byId.values()].sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}

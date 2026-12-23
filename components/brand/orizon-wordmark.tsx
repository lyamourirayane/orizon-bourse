/**
 * Wordmark Orizon : lettres géométriques étendues (dessinées en SVG, aucune police chargée)
 * et une trajectoire qui part du O, comme une orbite, et se pose au-delà du N.
 * Une seule couleur (currentColor) : blanc sur noir, noir sur blanc.
 */
export const WORDMARK_VIEWBOX = "8 -4 480 108";

export const WORDMARK_PATHS = {
  // O : anneau elliptique large (contour extérieur 14→86, intérieur évidé)
  o1: "M50 44a36 28 0 1 0 0.001 0Zm0 9a27 19 0 1 1 -0.001 0Z",
  // R : fût, panse, jambe
  r: "M108 44h32a17.25 17.25 0 0 1 0 34.5h-1.5L160 100h-12.5l-21.5-21.5H117V100h-9Zm9 9v16.5h23a8.25 8.25 0 0 0 0-16.5Z",
  i: "M188 44h9v56h-9Z",
  z: "M225 44h52v9l-40 38h40v9h-52v-9l40-38h-40Z",
  o2: "M335 44a36 28 0 1 0 0.001 0Zm0 9a27 19 0 1 1 -0.001 0Z",
  n: "M393 44h10.5l32.5 42.3V44h9v56h-10.5L402 57.7V100h-9Z",
  // Trajectoire : croissant effilé, tangent au flanc gauche du premier O
  swoosh: "M15 80C20 12 340 -22 482 22C340 -6 40 20 15 80Z",
} as const;

export function OrizonWordmark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox={WORDMARK_VIEWBOX} className={className} fill="currentColor" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {Object.entries(WORDMARK_PATHS).map(([k, d]) => (
        <path key={k} d={d} fillRule="evenodd" />
      ))}
    </svg>
  );
}

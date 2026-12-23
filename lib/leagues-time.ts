/** Dates de ligue : le champ datetime-local s'entend en heure de Casablanca, quel que soit l'appareil de l'administrateur. */
import { casablancaClock } from "@/lib/market/session";

export function toLocalField(iso: string): string {
  const { date, time } = casablancaClock(new Date(iso));
  return `${date}T${time}`;
}

/** « 2027-01-04T09:30 » à Casablanca → instant UTC. Essaie les deux décalages qu'a connus le Maroc. */
export function fromLocalField(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const guess = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(guess)) return null;
  for (const offset of [0, 60]) {
    const iso = new Date(guess - offset * 60_000).toISOString();
    if (toLocalField(iso) === value) return iso;
  }
  return null;
}

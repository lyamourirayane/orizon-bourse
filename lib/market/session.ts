/**
 * Séance de la Bourse de Casablanca, en heure de Casablanca.
 *
 * Horaires publiés par la Bourse : pré-ouverture 8 h 10, fixing d'ouverture 9 h, continu de 9 h 30 à 15 h 20,
 * fixing de clôture jusqu'à 15 h 30. Le simulateur exécute les ordres de 9 h 30 à 15 h 30.
 * Fonctions pures : l'instant est toujours un paramètre.
 */
export const OPEN_MINUTES = 9 * 60 + 30;
export const CLOSE_MINUTES = 15 * 60 + 30;

/**
 * Jours fermés. 2026 : avis officiel de la Bourse. 2027 : fêtes à date fixe certaines ; les fêtes lunaires
 * (LUNAR_2027) sont des dates astronomiques PROVISOIRES, à corriger dès la publication du calendrier officiel.
 */
export const HOLIDAYS: Record<string, string> = {
  "2026-01-01": "Nouvel an",
  "2026-01-14": "Nouvel an amazigh",
  "2026-03-20": "Aïd Al Fitr",
  "2026-03-23": "Aïd Al Fitr",
  "2026-05-01": "Fête du Travail",
  "2026-05-27": "Aïd Al Adha",
  "2026-05-28": "Aïd Al Adha",
  "2026-06-17": "1er Moharram",
  "2026-07-30": "Fête du Trône",
  "2026-08-14": "Oued Eddahab",
  "2026-08-20": "Révolution du Roi et du Peuple",
  "2026-08-21": "Fête de la Jeunesse",
  "2026-08-25": "Aïd Al Mawlid",
  "2026-08-26": "Aïd Al Mawlid",
  "2026-11-06": "Marche Verte",
  "2026-11-18": "Fête de l'Indépendance",
  "2027-01-01": "Nouvel an",
  "2027-01-11": "Manifeste de l'Indépendance",
  "2027-01-14": "Nouvel an amazigh",
  "2027-07-30": "Fête du Trône",
  "2027-08-20": "Révolution du Roi et du Peuple",
  "2027-11-18": "Fête de l'Indépendance",
};

export const LUNAR_2027: Record<string, string> = {
  "2027-03-10": "Aïd Al Fitr",
  "2027-03-11": "Aïd Al Fitr",
  "2027-05-17": "Aïd Al Adha",
  "2027-05-18": "Aïd Al Adha",
  "2027-06-07": "1er Moharram",
  "2027-08-16": "Aïd Al Mawlid",
};

/** Dernière année couverte par le calendrier : au-delà, les jours fériés ne sont plus connus. */
export const CALENDAR_LAST_YEAR = 2027;

export type SessionState = "open" | "preopen" | "closed" | "weekend" | "holiday";

export interface SessionStatus {
  state: SessionState;
  open: boolean;
  /** Date du jour à Casablanca, yyyy-MM-dd. */
  date: string;
  /** Heure de Casablanca, HH:mm. */
  time: string;
  holiday: string | null;
  /** Prochaine séance (date) quand le marché est fermé. */
  nextOpen: string | null;
}

const partsFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Casablanca",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Depuis le 20 septembre 2026, l'heure légale est GMT toute l'année, Ramadan compris (décret n° 2.26.530). On l'écrit
 * ici plutôt que de s'en remettre au système : une base de fuseaux antérieure décalerait toute la séance d'une heure.
 */
const GMT_SINCE = Date.UTC(2026, 8, 20, 1);

export function casablancaClock(now: Date): { date: string; minutes: number; time: string } {
  if (now.getTime() >= GMT_SINCE) {
    const iso = now.toISOString();
    return { date: iso.slice(0, 10), minutes: now.getUTCHours() * 60 + now.getUTCMinutes(), time: iso.slice(11, 16) };
  }
  const p = Object.fromEntries(partsFormat.formatToParts(now).map((x) => [x.type, x.value]));
  const hour = Number(p.hour);
  const minute = Number(p.minute);
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: hour * 60 + minute, time: `${p.hour}:${p.minute}` };
}

export const holidayOn = (date: string): string | null => HOLIDAYS[date] ?? LUNAR_2027[date] ?? null;

const weekday = (date: string): number => new Date(`${date}T12:00:00Z`).getUTCDay();
export const isTradingDay = (date: string): boolean => weekday(date) !== 0 && weekday(date) !== 6 && holidayOn(date) === null;

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nextTradingDay(date: string): string {
  let d = addDays(date, 1);
  while (!isTradingDay(d)) d = addDays(d, 1);
  return d;
}

export function sessionAt(now: Date): SessionStatus {
  const { date, minutes, time } = casablancaClock(now);
  const day = weekday(date);
  const holiday = holidayOn(date);
  const base = { date, time, holiday, open: false } as const;
  if (day === 0 || day === 6) return { ...base, state: "weekend", nextOpen: nextTradingDay(date) };
  if (holiday) return { ...base, state: "holiday", nextOpen: nextTradingDay(date) };
  if (minutes < OPEN_MINUTES) return { ...base, state: "preopen", nextOpen: date };
  if (minutes >= CLOSE_MINUTES) return { ...base, state: "closed", nextOpen: nextTradingDay(date) };
  return { ...base, state: "open", open: true, nextOpen: null };
}

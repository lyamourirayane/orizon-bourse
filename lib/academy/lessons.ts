/** Cours de l'Académie, côté serveur : les trois langues ont les mêmes modules et les mêmes réponses. */
import "server-only";
import ar from "@/data/lessons.ar.json";
import en from "@/data/lessons.en.json";
import fr from "@/data/lessons.fr.json";
import type { Lesson, LessonSummary } from "./progress";

const ALL = { fr, en, ar } as unknown as Record<"fr" | "en" | "ar", Lesson[]>;

export const lessonSlugs = (): string[] => ALL.fr.map((l) => l.slug);

export function lessonIn(slug: string): Record<"fr" | "en" | "ar", Lesson> | null {
  const pick = (k: "fr" | "en" | "ar") => ALL[k].find((l) => l.slug === slug);
  const f = pick("fr");
  const e = pick("en");
  const a = pick("ar");
  return f && e && a ? { fr: f, en: e, ar: a } : null;
}

const summary = (l: Lesson): LessonSummary => ({ slug: l.slug, level: l.level, order: l.order, title: l.title, summary: l.summary, questions: l.quiz.length });
export const lessonSummaries = (): Record<"fr" | "en" | "ar", LessonSummary[]> => ({ fr: ALL.fr.map(summary), en: ALL.en.map(summary), ar: ALL.ar.map(summary) });

"use client";

import Link from "next/link";
import { PageHeader, ROW_LINK, Section } from "@/components/layout/page";
import { LEVEL_LABELS, PASS_SCORE, isPassed, isUnlocked, passedCount, type LessonSummary, type Level } from "@/lib/academy/progress";
import { pick, t, type Locale } from "@/lib/i18n";
import { usePrefs } from "@/lib/stores/prefs";
import { cn } from "@/lib/utils";

const LEVEL_NOTES: Record<Level, string> = {
  1: "Le vocabulaire et le fonctionnement du marché.",
  2: "Lire une société et construire un portefeuille.",
  3: "Risque, valorisation et décisions d'investissement.",
};

export function AcademyPage({ lessons }: { lessons: Record<Locale, LessonSummary[]> }) {
  const scores = usePrefs((s) => s.scores);
  const list = pick(lessons);
  const done = passedCount(list, scores);
  return (
    <>
      <PageHeader
        title={t("Apprenez la Bourse, un module à la fois")}
        description={t("{n} modules courts, chacun suivi de 10 questions. Un module est validé à partir de {score} %, et un niveau s'ouvre quand le précédent est terminé.", { n: list.length, score: PASS_SCORE })}
      >
        <div className="mt-8 max-w-md">
          <p className="text-base font-medium">{t("{done} modules validés sur {total}", { done, total: list.length })}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={list.length} aria-valuenow={done} aria-label={t("Progression")}>
            <div className="h-full origin-left bg-brand transition-transform duration-500 rtl:origin-right" style={{ transform: `scaleX(${done / list.length})` }} />
          </div>
        </div>
      </PageHeader>
      {([1, 2, 3] as const).map((level) => {
        const open = isUnlocked(level, list, scores);
        return (
          <Section key={level} title={t("Niveau {level}", { level: t(LEVEL_LABELS[level]).toLowerCase() })} note={open ? t(LEVEL_NOTES[level]) : t("Terminez le niveau précédent pour ouvrir ces modules.")}>
            <ol className="border-t">
              {list
                .filter((l) => l.level === level)
                .map((l) => {
                  const passed = isPassed(scores, l.slug);
                  const body = (
                    <>
                      <span className="min-w-0">
                        <span className={cn("block text-lg font-semibold tracking-tight", !open && "text-muted-foreground")}>{l.title}</span>
                        <span className="mt-1 block text-base text-muted-foreground">{l.summary}</span>
                      </span>
                      <span className={cn("shrink-0 text-base font-medium", passed ? "text-positive" : "text-muted-foreground")}>
                        {!open ? t("Verrouillé") : passed ? t("Validé, {score} %", { score: scores[l.slug] }) : l.slug in scores ? t("À refaire, {score} %", { score: scores[l.slug] }) : t("À lire")}
                      </span>
                    </>
                  );
                  const row = "grid gap-2 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline sm:gap-8";
                  return (
                    <li key={l.slug} className="border-b">
                      {open ? (
                        <Link href={`/academie/${l.slug}`} className={cn(ROW_LINK, row)}>
                          {body}
                        </Link>
                      ) : (
                        <div className={row}>{body}</div>
                      )}
                    </li>
                  );
                })}
            </ol>
          </Section>
        );
      })}
    </>
  );
}

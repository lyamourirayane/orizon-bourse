"use client";

import * as React from "react";
import Link from "next/link";
import { EmptyState, TEXT_LINK } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { LEVEL_LABELS, PASS_SCORE, gradeQuiz, isPassed, isUnlocked, parseLesson, type Lesson, type LessonSummary } from "@/lib/academy/progress";
import { comma, pick, t, type Locale } from "@/lib/i18n";
import { recordScore, usePrefs } from "@/lib/stores/prefs";
import { cn } from "@/lib/utils";

/** Gras « **…** » des cours, sans HTML. */
const rich = (text: string): React.ReactNode => text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i} className="font-semibold">{part}</strong> : part));

export function LessonPage({ lesson: all, lessons }: { lesson: Record<Locale, Lesson>; lessons: Record<Locale, LessonSummary[]> }) {
  const lesson = pick(all);
  const list = pick(lessons);
  const scores = usePrefs((s) => s.scores);
  const back = (
    <p className="mb-6 text-base">
      <Link href="/academie" className={TEXT_LINK}>
        {t("Retour à l'Académie")}
      </Link>
    </p>
  );
  if (!isUnlocked(lesson.level, list, scores)) {
    return (
      <>
        {back}
        <h1 className="font-display mb-6 text-3xl sm:text-4xl">{lesson.title}</h1>
        <EmptyState href="/academie" action={t("Voir les modules ouverts")}>
          {t("Ce module s'ouvre quand le niveau précédent est terminé.")}
        </EmptyState>
      </>
    );
  }
  const next = list.find((l) => l.order === lesson.order + 1);
  return (
    <div className="max-w-3xl">
      {back}
      <h1 className="font-display text-3xl sm:text-4xl">{lesson.title}</h1>
      <p className="mt-3 text-lg text-muted-foreground">{lesson.summary}</p>
      <p className="mt-3 text-sm text-muted-foreground">
        {t("Niveau {level}", { level: t(LEVEL_LABELS[lesson.level]).toLowerCase() })}
        {isPassed(scores, lesson.slug) ? `${comma()}${t("validé avec {score} %", { score: scores[lesson.slug] })}` : ""}
      </p>
      <div className="mt-10 border-t pt-8">
        {parseLesson(lesson.content).map((b, i) =>
          b.kind === "heading" ? (
            <h2 key={i} className="mt-10 mb-3 text-2xl font-semibold tracking-tight first:mt-0">
              {rich(b.text)}
            </h2>
          ) : b.kind === "list" ? (
            <ul key={i} className="my-4 divide-y border-y">
              {b.items.map((x, k) => (
                <li key={k} className="py-3 text-lg">
                  {rich(x)}
                </li>
              ))}
            </ul>
          ) : (
            <p key={i} className="my-4 text-lg">
              {rich(b.text)}
            </p>
          ),
        )}
      </div>
      <Quiz lesson={lesson} next={next} />
    </div>
  );
}

function Quiz({ lesson, next }: { lesson: Lesson; next?: LessonSummary }) {
  const [answers, setAnswers] = React.useState<(number | null)[]>(() => lesson.quiz.map(() => null));
  const [checked, setChecked] = React.useState(false);
  const [missing, setMissing] = React.useState(0);
  const result = React.useRef<HTMLDivElement>(null);
  const grade = gradeQuiz(lesson.quiz, answers);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const first = answers.findIndex((a) => a === null);
    if (first >= 0) {
      setMissing(answers.filter((a) => a === null).length);
      document.getElementById(`q${first}-0`)?.focus();
      return;
    }
    setMissing(0);
    setChecked(true);
    recordScore(lesson.slug, grade.score);
    window.setTimeout(() => result.current?.focus(), 0);
  }
  function retry() {
    setAnswers(lesson.quiz.map(() => null));
    setChecked(false);
    window.setTimeout(() => document.getElementById("q0-0")?.focus(), 0);
  }

  return (
    <form onSubmit={submit} className="mt-14 border-t pt-8" noValidate>
      <h2 className="text-2xl font-semibold tracking-tight">{t("Vérifiez ce que vous avez retenu")}</h2>
      <p className="mt-2 text-lg text-muted-foreground">{t("{n} questions, {score} % de bonnes réponses pour valider. Vous pouvez recommencer autant de fois que nécessaire.", { n: lesson.quiz.length, score: PASS_SCORE })}</p>
      {checked ? (
        <div ref={result} tabIndex={-1} className="mt-6 border-y py-5" role="status">
          <p className={cn("text-xl font-semibold", grade.passed ? "text-positive" : "text-warning")}>
            {grade.passed ? t("Module validé avec {score} %", { score: grade.score }) : t("{score} %, il faut {pass} % pour valider", { score: grade.score, pass: PASS_SCORE })}
          </p>
          <p className="mt-1 text-base text-muted-foreground">{t("{correct} bonnes réponses sur {total}. Les explications sont sous chaque question.", { correct: grade.correct, total: lesson.quiz.length })}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {grade.passed ? (
              <Button asChild>
                <Link href={next ? `/academie/${next.slug}` : "/academie"}>{next ? t("Module suivant") : t("Revenir à l'Académie")}</Link>
              </Button>
            ) : null}
            <Button type="button" variant={grade.passed ? "outline" : "default"} onClick={retry}>
              {t("Refaire le quiz")}
            </Button>
          </div>
        </div>
      ) : null}
      <ol className="mt-6 divide-y border-t">
        {lesson.quiz.map((q, i) => (
          <li key={i} className="py-6">
            <fieldset disabled={checked}>
              <legend className="mb-3 text-lg font-medium">{q.q}</legend>
              <div className="space-y-1">
                {q.options.map((o, k) => {
                  const chosen = answers[i] === k;
                  const right = checked && k === q.answer;
                  const wrong = checked && chosen && k !== q.answer;
                  return (
                    <label key={k} className={cn("-mx-3 flex items-baseline gap-3 rounded-lg px-3 py-2 text-base", !checked && "cursor-pointer hover:bg-subtle", right && "text-positive", wrong && "text-negative")}>
                      <input id={`q${i}-${k}`} type="radio" name={`q${i}`} checked={chosen} onChange={() => setAnswers((a) => a.map((v, j) => (j === i ? k : v)))} className="size-4 shrink-0 translate-y-0.5 accent-[var(--brand)]" />
                      <span className="min-w-0">
                        {o}
                        {right ? <span className="ms-2 font-medium">{t("(bonne réponse)")}</span> : null}
                        {wrong ? <span className="ms-2 font-medium">{t("(votre réponse)")}</span> : null}
                      </span>
                    </label>
                  );
                })}
              </div>
              {checked ? <p className="mt-3 text-base text-muted-foreground">{q.explanation}</p> : null}
            </fieldset>
          </li>
        ))}
      </ol>
      {checked ? null : (
        <div className="border-t pt-6">
          {missing > 0 ? (
            <p role="alert" className="mb-4 text-base text-negative">
              {t("Répondez à toutes les questions : il en reste {n}.", { n: missing })}
            </p>
          ) : null}
          <Button type="submit" size="lg">
            {t("Corriger mes réponses")}
          </Button>
        </div>
      )}
    </form>
  );
}

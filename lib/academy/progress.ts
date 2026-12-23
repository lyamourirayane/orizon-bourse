/** Progression de l'Académie : un niveau s'ouvre quand tous les modules du précédent sont validés. */
export const PASS_SCORE = 80;
export type Level = 1 | 2 | 3;
export const LEVEL_LABELS: Record<Level, string> = { 1: "Débutant", 2: "Intermédiaire", 3: "Avancé" };

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  explanation: string;
}
export interface Lesson {
  slug: string;
  level: Level;
  order: number;
  title: string;
  summary: string;
  content: string;
  quiz: QuizQuestion[];
}
/** Ce que la liste a besoin de connaître : ni le cours, ni les réponses. */
export type LessonSummary = Omit<Lesson, "content" | "quiz"> & { questions: number };

/** Meilleur score par module, en pourcentage. */
export type Scores = Record<string, number>;

export const isPassed = (scores: Scores, slug: string): boolean => (scores[slug] ?? 0) >= PASS_SCORE;

export function isUnlocked(level: Level, lessons: Pick<LessonSummary, "slug" | "level">[], scores: Scores): boolean {
  return lessons.filter((l) => l.level < level).every((l) => isPassed(scores, l.slug));
}
export const passedCount = (lessons: Pick<LessonSummary, "slug">[], scores: Scores): number => lessons.filter((l) => isPassed(scores, l.slug)).length;

export function nextLesson<T extends Pick<LessonSummary, "slug" | "order">>(lessons: T[], scores: Scores): T | null {
  return [...lessons].sort((a, b) => a.order - b.order).find((l) => !isPassed(scores, l.slug)) ?? null;
}

export function gradeQuiz(quiz: QuizQuestion[], answers: (number | null)[]): { correct: number; score: number; passed: boolean } {
  const correct = quiz.filter((q, i) => answers[i] === q.answer).length;
  const score = quiz.length ? Math.round((correct / quiz.length) * 100) : 0;
  return { correct, score, passed: score >= PASS_SCORE };
}

export type Block = { kind: "heading"; text: string } | { kind: "list"; items: string[] } | { kind: "para"; text: string };

/** Markdown minimal des cours : titres « ## », listes « - », paragraphes. */
export function parseLesson(content: string): Block[] {
  const blocks: Block[] = [];
  let paraOpen = false;
  for (const raw of content.split("\n")) {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    if (!line) {
      paraOpen = false;
    } else if (line.startsWith("## ")) {
      blocks.push({ kind: "heading", text: line.slice(3).trim() });
      paraOpen = false;
    } else if (line.startsWith("- ")) {
      // Une ligne vide entre deux puces ne coupe pas la liste : le cours les espace ainsi.
      if (last?.kind === "list") last.items.push(line.slice(2).trim());
      else blocks.push({ kind: "list", items: [line.slice(2).trim()] });
      paraOpen = false;
    } else if (paraOpen && last?.kind === "para") {
      last.text += ` ${line}`;
    } else {
      blocks.push({ kind: "para", text: line });
      paraOpen = true;
    }
  }
  return blocks;
}

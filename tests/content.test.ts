import { describe, expect, it } from "vitest";
import { lessonIn, lessonSlugs, lessonSummaries } from "@/lib/academy/lessons";
import { gradeQuiz, isUnlocked, nextLesson, parseLesson } from "@/lib/academy/progress";
import { extractKeywords, parseKeywordId } from "@/lib/news/keywords";
import { cleanText, mergeItems, parseAlphabourse, parseBoursenews, parseFrenchDate, parseLeboursier } from "@/lib/news/sources";
import { mergeScores } from "@/lib/stores/prefs";

describe("Académie", () => {
  const lessons = lessonSummaries().fr;
  it("14 modules, mêmes questions et mêmes réponses dans les trois langues", () => {
    expect(lessonSlugs()).toHaveLength(14);
    for (const slug of lessonSlugs()) {
      const { fr, en, ar } = lessonIn(slug)!;
      expect(fr.quiz).toHaveLength(10);
      expect(en.quiz.map((q) => q.answer)).toEqual(fr.quiz.map((q) => q.answer));
      expect(ar.quiz.map((q) => q.answer)).toEqual(fr.quiz.map((q) => q.answer));
      for (const l of [fr, en, ar]) {
        expect(l.quiz.every((q) => q.options.length >= 2 && q.options[q.answer] && q.explanation)).toBe(true);
        expect(parseLesson(l.content).length).toBeGreaterThan(3);
        // Aucune marque de mise en forme ne reste visible.
        expect(parseLesson(l.content).flatMap((b) => (b.kind === "list" ? b.items : [b.text])).filter((x) => /^[#>*-]\s|`|\]\(/.test(x) || (x.match(/\*\*/g)?.length ?? 0) % 2)).toEqual([]);
      }
    }
  });
  it("les réponses ne suivent pas toutes la même position", () => {
    expect(new Set(lessonSlugs().flatMap((s) => lessonIn(s)!.fr.quiz.map((q) => q.answer))).size).toBeGreaterThan(2);
  });
  it("un niveau s'ouvre quand le précédent est validé à 80 %", () => {
    const first = lessons.filter((l) => l.level === 1);
    const scores = Object.fromEntries(first.map((l) => [l.slug, 80]));
    expect(isUnlocked(2, lessons, {})).toBe(false);
    expect(isUnlocked(2, lessons, scores)).toBe(true);
    expect(isUnlocked(2, lessons, { ...scores, [first[0].slug]: 70 })).toBe(false);
    expect(nextLesson(lessons, scores)!.level).toBe(2);
    expect(gradeQuiz(lessonIn(first[0].slug)!.fr.quiz, Array(10).fill(null))).toEqual({ correct: 0, score: 0, passed: false });
    expect(mergeScores({ a: 90 }, { a: 40, b: 10 })).toEqual({ a: 90, b: 10 });
  });
});

describe("actualités", () => {
  it("Boursenews", () => {
    const [i] = parseBoursenews(`<h3><a href="/article/marches/atw-resultats" class="x">Attijariwafa : r&eacute;sultats <span>Vendredi 11 Septembre 2026</span></a></h3><p>Le <b>RNPG</b> progresse.</p>`);
    expect(i).toMatchObject({ id: "atw-resultats", title: "Attijariwafa : résultats", excerpt: "Le RNPG progresse.", publishedAt: "2026-09-11T12:00:00.000Z", url: "https://www.boursenews.ma/article/marches/atw-resultats" });
  });
  it("AlphaBourse et Le Boursier", () => {
    const a = parseAlphabourse(`<div class="article "> <a href="/fr/actualite/titre-0123456789abc"></a><h3><a href="#">Le MASI recule</a></h3><p>Extrait</p><ul class="date_tag"><li><span>2 août 2026</span></li></ul></div>`);
    expect(a[0]).toMatchObject({ id: "alphabourse-0123456789abc", publishedAt: "2026-08-02T12:00:00.000Z" });
    const l = parseLeboursier(`<a href="https://medias24.com/2026/12/20/akdital-ouvre-123456/">Akdital ouvre une clinique</a><a href="/2026/12/20/akdital-ouvre-123456/"><img></a>`);
    expect(l).toHaveLength(1);
    expect(mergeItems([...l, ...l, ...a]).map((x) => x.id)).toEqual(["leboursier-123456", "alphabourse-0123456789abc"]);
  });
  it("aucun HTML de tiers ne passe, une date impossible devient null", () => {
    expect(cleanText(`<script>x</script>&lt;b&gt; a &#x27;b&#39; &inconnu;`)).toBe("x <b> a 'b' &inconnu;");
    expect(parseFrenchDate("40 mars 2026")).toBeNull();
    expect(parseBoursenews("<html>panne</html>")).toEqual([]);
  });
  it("mots-clés : sociétés et thèmes, six au plus", () => {
    const k = extractKeywords("Akdital : résultats en hausse et dividende relevé", "Attijariwafa bank et Maroc Telecom progressent, le taux directeur inchangé, l'inflation recule");
    expect(k).toContain("c:AKT");
    expect(k.length).toBeLessThanOrEqual(6);
    expect(k.every((x) => parseKeywordId(x))).toBe(true);
    expect(parseKeywordId("c:ZZZZ")).toBeNull();
  });
  it("Jet Energy et Jet Contractors ne se confondent pas", () => {
    const codes = (title: string) => extractKeywords(title, "").filter((k) => k.startsWith("c:"));
    expect(codes("Jet Energy signe un contrat")).toEqual(["c:NRJ"]);
    expect(codes("JET ENERGY SIGNE UN CONTRAT")).toEqual(["c:NRJ"]);
    expect(codes("Jet Contractors signe un contrat")).toEqual(["c:JET"]);
    expect(codes("Laprophan publie ses comptes")).toEqual(["c:LPH"]);
  });
});

import { afterEach, describe, expect, it } from "vitest";
import { setCurrentLocale, t, tn } from "@/lib/i18n";
import { DICT } from "@/lib/i18n/dict";
import { formatChange, formatMAD, formatMultiple, formatPercent, parseAmount } from "@/lib/format";
import { usedKeys } from "./i18n-keys";

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("traductions", () => {
  const used = usedKeys();
  it("chaque phrase du code existe en anglais et en arabe", () => {
    expect([...used].filter(([k]) => !(k in DICT))).toEqual([]);
  });
  it("aucune traduction n'est orpheline", () => {
    expect(Object.keys(DICT).filter((k) => !used.has(k))).toEqual([]);
  });
  it("les variables sont les mêmes ; seul un singulier peut omettre {n}", () => {
    const broken = Object.entries(DICT).filter(([fr, [en, ar]]) => vars(en).join() !== vars(fr).join() || (vars(ar).join() !== vars(fr).join() && !(vars(ar).length === 0 && vars(fr).join() === "n")));
    expect(broken).toEqual([]);
  });
  it("l'arabe est en arabe, l'anglais n'est pas resté en français", () => {
    expect(Object.entries(DICT).filter(([, [en, ar]]) => !en.trim() || !/[\u0600-\u06ff]/.test(ar))).toEqual([]);
    expect(Object.entries(DICT).filter(([, [en]]) => /[éèàùçêôî]/i.test(en))).toEqual([]);
  });
  it("aucun mot banni ni emphase vide", () => {
    const banned = /\b(simple|seamless|effortless|powerful|révolutionnaire|puissant|sans effort)\b|!|✨|→|·|•/i;
    expect(Object.entries(DICT).flatMap(([fr, [en, ar]]) => [fr, en, ar]).filter((s) => banned.test(s))).toEqual([]);
  });
});

describe("t, tn et formats", () => {
  afterEach(() => setCurrentLocale("fr"));
  it("pluriel : zéro est singulier en français, pluriel en anglais", () => {
    expect(tn(0, "{n} action", "{n} actions")).toBe("0 action");
    setCurrentLocale("en");
    expect(tn(0, "{n} action", "{n} actions")).toBe("0 shares");
    expect(t("Clé absente {x}", { x: 1 })).toBe("Clé absente 1");
  });
  it("les montants suivent la langue, isolés en arabe", () => {
    expect(formatMAD(12500)).toBe("12\u202f500,00\u00a0MAD");
    expect(formatChange(-1.25)).toBe("−1,25\u00a0%");
    expect(formatChange(null)).toBe("—");
    setCurrentLocale("en");
    expect(formatMAD(12500)).toBe("12,500.00\u00a0MAD");
    expect(formatPercent(0.15, { decimals: 0 })).toBe("15%");
    setCurrentLocale("ar");
    expect(formatMAD(12500)).toBe("\u206612,500.00\u00a0MAD\u2069");
    expect(formatMultiple(12.34)).toBe("\u206612.3x\u2069");
  });
  it("lit les saisies françaises et anglaises", () => {
    expect(parseAmount("12 500,50", "fr")).toBe(12500.5);
    expect(parseAmount("1,500", "en")).toBe(1500);
    expect(parseAmount("abc")).toBeNull();
  });
});

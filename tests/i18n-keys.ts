/** Relève dans le code toutes les phrases passées à t() et tn(), et les libellés traduits à l'affichage. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { NAV } from "@/components/layout/nav";
import { LEVEL_LABELS } from "@/lib/academy/progress";
import { STRENGTH_LABELS } from "@/lib/auth/password";
import { ERROR_TEXTS } from "@/lib/client/api";
import { MODE_LABELS, SECTOR_LABELS } from "@/lib/market/companies";
import { HOLIDAYS, LUNAR_2027 } from "@/lib/market/session";
import { THEME_LABELS } from "@/lib/news/labels";
import { RISK_PROFILES } from "@/lib/simulators";

const ROOT = join(__dirname, "..");
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) && !path.endsWith("dict.ts") ? [path] : [];
  });

/** Propriétés de composants et de constantes que le code passe à t() plus loin. */
const TRANSLATED = new Set(["label", "short", "title", "note", "name", "body", "cta"]);
const NOT_TEXT = /^[a-z0-9-]+$|^(MASI|MASI 20|FR|EN|AR|Français|English|العربية|Boursenews|AlphaBourse|Le Boursier \(Medias24\)|N)$/;
const LABEL_FILES = /market-page|macro-page|home-page|metrics|segmented|order-form|account-gate|map-page/;

export function usedKeys(): Map<string, string> {
  const keys = new Map<string, string>();
  for (const file of ["app", "components", "lib"].flatMap((d) => files(join(ROOT, d)))) {
    const short = file.slice(ROOT.length + 1);
    const sf = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const add = (n: ts.Node | undefined, loose = false): void => {
      if (!n) return;
      if (ts.isStringLiteralLike(n)) {
        if (n.text.trim() && !(loose && NOT_TEXT.test(n.text))) keys.set(n.text, short);
      } else if (ts.isConditionalExpression(n)) [n.whenTrue, n.whenFalse].forEach((x) => add(x, loose));
    };
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const callee = node.expression.getText(sf);
        if (callee === "t") add(node.arguments[0]);
        if (callee === "tn") [node.arguments[1], node.arguments[2]].forEach((x) => add(x));
        // Une valeur du dictionnaire des erreurs de champ, traduite par <Field>.
        if (callee === "setError") add(node.arguments[0]);
      }
      if (ts.isPropertyAssignment(node) && LABEL_FILES.test(short) && TRANSLATED.has(node.name.getText(sf))) add(node.initializer, true);
      if (ts.isJsxAttribute(node) && node.name.getText(sf) === "label" && node.initializer && ts.isStringLiteral(node.initializer)) add(node.initializer, true);
      // Messages de validation : « next.qty = "…" » ou « email: ok ? undefined : "…" ».
      if (ts.isStringLiteral(node) && /^(Indiquez|Choisissez|Le nom doit|La date de fin)/.test(node.text)) add(node);
      if (ts.isVariableDeclaration(node) && ["LEVEL_NOTES", "ROLES"].includes(node.name.getText(sf)) && node.initializer && ts.isObjectLiteralExpression(node.initializer)) {
        for (const p of node.initializer.properties) if (ts.isPropertyAssignment(p)) add(p.initializer);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  // Métriques : ["Libellé", valeur, "genre"].
  for (const m of readFileSync(join(ROOT, "lib/market/metrics.ts"), "utf8").matchAll(/^\s+\["([^"]+)",/gm)) keys.set(m[1], "lib/market/metrics.ts");
  const constants: [string, string[]][] = [
    ["nav", NAV.flatMap((n) => [n.label, n.short])],
    ["levels", Object.values(LEVEL_LABELS)],
    ["password", Object.values(STRENGTH_LABELS).filter(Boolean)],
    ["errors", Object.values(ERROR_TEXTS)],
    ["market", [...Object.values(MODE_LABELS), ...Object.values(SECTOR_LABELS)]],
    ["holidays", [...Object.values(HOLIDAYS), ...Object.values(LUNAR_2027)]],
    ["themes", Object.values(THEME_LABELS)],
    ["profiles", RISK_PROFILES.map((p) => p.label)],
  ];
  for (const [from, list] of constants) for (const k of list) keys.set(k, from);
  return keys;
}

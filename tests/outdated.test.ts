import { describe, expect, it } from "vitest";
import { isOutdated } from "@/lib/stores/market";

describe("cours trop anciens pour exécuter un ordre", () => {
  const now = new Date("2026-12-28T09:30:05Z");
  it("un relevé récent est utilisable", () => expect(isOutdated({ stale: false, asOf: "2026-12-28T09:25:00Z" }, now)).toBe(false));
  it("un onglet resté ouvert depuis vendredi ne l'est pas", () => expect(isOutdated({ stale: false, asOf: "2026-12-25T15:30:00Z" }, now)).toBe(true));
  it("une source en panne ou muette non plus", () => {
    expect(isOutdated({ stale: true, asOf: "2026-12-28T09:30:00Z" }, now)).toBe(true);
    expect(isOutdated({ stale: false, asOf: null }, now)).toBe(true);
  });
});

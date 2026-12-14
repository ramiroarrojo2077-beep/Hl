import { describe, expect, it } from "vitest";
import { buildScenario } from "../src/scenario/templates";
import { applyPatch } from "../src/protocol/patch";
import { interpretEditLocal } from "../src/interpreter/edits";
import { untraceableNumbers, numbersIn } from "../src/interpreter/claude";
import type { OrbitalModel, ScenarioSpec } from "../src/protocol/schema";

const base = () => buildScenario({ template: "collision", entities: ["moon", "earth"], knobs: {}, question: "¿Qué pasaría si la Luna chocara contra la Tierra?" });
const orb = (s: ScenarioSpec) => s.model as OrbitalModel;
const moon = (s: ScenarioSpec) => orb(s).bodies.find((b) => b.id === "moon")!;

function edit(text: string, spec = base()) {
  const e = interpretEditLocal(text, spec);
  expect(e.ok, `${text}: ${e.reason}`).toBe(true);
  const r = applyPatch(spec, e.ops, text);
  expect(r.ok, `${text}: ${r.errors?.join("; ")}`).toBe(true);
  return { spec, next: r.spec! };
}

describe("natural-language edits (brief examples)", () => {
  it("Duplicá la masa de la Luna", () => {
    const { spec, next } = edit("Duplicá la masa de la Luna");
    expect(moon(next).mass / moon(spec).mass).toBeCloseTo(2, 12);
    expect(next.variantOf).toBe(spec.id);
    expect(next.assumptions.some((a) => a.startsWith("Modificación"))).toBe(true);
  });
  it("Hacé que la Luna empiece más cerca", () => {
    const { spec, next } = edit("Hacé que la Luna empiece más cerca");
    const d0 = (moon(spec).initial as { distance: number }).distance;
    const d1 = (moon(next).initial as { distance: number }).distance;
    expect(d1).toBeLessThan(d0);
  });
  it("Agregá otro satélite", () => {
    const { spec, next } = edit("Agregá otro satélite");
    expect(orb(next).bodies.length).toBe(orb(spec).bodies.length + 1);
  });
  it("Mostrame qué pasa si el impacto ocurre a otra velocidad", () => {
    const { spec, next } = edit("Mostrame qué pasa si el impacto ocurre a 20 km/s");
    const v = (moon(next).initial as { speed: number }).speed;
    expect(v).toBeCloseTo(20_000, 6);
    expect(v).not.toBe((moon(spec).initial as { speed: number }).speed);
  });
  it("rejects nonsense without inventing ops", () => {
    const e = interpretEditLocal("contame un chiste", base());
    expect(e.ok).toBe(false);
  });
  it("invalid patch values are rejected by validation", () => {
    const r = applyPatch(base(), [{ op: "set-body", body: "moon", field: "mass", value: -5 }]);
    expect(r.ok).toBe(false);
  });
});

describe("explanation number traceability", () => {
  it("extracts numbers in Spanish formats", () => {
    expect(numbersIn("La velocidad fue 9,87 km/s y la energía 3,5 × 10³⁰ J")).toEqual(expect.arrayContaining([9.87, 3.5e30]));
  });
  it("flags numbers that were not computed", () => {
    const allowed = [9871, 3.53e30, 515000];
    expect(untraceableNumbers("Impactó a 9,87 km/s liberando 3,5 × 10³⁰ J.", allowed)).toEqual([]);
    expect(untraceableNumbers("Impactó a 14 km/s.", allowed)).toEqual([14]);
  });
});

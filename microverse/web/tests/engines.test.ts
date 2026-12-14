import { describe, expect, it } from "vitest";
import { C, LIGHT_YEAR, YEAR } from "../src/core/constants";
import { hyperbolic, lorentz, properTimeForDistance, runRelativity } from "../src/engines/relativity";
import { runRotation } from "../src/engines/rotation";
import { runThermo } from "../src/engines/thermo";
import { ballistic, runColony } from "../src/engines/colony";
import { buildScenario } from "../src/scenario/templates";
import type { ColonyModel, RelativityModel, RotationModel, ScenarioSpec, ThermoModel } from "../src/protocol/schema";

const res = (out: { results: { key: string; value: number }[] }, k: string) => {
  const r = out.results.find((x) => x.key === k);
  if (!r) throw new Error("missing result " + k);
  return r.value;
};

describe("relativity", () => {
  it("lorentz factor reference values", () => {
    expect(lorentz(0.6)).toBeCloseTo(1.25, 12);
    expect(lorentz(0.8)).toBeCloseTo(5 / 3, 12);
  });
  it("hyperbolic motion: 1 g for 1 year of proper time (textbook values)", () => {
    const h = hyperbolic(9.80665, YEAR);
    // Baez "relativistic rocket": after 1 y proper time at 1 g, t ≈ 1.19 y, d ≈ 0.56 ly, v ≈ 0.77c
    expect(h.t / YEAR).toBeCloseTo(1.19, 2);
    expect(h.x / LIGHT_YEAR).toBeCloseTo(0.56, 2);
    expect(h.beta).toBeCloseTo(0.77, 2);
    // invariant: (ct)^2 - (x + c^2/a)^2 = -(c^2/a)^2
    const k = (C * C) / 9.80665;
    expect(((C * h.t) ** 2 - (h.x + k) ** 2) / (k * k)).toBeCloseTo(-1, 9);
    expect(properTimeForDistance(9.80665, h.x)).toBeCloseTo(YEAR, -2);
  });
  it("cruise to Proxima at 0.9c from the template", () => {
    const spec = buildScenario({ template: "relativistic-travel", entities: [], knobs: { beta: 0.9, distanceLy: 4.2465 }, question: "q" }) as ScenarioSpec & { model: RelativityModel };
    const out = runRelativity(spec);
    const T = res(out, "T"), tau = res(out, "tau");
    expect(T / YEAR).toBeCloseTo(4.2465 / 0.9, 2);
    expect(tau).toBeCloseTo(T / lorentz(0.9), 0);
    expect(out.frameTimes.length).toBeGreaterThan(100);
  });
  it("accelerate-flip arrives at rest and covers the distance", () => {
    const spec = buildScenario({ template: "relativistic-travel", entities: [], knobs: { profile: "accelerate-flip", properAccelerationG: 1, distanceLy: 4.2465 }, question: "q" }) as ScenarioSpec & { model: RelativityModel };
    const out = runRelativity(spec);
    const pos = out.series.find((s) => s.key === "position")!.values;
    const beta = out.series.find((s) => s.key === "beta")!.values;
    expect(pos[pos.length - 1] / spec.model.distance).toBeCloseTo(1, 6);
    expect(beta[beta.length - 1]).toBeLessThan(1e-6);
    // known: ~3.6 y on board, ~5.9 y on Earth for Proxima at 1 g with flip
    expect(res(out, "tau") / YEAR).toBeCloseTo(3.55, 1);
    expect(res(out, "T") / YEAR).toBeCloseTo(5.9, 1);
  });
});

describe("rotation", () => {
  const spec = buildScenario({ template: "stop-rotation", entities: ["earth"], knobs: {}, question: "q" }) as ScenarioSpec & { model: RotationModel };
  const out = runRotation(spec);
  it("rotational energy and equatorial speed match references", () => {
    expect(res(out, "erot")).toBeGreaterThan(2.0e29);
    expect(res(out, "erot")).toBeLessThan(2.3e29); // 2.14e29 J
    expect(res(out, "veq")).toBeCloseTo(464.6, 0); // mean radius; 465.1 with equatorial radius
  });
  it("winds decay with the friction time-scale", () => {
    const w = out.series.find((s) => s.key === "wind0")!.values;
    expect(w[1]).toBeGreaterThan(400);
    const i = out.frameTimes.findIndex((t) => t >= spec.model.atmosphereDragTimescale);
    expect(w[i] / 465.1).toBeCloseTo(Math.exp(-1), 1);
  });
  it("oceans move to the poles (static centrifugal potential)", () => {
    // ΔΦ/g = ω²R²/2g ≈ 11 km between equator and pole
    expect(res(out, "seaPole") - res(out, "seaEq")).toBeCloseTo(11_000, -3);
    expect(res(out, "seaEq")).toBeLessThan(-3000);
  });
});

describe("thermo", () => {
  it("two-layer albedo reproduces today's 0.30", async () => {
    const { planetaryAlbedo } = await import("../src/engines/thermo");
    expect(planetaryAlbedo(15, 0.6, 0.06)).toBeCloseTo(0.3, 2);
  });
  const spec = buildScenario({ template: "freeze-oceans", entities: [], knobs: {}, question: "q" }) as ScenarioSpec & { model: ThermoModel };
  const out = runThermo(spec);
  it("energy to freeze the oceans", () => {
    // ~1.335e21 kg × (334 kJ + 3.99 kJ/K × 5.35 K) ≈ 4.7e26 J
    expect(res(out, "E")).toBeGreaterThan(4.3e26);
    expect(res(out, "E")).toBeLessThan(5.0e26);
  });
  it("ice-albedo feedback keeps a snowball", () => {
    // snowball equilibrium in energy-balance models: about -40 °C
    expect(res(out, "Tfinal") - 273.15).toBeLessThan(-30);
    expect(res(out, "Tfinal") - 273.15).toBeGreaterThan(-55);
    const T = out.series.find((s) => s.key === "T")!.values;
    expect(Math.abs(T[T.length - 1] - T[T.length - 20])).toBeLessThan(0.5); // reached a steady state
  });
});

describe("colony", () => {
  it("ballistic without drag matches the analytic range", () => {
    const t = ballistic(20, 45, 9.81, 0, 0.43, 0.22);
    expect(t.range).toBeCloseTo((20 * 20) / 9.81, 1);
  });
  it("Mars: lower gravity, longer throw, crushed-dome check", () => {
    const spec = buildScenario({ template: "colony", entities: ["mars"], knobs: {}, question: "q" }) as ScenarioSpec & { model: ColonyModel };
    const out = runColony(spec);
    expect(res(out, "g")).toBeCloseTo(3.72, 1);
    expect(res(out, "range")).toBeGreaterThan(80);
    expect(res(out, "dP")).toBeGreaterThan(0);
  });
});

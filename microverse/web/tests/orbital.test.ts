import { describe, expect, it } from "vitest";
import { orbitalSpec, noop, never } from "./helpers";
import { runOrbital } from "../src/engines/orbital/engine";
import { G, DAY } from "../src/core/constants";
import { elementsToState, solveKepler } from "../src/scenario/resolve";
import type { BodySpec } from "../src/protocol/schema";

const earth = (extra: Partial<BodySpec> = {}): BodySpec =>
  ({ id: "earth", name: "Tierra", kind: "planet", composition: "rocky", mass: 5.97217e24, radius: 6.371e6, rotationPeriod: 86164, axialTilt: 23.44, appearance: "earth", catalogId: "earth", initial: { type: "origin" }, ...extra }) as BodySpec;
const moon = (initial: BodySpec["initial"], extra: Partial<BodySpec> = {}): BodySpec =>
  ({ id: "moon", name: "Luna", kind: "moon", composition: "rocky", mass: 7.342e22, radius: 1.7374e6, rotationPeriod: 2.36e6, axialTilt: 6.68, appearance: "moon", catalogId: "moon", initial, ...extra }) as BodySpec;

describe("Kepler utilities", () => {
  it("solves Kepler's equation", () => {
    for (const e of [0, 0.1, 0.5, 0.9]) {
      for (const M of [0.1, 1, 3, 5]) {
        const E = solveKepler(M, e);
        expect(E - e * Math.sin(E)).toBeCloseTo(M, 12);
      }
    }
  });
  it("orbital elements satisfy vis-viva", () => {
    const mu = 3.986e14;
    const a = 4e8, e = 0.3;
    const { r, v } = elementsToState(mu, a, e, 10, 20, 30, 77);
    const rm = Math.hypot(...r), v2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
    expect(v2).toBeCloseTo(mu * (2 / rm - 1 / a), 0);
    expect(Math.abs(v2 / (mu * (2 / rm - 1 / a)) - 1)).toBeLessThan(1e-12);
  });
});

describe("two-body orbits (reference: Kepler's third law)", () => {
  for (const integrator of ["dopri5", "rk4", "leapfrog"] as const) {
    it(`${integrator}: circular lunar orbit returns to start after one period, energy conserved`, () => {
      const mu = G * (5.97217e24 + 7.342e22);
      const a = 3.844e8;
      const P = 2 * Math.PI * Math.sqrt(a ** 3 / mu);
      const spec = orbitalSpec({
        bodies: [earth(), moon({ type: "orbit", primary: "earth", a, e: 0, i: 0, node: 0, peri: 0, meanAnomaly: 0 })],
        duration: P,
        integrator,
        timestep: 300,
        tolerance: 1e-11,
        collisions: "none",
        rocheDisruption: false,
      });
      const out = runOrbital(spec, noop, never);
      const sep = out.series.find((s) => s.key === "separation")!.values;
      // circular orbit: separation constant
      for (const s of sep) expect(Math.abs(s / a - 1)).toBeLessThan(1e-5);
      // back at the start after one period (relative position)
      const e = out.bodies[0].pos, m = out.bodies[1].pos, F = out.frameTimes.length - 1;
      const r0 = [m[0] - e[0], m[1] - e[1], m[2] - e[2]];
      const r1 = [m[3 * F] - e[3 * F], m[3 * F + 1] - e[3 * F + 1], m[3 * F + 2] - e[3 * F + 2]];
      const err = Math.hypot(r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]) / a;
      expect(err).toBeLessThan(integrator === "leapfrog" ? 2e-4 : 1e-6);
      expect(out.diagnostics.energyDriftRel!).toBeLessThan(integrator === "leapfrog" ? 1e-6 : 1e-8);
      expect(out.diagnostics.momentumDriftRel!).toBeLessThan(1e-9);
    });
  }

  it("leapfrog keeps energy bounded over 100 eccentric orbits (symplectic)", () => {
    const a = 3.844e8;
    const mu = G * (5.97217e24 + 7.342e22);
    const P = 2 * Math.PI * Math.sqrt(a ** 3 / mu);
    const spec = orbitalSpec({
      bodies: [earth(), moon({ type: "orbit", primary: "earth", a, e: 0.5, i: 0, node: 0, peri: 0, meanAnomaly: 0 })],
      duration: 100 * P, integrator: "leapfrog", timestep: 600, collisions: "none", rocheDisruption: false,
    }, { complexity: "basic" });
    const out = runOrbital(spec, noop, never);
    const err = out.series.find((s) => s.key === "energyError")!.values;
    let maxErr = 0;
    for (const x of err) maxErr = Math.max(maxErr, Math.abs(x));
    expect(maxErr).toBeLessThan(5e-4);
  });
});

describe("radial infall and collision (reference: analytic free-fall time)", () => {
  it("Moon released at rest hits Earth at the analytic time and speed", () => {
    const d0 = 3.844e8;
    const spec = orbitalSpec({
      bodies: [earth(), moon({ type: "approach", target: "earth", distance: d0, speed: 0, impactParameter: 0, lon: 0, lat: 0 })],
      duration: 10 * DAY, tolerance: 1e-11, frameCenter: "earth", afterImpact: 3600,
    });
    const out = runOrbital(spec, noop, never);
    const mu = G * (5.97217e24 + 7.342e22);
    const rc = 6.371e6 + 1.7374e6;
    const x = rc / d0;
    const tAnalytic = Math.sqrt(d0 ** 3 / (2 * mu)) * (Math.sqrt(x * (1 - x)) + Math.acos(Math.sqrt(x)));
    const vAnalytic = Math.sqrt(2 * mu * (1 / rc - 1 / d0));
    const tImp = out.results.find((r) => r.key === "tImpact")!.value;
    const vImp = out.results.find((r) => r.key === "vImpact")!.value;
    expect(Math.abs(tImp / tAnalytic - 1)).toBeLessThan(1e-6);
    expect(Math.abs(vImp / vAnalytic - 1)).toBeLessThan(1e-6);
    expect(out.events.some((e) => e.kind === "roche")).toBe(true);
    expect(out.events.some((e) => e.kind === "collision")).toBe(true);
    // merge regime: v_imp < mutual escape speed
    expect(out.results.find((r) => r.key === "regime")!.display).toMatch(/Fusión/);
  });

  it("conserves total momentum through the collision (bodies + debris)", () => {
    const spec = orbitalSpec({
      bodies: [earth(), moon({ type: "approach", target: "earth", distance: 5e7, speed: 3000, impactParameter: 0.5, lon: 30, lat: 10 })],
      duration: 5 * DAY, frameCenter: "earth", afterImpact: 600,
    });
    const out = runOrbital(spec, noop, never);
    const imp = (out.extra as any).impacts[0];
    expect(imp).toBeTruthy();
    // momentum check at the frame right after the impact
    const fAfter = out.frameTimes.findIndex((t) => t >= imp.t);
    let px = 0, py = 0, pz = 0;
    for (const b of out.bodies) {
      const m = b.mass[fAfter];
      if (!m) continue;
      px += m * b.vel[3 * fAfter]; py += m * b.vel[3 * fAfter + 1]; pz += m * b.vel[3 * fAfter + 2];
    }
    // debris momentum is not stored per frame; total massive momentum should differ from 0 by at most the debris share
    const scaleP = 7.342e22 * 9000;
    const debrisMass = out.results.find((r) => r.key === "debris")!.value;
    expect(Math.hypot(px, py, pz) / scaleP).toBeLessThan((debrisMass / 7.342e22) * 3 + 1e-6);
  });

  it("is deterministic for the same seed", () => {
    const mk = () => orbitalSpec({
      bodies: [earth(), moon({ type: "approach", target: "earth", distance: 3e7, speed: 2000, impactParameter: 0.3, lon: 0, lat: 0 })],
      duration: 3 * DAY, frameCenter: "earth", afterImpact: 1800,
    });
    const a = runOrbital(mk(), noop, never);
    const b = runOrbital(mk(), noop, never);
    expect(a.frameTimes.length).toBe(b.frameTimes.length);
    expect(Array.from(a.bodies[0].pos)).toEqual(Array.from(b.bodies[0].pos));
    expect(Array.from(a.particles!.pos.slice(0, 3000))).toEqual(Array.from(b.particles!.pos.slice(0, 3000)));
  });
});

describe("gravity switched off", () => {
  it("bodies move in straight lines at constant velocity after G = 0", () => {
    const spec = orbitalSpec({
      bodies: [earth(), moon({ type: "orbit", primary: "earth", a: 3.844e8, e: 0, i: 0, node: 0, peri: 0, meanAnomaly: 0 })],
      duration: 2 * DAY, gravityOff: { at: 0.5 * DAY }, collisions: "none",
    });
    const out = runOrbital(spec, noop, never);
    const m = out.bodies[1];
    const F = out.frameTimes.length;
    const f1 = out.frameTimes.findIndex((t) => t >= 0.6 * DAY);
    for (let f = f1; f < F; f++) {
      expect(m.vel[3 * f]).toBeCloseTo(m.vel[3 * f1], 6);
      expect(m.vel[3 * f + 1]).toBeCloseTo(m.vel[3 * f1 + 1], 6);
    }
  });
});

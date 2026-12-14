/**
 * ORBITAL ENGINE — gravitational N-body dynamics with collisions, Roche disruption and debris.
 *
 * Computes (exact Newtonian gravity, numerical integration with error control):
 *   trajectories, closest approaches, contact time/velocity/angle, energy & momentum bookkeeping,
 *   ballistic evolution of debris in the field of the massive bodies.
 * Approximates (explicit scaling laws, see impact.ts): collision outcome, ejecta mass and
 *   speeds, heating, tidal disruption time.
 * Does not model: hydrodynamics/deformation, debris self-gravity, radiation, relativity.
 */
import { DAY, G, HOUR } from "../../core/constants";
import { add, cross, dot, norm, normalize, scale, sub, type V3, perpendicular } from "../../core/vec";
import { Rng } from "../../core/rng";
import { fmtDistance, fmtDuration, fmtEnergy, fmtNum, fmtSpeed, art } from "../../core/format";
import type { OrbitalModel, ScenarioSpec } from "../../protocol/schema";
import { resolveBodies, spinAxis } from "../../scenario/resolve";
import { Dopri5, RK4, leapfrogStep, type Deriv } from "./integrators";
import { computeImpact, dynamicalTime, REGIME_LABELS, rocheLimits, type ImpactOutcome } from "./impact";
import type {
  BodyTrack, Diagnostics, Engine, ParticleSet, ProgressFn, ResultItem, Series, SimEvent, SimOutput,
} from "../types";
import { SimCancelled } from "../types";

const FRAGMENT_BUDGET = { basic: 160, intermediate: 450, advanced: 1200 } as const;
const FRAME_TARGET = { basic: 900, intermediate: 1500, advanced: 2400 } as const;
const MAX_FRAMES = 9000;

interface MassiveInfo {
  id: string;
  name: string;
  composition: string;
  hasOcean: boolean;
  density: number;
}

export interface SpinChange {
  bodyId: string;
  t: number;
  period: number; // s (signed: negative = retrograde w.r.t. original axis)
  axis: V3;
}

export interface CraterMark {
  bodyId: string;
  t: number;
  /** Unit vector of impact point in the body's inertial frame at impact time. */
  dir: V3;
  diameter: number;
  depth: number;
}

export interface ImpactRecord {
  t: number;
  targetId: string;
  projectileId: string;
  outcome: ImpactOutcome;
  vImp: number;
  normal: V3;
  remnantRadius: number;
  fragmentCount: number;
}

export interface OrbitalExtra {
  impacts: ImpactRecord[];
  spinChanges: SpinChange[];
  craters: CraterMark[];
  roche?: { primary: string; satellite: string; fluid: number; rigid: number };
  pair: [string, string] | null;
  gravityOffAt?: number;
  removedAt?: { id: string; t: number };
  debrisStats?: { accreted: number; orbiting: number; escaping: number; total: number; massOrbit: number; massEscape: number };
  atmosphereEscape?: { bodyId: string; vThermal: number; startT: number };
}

interface CoreResult {
  frameTimes: number[];
  tracks: { pos: number[]; vel: number[]; mass: number[]; radius: number[] }[];
  particles: { frames: Float32Array[]; startFrame: number; mass: Float32Array; size: Float32Array; birth: Float32Array; count: number } | null;
  events: SimEvent[];
  extra: OrbitalExtra;
  diagnostics: Diagnostics;
  /** Energy at each frame (massive bodies only), for the drift series. */
  energy: number[];
}

function massiveInfo(model: OrbitalModel): MassiveInfo[] {
  return model.bodies.map((b) => ({
    id: b.id,
    name: b.name,
    composition: b.composition,
    hasOcean: b.catalogId === "earth" || b.appearance === "earth",
    density: b.mass / ((4 / 3) * Math.PI * b.radius ** 3),
  }));
}

/** Choose the pair of bodies the scenario is "about" (for separation/speed series). */
export function primaryPair(model: OrbitalModel): [string, string] | null {
  for (const b of model.bodies) if (b.initial.type === "approach") return [b.initial.target, b.id];
  if (model.decay) return [model.decay.primary, model.decay.body];
  if (model.focus) {
    const f = model.bodies.find((b) => b.id === model.focus);
    if (f && f.initial.type === "orbit") return [f.initial.primary, f.id];
  }
  const sorted = [...model.bodies].sort((a, b) => b.mass - a.mass);
  return sorted.length >= 2 ? [sorted[0].id, sorted[1].id] : null;
}

function runCore(
  spec: ScenarioSpec & { model: OrbitalModel },
  control: boolean,
  progress: ProgressFn,
  shouldCancel: () => boolean,
): CoreResult {
  const t0wall = performance.now();
  // the control run integrates the real system when the scenario provides it
  const model = control && spec.model.controlBodies ? { ...spec.model, bodies: spec.model.controlBodies } : spec.model;
  const info = massiveInfo(model);
  const resolved = resolveBodies(model);
  const Nm = resolved.length;
  const Pcap = control || model.collisions !== "fragment" ? 0 : Math.min(model.maxFragments, FRAGMENT_BUDGET[spec.complexity]);
  const NT = Nm + Pcap;
  const OFF = 3 * NT;
  const y = new Float64Array(6 * NT);
  const mass = new Float64Array(NT);
  const radius = new Float64Array(NT);
  const alive = new Uint8Array(NT);
  for (let i = 0; i < Nm; i++) {
    const b = resolved[i];
    y.set(b.position, 3 * i);
    y.set(b.velocity, OFF + 3 * i);
    mass[i] = b.mass;
    radius[i] = b.radius;
    alive[i] = 1;
  }
  const spinPeriod = model.bodies.map((b) => b.rotationPeriod);
  const spinAx = model.bodies.map((b) => spinAxis(b.axialTilt));
  const rng = new Rng(spec.seed ^ 0x5bd1e995);
  let particleCount = 0;
  const pBirth = new Float32Array(Pcap);
  const pSize = new Float32Array(Pcap);

  const events: SimEvent[] = [];
  const extra: OrbitalExtra = { impacts: [], spinChanges: [], craters: [], pair: primaryPair(model) };
  const warnings: string[] = [];
  const idIndex = new Map(info.map((b, i) => [b.id, i]));

  // ---- hypothetical modifications (disabled for the control run) ----
  const gOffAt = !control && model.gravityOff ? model.gravityOff.at : Infinity;
  const removeAt = !control && model.removeBody ? model.removeBody.at : Infinity;
  const removeIdx = model.removeBody ? idIndex.get(model.removeBody.id) ?? -1 : -1;
  const decay = !control && model.decay ? model.decay : null;
  const decayIdx = decay ? idIndex.get(decay.body)! : -1;
  const decayPrim = decay ? idIndex.get(decay.primary)! : -1;
  let Geff = G;

  const deriv: Deriv = (t, s, ds) => {
    const g = t >= gOffAt ? 0 : Geff;
    for (let k = 0; k < NT; k++) {
      const i3 = 3 * k;
      if (alive[k]) {
        ds[i3] = s[OFF + i3];
        ds[i3 + 1] = s[OFF + i3 + 1];
        ds[i3 + 2] = s[OFF + i3 + 2];
      } else {
        ds[i3] = ds[i3 + 1] = ds[i3 + 2] = 0;
      }
      ds[OFF + i3] = ds[OFF + i3 + 1] = ds[OFF + i3 + 2] = 0;
    }
    if (g > 0) {
      for (let i = 0; i < Nm; i++) {
        if (!alive[i]) continue;
        const ix = 3 * i;
        for (let j = i + 1; j < Nm; j++) {
          if (!alive[j]) continue;
          const jx = 3 * j;
          const dx = s[jx] - s[ix];
          const dy = s[jx + 1] - s[ix + 1];
          const dz = s[jx + 2] - s[ix + 2];
          const r2 = dx * dx + dy * dy + dz * dz;
          const r = Math.sqrt(r2);
          // inside the larger body: uniform-sphere interior force (only relevant if collisions are off)
          const Rs = Math.max(radius[i], radius[j]);
          const inv3 = r >= Rs ? 1 / (r2 * r) : 1 / (Rs * Rs * Rs);
          const fi = g * mass[j] * inv3;
          const fj = g * mass[i] * inv3;
          ds[OFF + ix] += fi * dx; ds[OFF + ix + 1] += fi * dy; ds[OFF + ix + 2] += fi * dz;
          ds[OFF + jx] -= fj * dx; ds[OFF + jx + 1] -= fj * dy; ds[OFF + jx + 2] -= fj * dz;
        }
      }
      for (let p = Nm; p < Nm + particleCount; p++) {
        if (!alive[p]) continue;
        const px = 3 * p;
        let ax = 0, ay = 0, az = 0;
        for (let j = 0; j < Nm; j++) {
          if (!alive[j]) continue;
          const jx = 3 * j;
          const dx = s[jx] - s[px];
          const dy = s[jx + 1] - s[px + 1];
          const dz = s[jx + 2] - s[px + 2];
          const r2 = dx * dx + dy * dy + dz * dz;
          const r = Math.sqrt(r2);
          const inv3 = r >= radius[j] ? 1 / (r2 * r) : 1 / radius[j] ** 3;
          const f = g * mass[j] * inv3;
          ax += f * dx; ay += f * dy; az += f * dz;
        }
        ds[OFF + px] = ax; ds[OFF + px + 1] = ay; ds[OFF + px + 2] = az;
      }
    }
    if (decayIdx >= 0 && alive[decayIdx] && alive[decayPrim]) {
      // hypothetical tangential braking: a = -(v_rel,tangential)/tau ; reaction on the primary
      const bi = 3 * decayIdx, pi = 3 * decayPrim;
      const r: V3 = [s[bi] - s[pi], s[bi + 1] - s[pi + 1], s[bi + 2] - s[pi + 2]];
      const v: V3 = [s[OFF + bi] - s[OFF + pi], s[OFF + bi + 1] - s[OFF + pi + 1], s[OFF + bi + 2] - s[OFF + pi + 2]];
      const rh = normalize(r);
      const vr = dot(v, rh);
      const vt: V3 = [v[0] - vr * rh[0], v[1] - vr * rh[1], v[2] - vr * rh[2]];
      const tau = decay!.timescale;
      const k = mass[decayIdx] / mass[decayPrim];
      for (let c = 0; c < 3; c++) {
        ds[OFF + bi + c] -= vt[c] / tau;
        ds[OFF + pi + c] += (k * vt[c]) / tau;
      }
    }
  };

  // ---- helpers ----
  const posOf = (i: number): V3 => [y[3 * i], y[3 * i + 1], y[3 * i + 2]];
  const velOf = (i: number): V3 => [y[OFF + 3 * i], y[OFF + 3 * i + 1], y[OFF + 3 * i + 2]];
  const setPos = (i: number, v: V3) => { y[3 * i] = v[0]; y[3 * i + 1] = v[1]; y[3 * i + 2] = v[2]; };
  const setVel = (i: number, v: V3) => { y[OFF + 3 * i] = v[0]; y[OFF + 3 * i + 1] = v[1]; y[OFF + 3 * i + 2] = v[2]; };

  const totalEnergy = (): number => {
    let E = 0;
    for (let i = 0; i < Nm; i++) {
      if (!alive[i]) continue;
      const v = velOf(i);
      E += 0.5 * mass[i] * dot(v, v);
      for (let j = i + 1; j < Nm; j++) {
        if (!alive[j]) continue;
        E -= (G * mass[i] * mass[j]) / norm(sub(posOf(j), posOf(i)));
      }
    }
    return E;
  };
  const totalMomentum = (): V3 => {
    let p: V3 = [0, 0, 0];
    for (let i = 0; i < Nm; i++) if (alive[i]) p = add(p, scale(velOf(i), mass[i]));
    return p;
  };
  const momentumScale = (): number => {
    let s = 0;
    for (let i = 0; i < Nm; i++) if (alive[i]) s += mass[i] * norm(velOf(i));
    return s || 1;
  };

  // characteristic scales for absolute tolerances
  let Lscale = 0, Vscale = 0;
  for (let i = 0; i < Nm; i++) {
    Lscale = Math.max(Lscale, norm(posOf(i)));
    Vscale = Math.max(Vscale, norm(velOf(i)));
  }
  Lscale = Math.max(Lscale, 1e3);
  Vscale = Math.max(Vscale, Math.sqrt((G * Math.max(...Array.from(mass.slice(0, Nm)))) / Math.max(Lscale, 1)), 1);
  const tol = model.tolerance;
  const atol = new Float64Array(6 * NT);
  for (let k = 0; k < 3 * NT; k++) {
    atol[k] = tol * Lscale;
    atol[OFF + k] = tol * Vscale;
  }
  const dopri = new Dopri5(6 * NT, tol, atol);
  const rk4 = new RK4(6 * NT);
  const lfWork = { a: new Float64Array(3 * NT), x: new Float64Array(3 * NT), v: new Float64Array(3 * NT) };
  const lfAcc = (t: number, x: Float64Array, v: Float64Array, a: Float64Array) => {
    // reuse deriv on a packed temp state
    tmpState.set(x, 0);
    tmpState.set(v, OFF);
    deriv(t, tmpState, tmpDeriv);
    a.set(tmpDeriv.subarray(OFF));
  };
  const tmpState = new Float64Array(6 * NT);
  const tmpDeriv = new Float64Array(6 * NT);
  const y0 = new Float64Array(6 * NT);

  const doStep = (t: number, h: number): { ok: boolean; hNext: number } => {
    if (model.integrator === "dopri5") {
      const r = dopri.step(deriv, t, y, h);
      return { ok: r.accepted, hNext: r.hNext };
    }
    if (model.integrator === "rk4") rk4.step(deriv, t, y, h);
    else leapfrogStep(t, y, h, lfAcc, lfWork);
    return { ok: true, hNext: model.timestep };
  };

  // ---- recording ----
  const frameTimes: number[] = [];
  const tracks = info.map(() => ({ pos: [] as number[], vel: [] as number[], mass: [] as number[], radius: [] as number[] }));
  const energySeries: number[] = [];
  const particleFrames: Float32Array[] = [];
  let particleStartFrame = -1;
  const pMass = new Float32Array(Pcap);
  let centerIdx = model.frameCenter === "barycenter" ? -1 : idIndex.get(model.frameCenter) ?? -1;

  const record = (t: number) => {
    frameTimes.push(t);
    for (let i = 0; i < Nm; i++) {
      const tr = tracks[i];
      if (alive[i]) {
        tr.pos.push(y[3 * i], y[3 * i + 1], y[3 * i + 2]);
        tr.vel.push(y[OFF + 3 * i], y[OFF + 3 * i + 1], y[OFF + 3 * i + 2]);
      } else {
        tr.pos.push(NaN, NaN, NaN);
        tr.vel.push(NaN, NaN, NaN);
      }
      tr.mass.push(alive[i] ? mass[i] : 0);
      tr.radius.push(alive[i] ? radius[i] : 0);
    }
    energySeries.push(totalEnergy());
    if (particleCount > 0) {
      if (particleStartFrame < 0) particleStartFrame = frameTimes.length - 1;
      const c = centerIdx >= 0 && alive[centerIdx] ? posOf(centerIdx) : [0, 0, 0];
      const arr = new Float32Array(Pcap * 3);
      for (let p = 0; p < Pcap; p++) {
        const k = Nm + p;
        if (p < particleCount && alive[k]) {
          arr[3 * p] = y[3 * k] - c[0];
          arr[3 * p + 1] = y[3 * k + 1] - c[1];
          arr[3 * p + 2] = y[3 * k + 2] - c[2];
        } else {
          arr[3 * p] = arr[3 * p + 1] = arr[3 * p + 2] = NaN;
        }
      }
      particleFrames.push(arr);
    }
  };

  // ---- event state ----
  let tEnd = model.duration;
  let firstImpactT = Infinity;
  const E0 = totalEnergy();
  const P0 = totalMomentum();
  const Pscale0 = momentumScale();
  let conservationEndE = NaN;
  let conservationEndP: V3 | null = null;
  let conservative = !decay && gOffAt === Infinity && removeAt === Infinity;
  let conservationWindowClosed = false;
  const closeConservation = () => {
    if (conservationWindowClosed) return;
    conservationWindowClosed = true;
    conservationEndE = totalEnergy();
    conservationEndP = totalMomentum();
  };

  // Roche bookkeeping (one primary/satellite pair: the scenario pair)
  let rocheState: { prim: number; sat: number; fluid: number; enteredAt: number; tdyn: number; done: boolean } | null = null;
  if (!control && model.rocheDisruption && extra.pair) {
    const [a, b] = extra.pair.map((id) => idIndex.get(id)!);
    if (a !== undefined && b !== undefined) {
      const prim = mass[a] >= mass[b] ? a : b;
      const sat = prim === a ? b : a;
      const satComp = info[sat].composition;
      if (radius[sat] > 50_000 && ["rocky", "icy", "rubble", "iron"].includes(satComp) && mass[prim] > 10 * mass[sat]) {
        const lim = rocheLimits(radius[prim], info[prim].density, info[sat].density);
        rocheState = { prim, sat, fluid: lim.fluid, enteredAt: NaN, tdyn: dynamicalTime(info[sat].density), done: false };
        extra.roche = { primary: info[prim].id, satellite: info[sat].id, fluid: lim.fluid, rigid: lim.rigid };
      }
    }
  }

  // ---- collision handling ----
  const pairGap = (i: number, j: number, s: Float64Array) => {
    const dx = s[3 * j] - s[3 * i], dy = s[3 * j + 1] - s[3 * i + 1], dz = s[3 * j + 2] - s[3 * i + 2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (radius[i] + radius[j]);
  };

  const spawnParticle = (p: V3, v: V3, m: number, size: number, t: number): boolean => {
    if (particleCount >= Pcap) return false;
    const k = Nm + particleCount;
    setPos(k, p);
    setVel(k, v);
    mass[k] = 0; // test particle: no gravitational influence (its mass is tracked in pMass)
    radius[k] = size;
    alive[k] = 1;
    pMass[particleCount] = m;
    pSize[particleCount] = size;
    pBirth[particleCount] = t;
    particleCount++;
    return true;
  };

  /** Truncated power-law speed sampling from M(>v) ∝ v^-k. */
  const sampleSpeed = (vmin: number, vmax: number, k = 1.65) => {
    if (vmax <= vmin) return vmin;
    const a = Math.pow(vmin, -k), b = Math.pow(vmax, -k);
    return Math.pow(a - rng.next() * (a - b), -1 / k);
  };

  const handleCollision = (i: number, j: number, t: number) => {
    const tIdx = mass[i] >= mass[j] ? i : j;
    const pIdx = tIdx === i ? j : i;
    const xt = posOf(tIdx), xp = posOf(pIdx), vt = velOf(tIdx), vp = velOf(pIdx);
    const mt = mass[tIdx], mp = mass[pIdx];
    const rel = sub(xp, xt);
    const n = normalize(rel);
    const vrel = sub(vp, vt);
    const U = norm(vrel);
    const cosTheta = U > 0 ? -dot(vrel, n) / U : 1;
    const b = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
    const gT = (G * mt) / (radius[tIdx] * radius[tIdx]);
    const outcome = computeImpact({
      mTarget: mt, mProj: mp, rTarget: radius[tIdx], rProj: radius[pIdx], vImp: U, b,
      rhoTarget: info[tIdx].density, rhoProj: info[pIdx].density, gTarget: gT, targetHasOcean: info[tIdx].hasOcean,
    });
    const mTot = mt + mp;
    const Pcm = add(scale(vt, mt), scale(vp, mp));
    const Vcm = scale(Pcm, 1 / mTot);
    const Xcm = scale(add(scale(xt, mt), scale(xp, mp)), 1 / mTot);
    if (firstImpactT === Infinity) {
      firstImpactT = t;
      closeConservation();
      tEnd = Math.min(model.duration, t + model.afterImpact);
    }
    // ---- remnant ----
    const cratering = outcome.regime === "cratering";
    const remnantMass = outcome.mLargest;
    const R3 = radius[tIdx] ** 3 + (cratering ? 0 : radius[pIdx] ** 3);
    const remnantR = cratering ? radius[tIdx] : Math.cbrt(R3 * (remnantMass / mTot));
    const remnantPos = cratering ? xt : Xcm;
    // ---- debris particles ----
    const debrisMass = outcome.mEscaping + outcome.mBoundEjecta;
    let used = 0;
    let Pdebris: V3 = [0, 0, 0];
    const budget = Math.max(0, Pcap - particleCount);
    const nDebris = debrisMass > 0 ? Math.min(budget, Math.max(8, Math.round(budget * (extra.impacts.length === 0 ? 0.85 : 0.5)))) : 0;
    if (nDebris > 0) {
      const nEsc = outcome.mEscaping > 0 ? Math.max(1, Math.round((nDebris * outcome.mEscaping) / debrisMass)) : 0;
      const nBound = nDebris - nEsc;
      const vEscRem = Math.sqrt((2 * G * remnantMass) / remnantR);
      const downrange = normalize(sub(vrel, scale(n, dot(vrel, n)))); // tangential direction of the impactor
      const spread = cratering ? 0.08 : 0.55;
      for (let k = 0; k < nDebris; k++) {
        const escaping = k < nEsc;
        const mFrag = escaping ? outcome.mEscaping / nEsc : outcome.mBoundEjecta / Math.max(nBound, 1);
        const vmin = escaping ? vEscRem * 1.01 : Math.max(0.35 * vEscRem, 1);
        const vmax = escaping ? Math.max(U, vEscRem * 1.3) : Math.max(Math.min(U, vEscRem * 0.99), vmin * 1.05);
        const speed = sampleSpeed(vmin, vmax);
        // launch site near the contact point
        const site = normalize(add(n, scale(rng.unitVector() as V3, spread)));
        let horiz = normalize(sub(rng.unitVector() as V3, scale(site, dot(rng.unitVector() as V3, site))));
        if (norm(horiz) < 0.5) horiz = perpendicular(site);
        horiz = normalize(add(horiz, scale(downrange, 1.5 * b)));
        horiz = normalize(sub(horiz, scale(site, dot(horiz, site))));
        const elev = (rng.range(30, 60) * Math.PI) / 180;
        const dir = normalize(add(scale(site, Math.sin(elev)), scale(horiz, Math.cos(elev))));
        const p = add(remnantPos, scale(site, remnantR * 1.01));
        const v = add(Vcm, scale(dir, speed));
        const size = Math.cbrt((3 * mFrag) / (4 * Math.PI * 3000));
        if (spawnParticle(p, v, mFrag, size, t)) {
          used++;
          Pdebris = add(Pdebris, scale(v, mFrag));
        }
      }
    }
    // ---- projectile survivor (hit-and-run) ----
    let Psurv: V3 = [0, 0, 0];
    if (outcome.mProjSurvivor > 0) {
      const vSurv = add(Vcm, scale(vrel, outcome.survivorSpeedFactor));
      mass[pIdx] = outcome.mProjSurvivor;
      radius[pIdx] = radius[pIdx] * Math.cbrt(outcome.mProjSurvivor / mp);
      setPos(pIdx, add(remnantPos, scale(n, (remnantR + radius[pIdx]) * 1.002)));
      setVel(pIdx, vSurv);
      Psurv = scale(vSurv, outcome.mProjSurvivor);
    } else {
      alive[pIdx] = 0;
      mass[pIdx] = 0;
    }
    // momentum conservation for the remnant (debris that could not be spawned stays in the remnant)
    const spawnedMass = used > 0 ? debrisMass : 0;
    const finalRemnantMass = remnantMass + (debrisMass - spawnedMass);
    const vRem = scale(sub(sub(Pcm, Pdebris), Psurv), 1 / finalRemnantMass);
    mass[tIdx] = finalRemnantMass;
    radius[tIdx] = cratering ? radius[tIdx] : Math.cbrt(R3 * (finalRemnantMass / mTot));
    setPos(tIdx, remnantPos);
    setVel(tIdx, vRem);
    // ---- spin change: orbital angular momentum of the pair about the CM goes into the remnant ----
    const rT = sub(xt, Xcm), rP = sub(xp, Xcm);
    const Lorb = add(scale(cross(rT, sub(vt, Vcm)), mt), scale(cross(rP, sub(vp, Vcm)), mp));
    const I = 0.33 * finalRemnantMass * radius[tIdx] ** 2;
    const omega0 = spinPeriod[tIdx] !== 0 ? (2 * Math.PI) / spinPeriod[tIdx] : 0;
    const Lspin0 = scale(spinAx[tIdx], 0.33 * mt * radius[tIdx] ** 2 * omega0);
    const Lnew = add(Lspin0, scale(Lorb, cratering ? 1 : 1));
    const omegaNew = norm(Lnew) / I;
    const newPeriod = omegaNew > 0 ? (2 * Math.PI) / omegaNew : Infinity;
    const newAxis = normalize(Lnew);
    const tiltChange = (Math.acos(Math.max(-1, Math.min(1, dot(newAxis, spinAx[tIdx])))) * 180) / Math.PI;
    spinPeriod[tIdx] = newPeriod;
    spinAx[tIdx] = newAxis;
    extra.spinChanges.push({ bodyId: info[tIdx].id, t, period: newPeriod, axis: newAxis });
    if (cratering && outcome.crater) {
      extra.craters.push({ bodyId: info[tIdx].id, t, dir: n, diameter: outcome.crater.finalDiameter, depth: outcome.crater.finalDepth });
    }
    extra.impacts.push({
      t, targetId: info[tIdx].id, projectileId: info[pIdx].id, outcome, vImp: U, normal: n, remnantRadius: radius[tIdx], fragmentCount: used,
    });
    dopri.reset();
    const tName = info[tIdx].name, pName = info[pIdx].name;
    const detail = cratering
      ? `Impacto a ${fmtSpeed(U)}, ángulo ${fmtNum(outcome.impactAngleDeg, 2)}° respecto de la vertical. Energía ${fmtEnergy(outcome.kineticEnergy)}. Cráter final ≈ ${fmtDistance(outcome.crater!.finalDiameter)} de diámetro.`
      : `Contacto a ${fmtSpeed(U)} (escape mutuo ${fmtSpeed(outcome.vEscMutual)}), ángulo ${fmtNum(outcome.impactAngleDeg, 2)}°. ${REGIME_LABELS[outcome.regime]}. Energía cinética ${fmtEnergy(outcome.kineticEnergy)}.`;
    events.push({
      t, kind: "collision", importance: 3,
      title: `Impacto: ${pName} contra ${tName}`,
      detail,
      narration: cratering
        ? `Impacto. ${pName} golpea ${tName} a ${fmtSpeed(U)}. Libera ${fmtEnergy(outcome.kineticEnergy)} y abre un cráter de unos ${fmtDistance(outcome.crater!.finalDiameter)}.`
        : `Contacto. ${pName} choca contra ${tName} a ${fmtSpeed(U)}. La energía liberada, ${fmtEnergy(outcome.kineticEnergy)}, basta para fundir una capa de unos ${fmtDistance(outcome.magmaOceanDepth)} de profundidad.`,
    });
    if (!cratering && Math.abs(newPeriod) < 1e9) {
      events.push({
        t: t + 1, kind: "milestone", importance: 2,
        title: "Nueva rotación del cuerpo remanente",
        detail: `El momento angular del choque deja un día de ${fmtDuration(Math.abs(newPeriod))} y cambia la inclinación del eje ${fmtNum(tiltChange, 2)}°.`,
      });
    }
  };

  const disruptSatellite = (t: number) => {
    if (!rocheState) return;
    const { sat, prim } = rocheState;
    const xs = posOf(sat), vs = velOf(sat);
    const budget = Math.max(0, Pcap - particleCount);
    const n = Math.round(budget * 0.9);
    const vEscSat = Math.sqrt((2 * G * mass[sat]) / radius[sat]);
    let used = 0;
    for (let k = 0; k < n; k++) {
      const u = rng.unitVector() as V3;
      const rr = radius[sat] * Math.cbrt(rng.next());
      const p = add(xs, scale(u, rr));
      const v = add(vs, scale(rng.unitVector() as V3, 0.15 * vEscSat * rng.next()));
      if (spawnParticle(p, v, mass[sat] / n, radius[sat] / Math.cbrt(n), t)) used++;
    }
    if (used === 0) return; // no particle budget: keep the satellite as a body
    alive[sat] = 0;
    mass[sat] = 0;
    rocheState.done = true;
    dopri.reset();
    closeConservation();
    events.push({
      t, kind: "disruption", importance: 3,
      title: `${info[sat].name} se desintegra por fuerzas de marea`,
      detail: `Tras permanecer ${fmtDuration(t - rocheState.enteredAt)} dentro del límite de Roche (≈ ${fmtDuration(rocheState.tdyn)} de tiempo dinámico), la marea de ${info[prim].name} supera la autogravedad. Los fragmentos se dispersan a lo largo de la órbita (modelo aproximado: ${used} fragmentos balísticos).`,
      narration: `${info[sat].name} cruzó el límite de Roche. La gravedad de ${info[prim].name} la está desarmando y sus restos empiezan a formar un anillo.`,
    });
  };

  // ---- main loop ----
  const targetFrames = FRAME_TARGET[spec.complexity];
  const baseDt = model.duration / targetFrames;
  let t = 0;
  record(0);
  events.push({ t: 0, kind: "start", importance: 1, title: "Inicio del experimento", detail: "Condiciones iniciales cargadas." });
  let h = model.integrator === "dopri5" ? Math.min(model.timestep, baseDt) : model.timestep;
  let steps = 0, rejected = 0;
  let nextFrame = baseDt;
  let lastProgress = 0;
  let minSep = Infinity, minSepT = 0;
  const pair = extra.pair ? (extra.pair.map((id) => idIndex.get(id)!) as [number, number]) : null;
  let gravityOffDone = false, removeDone = false;

  const frameInterval = (): number => {
    let dt = baseDt;
    if (firstImpactT < Infinity) {
      const since = t - firstImpactT;
      dt = Math.min(Math.max(20, since * 0.06), model.afterImpact / 400, baseDt);
    }
    // dense frames when bodies approach each other
    for (let i = 0; i < Nm; i++) {
      if (!alive[i]) continue;
      for (let j = i + 1; j < Nm; j++) {
        if (!alive[j]) continue;
        const gap = pairGap(i, j, y);
        const r = sub(posOf(j), posOf(i));
        const vr = dot(sub(velOf(j), velOf(i)), normalize(r));
        if (vr < 0 && gap > 0) dt = Math.min(dt, Math.max(gap / -vr / 25, baseDt / 400));
      }
    }
    return Math.max(dt, 1e-3);
  };

  while (t < tEnd - 1e-9) {
    if (shouldCancel()) throw new SimCancelled();
    // mandatory stop times
    let stop = Math.min(tEnd, nextFrame);
    if (!gravityOffDone && gOffAt > t) stop = Math.min(stop, gOffAt);
    if (!removeDone && removeAt > t) stop = Math.min(stop, removeAt);
    // collision-aware step cap
    let cap = Infinity;
    for (let i = 0; i < Nm; i++) {
      if (!alive[i]) continue;
      for (let j = i + 1; j < Nm; j++) {
        if (!alive[j]) continue;
        const gap = pairGap(i, j, y);
        const r = sub(posOf(j), posOf(i));
        const vr = -dot(sub(velOf(j), velOf(i)), normalize(r));
        const vmag = norm(sub(velOf(j), velOf(i)));
        if (vmag > 0 && gap > 0 && gap < 20 * (radius[i] + radius[j])) cap = Math.min(cap, (0.3 * gap) / Math.max(vr, 0.2 * vmag));
      }
    }
    let hTry = Math.min(h, stop - t, cap);
    if (model.integrator !== "dopri5") hTry = Math.min(model.timestep, stop - t, cap);
    hTry = Math.max(hTry, 1e-6);
    y0.set(y);
    const res = doStep(t, hTry);
    if (!res.ok) {
      rejected++;
      h = Math.max(res.hNext, 1e-6);
      if (rejected > 2_000_000) throw new Error("El integrador no converge (demasiados pasos rechazados).");
      continue;
    }
    steps++;
    let tNew = t + hTry;
    if (model.integrator === "dopri5") h = res.hNext;
    // ---- massive collisions: locate contact by bisection on the step size ----
    if (model.collisions !== "none") {
      let hit: [number, number] | null = null;
      for (let i = 0; i < Nm && !hit; i++) {
        if (!alive[i]) continue;
        for (let j = i + 1; j < Nm; j++) {
          if (alive[j] && pairGap(i, j, y) < 0) { hit = [i, j]; break; }
        }
      }
      if (hit) {
        const [i, j] = hit;
        let lo = 0, hi = hTry;
        const sc = radius[i] + radius[j];
        for (let it = 0; it < 60; it++) {
          const mid = 0.5 * (lo + hi);
          y.set(y0);
          rk4.step(deriv, t, y, mid);
          const gap = pairGap(i, j, y);
          if (gap > 0) lo = mid; else hi = mid;
          if (hi - lo < 1e-9 * Math.max(1, hTry) || Math.abs(gap) < 1e-7 * sc) break;
        }
        y.set(y0);
        rk4.step(deriv, t, y, hi);
        tNew = t + hi;
        t = tNew;
        handleCollision(i, j, t);
        record(t);
        nextFrame = t + frameInterval();
        continue;
      }
    }
    t = tNew;
    // ---- debris: accretion onto massive bodies ----
    for (let p = 0; p < particleCount; p++) {
      const k = Nm + p;
      if (!alive[k]) continue;
      for (let j = 0; j < Nm; j++) {
        if (!alive[j]) continue;
        const dx = y[3 * k] - y[3 * j], dy = y[3 * k + 1] - y[3 * j + 1], dz = y[3 * k + 2] - y[3 * j + 2];
        if (dx * dx + dy * dy + dz * dz < radius[j] * radius[j] && t - pBirth[p] > 1) {
          const mj = mass[j], mf = pMass[p];
          const vj = velOf(j), vf = velOf(k);
          setVel(j, scale(add(scale(vj, mj), scale(vf, mf)), 1 / (mj + mf)));
          mass[j] = mj + mf;
          alive[k] = 0;
          dopri.reset();
          break;
        }
      }
    }
    // ---- scheduled hypothetical events ----
    if (!gravityOffDone && t >= gOffAt - 1e-9) {
      gravityOffDone = true;
      closeConservation();
      Geff = 0;
      dopri.reset();
      events.push({
        t, kind: "gravity-off", importance: 3, title: "La gravedad se apaga",
        detail: "A partir de este instante G = 0: cada cuerpo sigue en línea recta con la velocidad que tenía (primera ley de Newton).",
        narration: "La gravedad desaparece. Nada curva ya las trayectorias: cada cuerpo sale disparado en línea recta.",
      });
      extra.gravityOffAt = t;
    }
    if (!removeDone && t >= removeAt - 1e-9 && removeIdx >= 0) {
      removeDone = true;
      closeConservation();
      alive[removeIdx] = 0;
      mass[removeIdx] = 0;
      dopri.reset();
      extra.removedAt = { id: info[removeIdx].id, t };
      events.push({
        t, kind: "remove", importance: 3, title: `${info[removeIdx].name} desaparece`,
        detail: `Su masa y su gravedad se eliminan instantáneamente (premisa hipotética: viola la conservación de la masa-energía).`,
        narration: `${info[removeIdx].name} desaparece. Su gravedad deja de actuar en el mismo instante.`,
      });
    }
    // ---- Roche limit ----
    if (rocheState && !rocheState.done && alive[rocheState.sat] && alive[rocheState.prim]) {
      const d = norm(sub(posOf(rocheState.sat), posOf(rocheState.prim)));
      if (d < rocheState.fluid) {
        if (Number.isNaN(rocheState.enteredAt)) {
          rocheState.enteredAt = t;
          const rs = sub(posOf(rocheState.sat), posOf(rocheState.prim));
          const vr = -dot(sub(velOf(rocheState.sat), velOf(rocheState.prim)), normalize(rs));
          const contact = radius[rocheState.sat] + radius[rocheState.prim];
          const eta = vr > 0 ? (d - contact) / vr : Infinity;
          events.push({
            t, kind: "roche", importance: 2,
            title: "Cruce del límite de Roche",
            detail: `A ${fmtDistance(d)} la marea supera la cohesión gravitatoria del satélite (límite fluido ${fmtDistance(rocheState.fluid)}). La disgregación necesita ~${fmtDuration(rocheState.tdyn)}${Number.isFinite(eta) ? `; el contacto llegaría en ~${fmtDuration(eta)}` : ""}.`,
            narration: `Cruzamos el límite de Roche. Las mareas empiezan a estirar a ${info[rocheState.sat].name}.`,
          });
        } else if (t - rocheState.enteredAt > rocheState.tdyn && model.collisions === "fragment") {
          disruptSatellite(t);
        }
      }
    }
    // ---- statistics ----
    if (pair && alive[pair[0]] && alive[pair[1]]) {
      const d = norm(sub(posOf(pair[1]), posOf(pair[0])));
      if (d < minSep) { minSep = d; minSepT = t; }
    }
    if (t >= nextFrame - 1e-9 || t >= tEnd - 1e-9) {
      record(t);
      if (frameTimes.length >= MAX_FRAMES) {
        warnings.push("Se alcanzó el máximo de cuadros; la simulación se cortó antes del final.");
        break;
      }
      nextFrame = t + frameInterval();
    }
    if (t - lastProgress > tEnd / 200) {
      lastProgress = t;
      progress(Math.min(0.99, t / tEnd), control ? "Simulación de control" : "Integrando trayectorias");
    }
  }
  if (frameTimes[frameTimes.length - 1] < t - 1e-9) record(t);
  events.push({ t, kind: "end", importance: 1, title: "Fin del experimento", detail: `Tiempo simulado: ${fmtDuration(t)}.` });

  // closest approach event (only if no collision and meaningful)
  if (pair && firstImpactT === Infinity && minSep < Infinity && minSepT > 0 && minSepT < t * 0.999) {
    events.push({
      t: minSepT, kind: "closest-approach", importance: 2, title: "Máximo acercamiento",
      detail: `Distancia mínima entre ${info[pair[0]].name} y ${info[pair[1]].name}: ${fmtDistance(minSep)}.`,
    });
  }

  // debris statistics
  if (particleCount > 0) {
    let acc = 0, orb = 0, esc = 0, mOrb = 0, mEsc = 0;
    const heavy = (() => {
      let best = -1;
      for (let i = 0; i < Nm; i++) if (alive[i] && (best < 0 || mass[i] > mass[best])) best = i;
      return best;
    })();
    for (let p = 0; p < particleCount; p++) {
      const k = Nm + p;
      if (!alive[k]) { acc++; continue; }
      if (heavy < 0) { esc++; mEsc += pMass[p]; continue; }
      const r = sub(posOf(k), posOf(heavy));
      const v = sub(velOf(k), velOf(heavy));
      const eps = 0.5 * dot(v, v) - (G * mass[heavy]) / norm(r);
      if (eps >= 0) { esc++; mEsc += pMass[p]; } else { orb++; mOrb += pMass[p]; }
    }
    extra.debrisStats = { accreted: acc, orbiting: orb, escaping: esc, total: particleCount, massOrbit: mOrb, massEscape: mEsc };
  }

  // conservation diagnostics
  if (!conservationWindowClosed) closeConservation();
  const energyDriftRel = Math.abs((conservationEndE - E0) / (Math.abs(E0) || 1));
  const momentumDriftRel = norm(sub(conservationEndP ?? P0, P0)) / Pscale0;
  conservative = conservative && model.collisions !== "none";
  const diagnostics: Diagnostics = {
    integrator: model.integrator,
    steps,
    rejectedSteps: rejected,
    wallTimeMs: performance.now() - t0wall,
    energyDriftRel,
    momentumDriftRel,
    conservationChecked: true,
    warnings,
  };
  if (energyDriftRel > 1e-4 && !decay) warnings.push(`Deriva de energía ${fmtNum(energyDriftRel * 100)} %: reducir la tolerancia o el paso temporal.`);

  return {
    frameTimes,
    tracks,
    particles:
      particleCount > 0 && particleStartFrame >= 0
        ? { frames: particleFrames, startFrame: particleStartFrame, mass: pMass.slice(0, particleCount), size: pSize.slice(0, particleCount), birth: pBirth.slice(0, particleCount), count: Pcap }
        : null,
    events,
    extra,
    diagnostics,
    energy: energySeries,
  };
}

function toTracks(spec: ScenarioSpec & { model: OrbitalModel }, core: CoreResult): BodyTrack[] {
  return spec.model.bodies.map((b, i) => ({
    id: b.id,
    name: b.name,
    kind: b.kind,
    composition: b.composition,
    appearance: b.appearance,
    rotationPeriod: b.rotationPeriod,
    axialTilt: b.axialTilt,
    luminosity: b.luminosity,
    temperature: b.temperature,
    catalogId: b.catalogId,
    pos: Float64Array.from(core.tracks[i].pos),
    vel: Float64Array.from(core.tracks[i].vel),
    mass: Float32Array.from(core.tracks[i].mass),
    radius: Float32Array.from(core.tracks[i].radius),
  }));
}

/** Sample a track (positions) at arbitrary times by linear interpolation (for baseline series). */
function sampleTrack(times: number[], pos: number[], t: number): V3 {
  let lo = 0, hi = times.length - 1;
  if (t <= times[0]) return [pos[0], pos[1], pos[2]];
  if (t >= times[hi]) return [pos[3 * hi], pos[3 * hi + 1], pos[3 * hi + 2]];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid; else hi = mid;
  }
  const u = (t - times[lo]) / (times[hi] - times[lo]);
  return [0, 1, 2].map((c) => pos[3 * lo + c] * (1 - u) + pos[3 * hi + c] * u) as V3;
}

export function runOrbital(spec: ScenarioSpec & { model: OrbitalModel }, progress: ProgressFn, shouldCancel: () => boolean): SimOutput {
  const model = spec.model;
  const main = runCore(spec, false, (f, m) => progress(model.baseline ? f * 0.7 : f, m), shouldCancel);
  const control = model.baseline ? runCore(spec, true, (f, m) => progress(0.7 + 0.3 * f, m), shouldCancel) : null;
  const frameTimes = Float64Array.from(main.frameTimes);
  const F = frameTimes.length;
  const bodies = toTracks(spec, main);
  const idx = new Map(model.bodies.map((b, i) => [b.id, i]));
  const series: Series[] = [];
  const results: ResultItem[] = [];
  const pair = main.extra.pair;

  // ---- series ----
  if (pair) {
    const [a, b] = pair.map((id) => idx.get(id)!);
    const sep = new Float64Array(F), spd = new Float64Array(F);
    const sepB = control ? new Float64Array(F) : undefined;
    for (let f = 0; f < F; f++) {
      const pa = main.tracks[a].pos, pb = main.tracks[b].pos, va = main.tracks[a].vel, vb = main.tracks[b].vel;
      sep[f] = Math.hypot(pb[3 * f] - pa[3 * f], pb[3 * f + 1] - pa[3 * f + 1], pb[3 * f + 2] - pa[3 * f + 2]);
      spd[f] = Math.hypot(vb[3 * f] - va[3 * f], vb[3 * f + 1] - va[3 * f + 1], vb[3 * f + 2] - va[3 * f + 2]);
      if (control && sepB) {
        const ca = sampleTrack(control.frameTimes, control.tracks[a].pos, frameTimes[f]);
        const cb = sampleTrack(control.frameTimes, control.tracks[b].pos, frameTimes[f]);
        sepB[f] = norm(sub(cb, ca));
      }
    }
    const na = model.bodies[a].name, nb = model.bodies[b].name;
    series.push({ key: "separation", label: `Distancia ${na}–${nb}`, unit: "m", values: sep, baseline: sepB });
    series.push({ key: "relSpeed", label: `Velocidad relativa ${nb}`, unit: "m/s", values: spd });
  }
  // distance of each body from the frame centre (for multi-body systems)
  const cIdx = idx.get(model.frameCenter);
  if (cIdx !== undefined && model.bodies.length > 2) {
    for (let i = 0; i < Math.min(model.bodies.length, 12); i++) {
      if (i === cIdx) continue;
      const v = new Float64Array(F);
      const vb = control ? new Float64Array(F) : undefined;
      for (let f = 0; f < F; f++) {
        const p = main.tracks[i].pos, c = main.tracks[cIdx].pos;
        v[f] = Math.hypot(p[3 * f] - c[3 * f], p[3 * f + 1] - c[3 * f + 1], p[3 * f + 2] - c[3 * f + 2]);
        if (control && vb) {
          const ci = sampleTrack(control.frameTimes, control.tracks[i].pos, frameTimes[f]);
          const cc = sampleTrack(control.frameTimes, control.tracks[cIdx].pos, frameTimes[f]);
          vb[f] = norm(sub(ci, cc));
        }
      }
      series.push({ key: `dist:${model.bodies[i].id}`, label: `Distancia ${model.bodies[i].name}–${model.bodies[cIdx].name}`, unit: "m", values: v, baseline: vb });
    }
  }
  const E0 = main.energy[0];
  series.push({
    key: "energyError",
    label: "Error relativo de energía (control numérico)",
    unit: "",
    values: Float64Array.from(main.energy, (e) => (e - E0) / (Math.abs(E0) || 1)),
  });

  // ---- results ----
  const push = (r: Omit<ResultItem, "origin"> & { origin?: ResultItem["origin"] }) => results.push({ origin: "computed", ...r });
  if (pair) {
    const s = series.find((x) => x.key === "separation")!.values;
    const v = series.find((x) => x.key === "relSpeed")!.values;
    const [pa, pb] = pair.map((id) => model.bodies[idx.get(id)!].name);
    push({ key: "d0", label: `Distancia inicial ${pa}–${pb} (centro a centro)`, value: s[0], unit: "m", display: fmtDistance(s[0]) });
    push({ key: "v0", label: `Velocidad relativa inicial ${pa}–${pb}`, value: v[0], unit: "m/s", display: fmtSpeed(v[0]) });
  }
  const imp = main.extra.impacts[0];
  if (imp) {
    const o = imp.outcome;
    push({ key: "tImpact", label: "Tiempo hasta el impacto", value: imp.t, unit: "s", display: fmtDuration(imp.t) });
    push({ key: "vImpact", label: "Velocidad de impacto", value: imp.vImp, unit: "m/s", display: fmtSpeed(imp.vImp) });
    push({ key: "angle", label: "Ángulo de impacto (desde la vertical)", value: o.impactAngleDeg, unit: "°", display: `${fmtNum(o.impactAngleDeg, 3)}°` });
    push({ key: "energy", label: "Energía cinética del impacto (marco del CM)", value: o.kineticEnergy, unit: "J", display: fmtEnergy(o.kineticEnergy) });
    push({ key: "regime", label: "Régimen de colisión", value: 0, unit: "", display: REGIME_LABELS[o.regime], origin: "derived" });
    if (o.regime === "cratering" && o.crater) {
      push({ key: "craterD", label: "Diámetro del cráter final", value: o.crater.finalDiameter, unit: "m", display: fmtDistance(o.crater.finalDiameter), origin: "derived", uncertainty: "±30 % (escalado empírico)" });
      push({ key: "craterDepth", label: "Profundidad del cráter", value: o.crater.finalDepth, unit: "m", display: fmtDistance(o.crater.finalDepth), origin: "derived" });
      push({ key: "seismic", label: "Magnitud sísmica equivalente", value: o.crater.seismicMagnitude, unit: "", display: fmtNum(o.crater.seismicMagnitude, 3), origin: "derived" });
    } else {
      push({ key: "qr", label: "Energía específica Q_R / umbral de disrupción Q*_RD", value: o.qR / o.qRDstar, unit: "", display: `${fmtNum(o.qR)} J/kg / ${fmtNum(o.qRDstar)} J/kg`, origin: "derived" });
      push({ key: "mlr", label: "Masa del cuerpo remanente", value: o.mLargest, unit: "kg", display: `${fmtNum(o.mLargest)} kg (${fmtNum((100 * o.mLargest) / o.mTotal, 4)} % del total)`, origin: "derived", uncertainty: "±10 % (Leinhardt & Stewart 2012)" });
      push({ key: "magma", label: "Océano de magma equivalente (η = 50 %)", value: o.magmaOceanDepth, unit: "m", display: fmtDistance(o.magmaOceanDepth), origin: "derived", uncertainty: "factor ~2 (eficiencia térmica supuesta)" });
      push({ key: "dT", label: "Calentamiento medio del remanente", value: o.globalTemperatureRise, unit: "K", display: `${fmtNum(o.globalTemperatureRise, 3)} K`, origin: "derived" });
    }
    const debrisM = o.mEscaping + o.mBoundEjecta;
    push({ key: "debris", label: "Masa eyectada (escombros)", value: debrisM, unit: "kg", display: `${fmtNum(debrisM)} kg`, origin: "derived", uncertainty: "~1 orden de magnitud" });
    if (o.oceansVaporised !== null) {
      push({ key: "oceans", label: "Energía térmica / energía para evaporar los océanos", value: o.oceanVaporisationEnergyRatio!, unit: "", display: `${fmtNum(o.oceanVaporisationEnergyRatio!)} ×${o.oceansVaporised ? " → océanos evaporados" : ""}`, origin: "derived" });
    }
    push({ key: "binding", label: "Energía de ligadura gravitatoria del blanco", value: o.bindingEnergyTarget, unit: "J", display: fmtEnergy(o.bindingEnergyTarget), origin: "derived" });
    const sc = main.extra.spinChanges[0];
    if (sc && Number.isFinite(sc.period)) push({ key: "day", label: "Duración del día tras el impacto", value: Math.abs(sc.period), unit: "s", display: fmtDuration(Math.abs(sc.period)), origin: "derived" });
  }
  if (main.extra.debrisStats) {
    const d = main.extra.debrisStats;
    push({ key: "fall", label: "Fragmentos que volvieron a caer", value: d.accreted, unit: "", display: `${d.accreted} de ${d.total}` });
    push({ key: "orbit", label: "Fragmentos ligados (en órbita o cayendo)", value: d.orbiting, unit: "", display: `${d.orbiting} de ${d.total} (${fmtNum(d.massOrbit)} kg)` });
    push({ key: "escape", label: "Fragmentos que escapan", value: d.escaping, unit: "", display: `${d.escaping} de ${d.total} (${fmtNum(d.massEscape)} kg)` });
  }
  if (main.extra.roche) {
    push({ key: "roche", label: "Límite de Roche (fluido / rígido)", value: main.extra.roche.fluid, unit: "m", display: `${fmtDistance(main.extra.roche.fluid)} / ${fmtDistance(main.extra.roche.rigid)}`, origin: "derived" });
  }
  if (main.extra.gravityOffAt !== undefined) {
    gravityOffResults(spec, main, frameTimes, push);
  }
  // closest approach
  const ca = main.events.find((e) => e.kind === "closest-approach");
  if (ca && pair) {
    const s = series.find((x) => x.key === "separation")!;
    let m = Infinity;
    s.values.forEach((x) => (m = Math.min(m, x)));
    push({ key: "minSep", label: "Distancia mínima", value: m, unit: "m", display: fmtDistance(m) });
  }
  if (control) controlComparison(spec, main, control, frameTimes, push);
  push({ key: "simTime", label: "Tiempo simulado", value: frameTimes[F - 1], unit: "s", display: fmtDuration(frameTimes[F - 1]) });

  const d = main.diagnostics;
  const validation = spec.validation;
  const out: SimOutput = {
    scenarioId: spec.id,
    engine: "orbital",
    validation,
    frameTimes,
    frameCenter: model.frameCenter,
    bodies,
    baselineBodies: control ? toTracks(spec, control) : undefined,
    particles: main.particles
      ? packParticles(main.particles)
      : undefined,
    events: main.events.sort((a, b) => a.t - b.t),
    series,
    results,
    diagnostics: d,
    capabilities: orbitalEngine.capabilities,
    assumptions: spec.assumptions,
    extra: { ...main.extra, controlFrameTimes: control ? Float64Array.from(control.frameTimes) : undefined },
    nominalPlaybackSeconds: 60,
  };
  return out;
}

function packParticles(p: NonNullable<CoreResult["particles"]>): ParticleSet {
  const per = p.count * 3;
  const pos = new Float32Array(per * p.frames.length);
  p.frames.forEach((fr, i) => pos.set(fr, i * per));
  const size = new Float32Array(p.count);
  size.set(p.size);
  const mass = new Float32Array(p.count);
  mass.set(p.mass);
  const birth = new Float32Array(p.count).fill(Infinity);
  birth.set(p.birth);
  return { count: p.count, startFrame: p.startFrame, pos, mass, size, birth };
}

/** Osculating two-body elements of body i around body j at frame f. */
function osculating(tracks: CoreResult["tracks"], i: number, j: number, f: number, mu: number) {
  const r = [0, 1, 2].map((k) => tracks[i].pos[3 * f + k] - tracks[j].pos[3 * f + k]) as V3;
  const v = [0, 1, 2].map((k) => tracks[i].vel[3 * f + k] - tracks[j].vel[3 * f + k]) as V3;
  const rn = norm(r);
  const v2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
  const energy = v2 / 2 - mu / rn;
  const h = [r[1] * v[2] - r[2] * v[1], r[2] * v[0] - r[0] * v[2], r[0] * v[1] - r[1] * v[0]];
  const h2 = h[0] ** 2 + h[1] ** 2 + h[2] ** 2;
  const e = Math.sqrt(Math.max(0, 1 + (2 * energy * h2) / (mu * mu)));
  const a = energy < 0 ? -mu / (2 * energy) : Infinity;
  return { a, e, peri: a * (1 - e), apo: energy < 0 ? a * (1 + e) : Infinity, bound: energy < 0, r: rn };
}

/** Quantitative differences between the hypothetical run and the control (real) system. */
function controlComparison(
  spec: ScenarioSpec & { model: OrbitalModel },
  main: CoreResult,
  control: CoreResult,
  frameTimes: Float64Array,
  push: (r: Omit<ResultItem, "origin"> & { origin?: ResultItem["origin"] }) => void,
) {
  const model = spec.model;
  const F = frameTimes.length - 1;
  const T = frameTimes[F];
  const removed = model.removeBody?.id;
  const sunIdx = model.bodies.findIndex((b) => b.kind === "star");
  const cF = control.frameTimes.length - 1;
  const ranked: { i: number; d: number }[] = [];
  model.bodies.forEach((b, i) => {
    if (b.id === removed || b.kind === "star") return;
    const pm = main.tracks[i].pos, pc = control.tracks[i].pos;
    if (Number.isNaN(pm[3 * F]) || Number.isNaN(pc[3 * cF])) return;
    // displacement relative to the Sun (or barycentre) so a common drift does not count
    const ref = sunIdx >= 0 ? sunIdx : -1;
    const rel = (tr: CoreResult["tracks"], g: number, k: number) => tr[i].pos[3 * g + k] - (ref >= 0 ? tr[ref].pos[3 * g + k] : 0);
    const d = Math.hypot(rel(main.tracks, F, 0) - rel(control.tracks, cF, 0), rel(main.tracks, F, 1) - rel(control.tracks, cF, 1), rel(main.tracks, F, 2) - rel(control.tracks, cF, 2));
    ranked.push({ i, d });
  });
  ranked.sort((a, b) => b.d - a.d);
  for (const { i, d } of ranked.slice(0, 6)) {
    push({ key: `disp:${model.bodies[i].id}`, label: `${model.bodies[i].name}: desvío respecto del sistema real tras ${fmtDuration(T)}`, value: d, unit: "m", display: fmtDistance(d) });
  }
  if (sunIdx < 0) return;
  const muSun = G * model.bodies[sunIdx].mass;
  const removedSpec = model.bodies.find((b) => b.id === removed);
  model.bodies.forEach((b, i) => {
    if (i === sunIdx || b.id === removed) return;
    const primary = b.initial.type === "orbit" ? b.initial.primary : null;
    const freed = !!removed && primary === removed;
    const isPlanet = primary === model.bodies[sunIdx].id;
    if (!freed && !(isPlanet && ["earth", "saturn", "mars"].includes(b.catalogId ?? ""))) return;
    if (Number.isNaN(main.tracks[i].pos[3 * F])) return;
    const em = osculating(main.tracks, i, sunIdx, F, muSun + G * b.mass);
    if (freed) {
      push({
        key: `freed:${b.id}`,
        label: em.bound ? `${b.name} (antes luna de ${art(removedSpec?.name ?? "")}) ahora orbita al Sol` : `${b.name} (antes luna de ${art(removedSpec?.name ?? "")})`,
        value: em.e,
        unit: "",
        display: em.bound ? `perihelio ${fmtDistance(em.peri)}, afelio ${fmtDistance(em.apo)} (e = ${fmtNum(em.e, 3)})` : `queda en órbita hiperbólica (e = ${fmtNum(em.e, 3)}): escapa del Sistema Solar`,
      });
    } else {
      const ec = osculating(control.tracks, i, sunIdx, cF, muSun + G * b.mass);
      push({
        key: `da:${b.id}`,
        label: `${b.name}: cambio del semieje mayor de la órbita`,
        value: em.a - ec.a,
        unit: "m",
        display: `${em.a - ec.a >= 0 ? "+" : "−"}${fmtDistance(Math.abs(em.a - ec.a))} (${fmtNum((100 * (em.a - ec.a)) / ec.a, 3)} %)`,
      });
      push({ key: `de:${b.id}`, label: `${b.name}: excentricidad (real → hipotética)`, value: em.e - ec.e, unit: "", display: `${fmtNum(ec.e, 4)} → ${fmtNum(em.e, 4)}` });
    }
  });
}

function gravityOffResults(
  spec: ScenarioSpec & { model: OrbitalModel },
  main: CoreResult,
  frameTimes: Float64Array,
  push: (r: Omit<ResultItem, "origin"> & { origin?: ResultItem["origin"] }) => void,
) {
  const model = spec.model;
  const earthIdx = model.bodies.findIndex((b) => b.catalogId === "earth");
  const moonIdx = model.bodies.findIndex((b) => b.catalogId === "moon");
  const tOff = main.extra.gravityOffAt!;
  const T = frameTimes[frameTimes.length - 1] - tOff;
  if (earthIdx >= 0) {
    const e = model.bodies[earthIdx];
    const vEq = (2 * Math.PI * e.radius) / Math.abs(e.rotationPeriod);
    push({ key: "vEq", label: "Velocidad de un objeto en el ecuador (sale despedido tangencialmente)", value: vEq, unit: "m/s", display: fmtSpeed(vEq), origin: "derived" });
    const lift = Math.sqrt(e.radius ** 2 + (vEq * HOUR) ** 2) - e.radius;
    push({ key: "lift1h", label: "Altura alcanzada en 1 h por un objeto suelto en el ecuador", value: lift, unit: "m", display: fmtDistance(lift), origin: "derived" });
    // thermal speed of N2 at 288 K (mean speed of Maxwell-Boltzmann)
    const vth = Math.sqrt((8 * 1.380649e-23 * 288) / (Math.PI * 28 * 1.66054e-27));
    push({ key: "vth", label: "Velocidad media de las moléculas de aire (N₂, 288 K)", value: vth, unit: "m/s", display: fmtSpeed(vth), origin: "derived" });
    push({ key: "atmDay", label: "Expansión de la atmósfera en 1 día (sin gravedad que la retenga)", value: vth * DAY, unit: "m", display: fmtDistance(vth * DAY), origin: "derived" });
    main.extra.atmosphereEscape = { bodyId: e.id, vThermal: vth, startT: tOff };
  }
  if (earthIdx >= 0 && moonIdx >= 0 && T > 0) {
    const tr = main.tracks;
    const F = frameTimes.length - 1;
    const d = Math.hypot(
      tr[moonIdx].pos[3 * F] - tr[earthIdx].pos[3 * F],
      tr[moonIdx].pos[3 * F + 1] - tr[earthIdx].pos[3 * F + 1],
      tr[moonIdx].pos[3 * F + 2] - tr[earthIdx].pos[3 * F + 2],
    );
    push({ key: "moonFinal", label: `Distancia Tierra–Luna tras ${fmtDuration(T)}`, value: d, unit: "m", display: fmtDistance(d) });
  }
}

export const orbitalEngine: Engine = {
  id: "orbital",
  name: "Motor gravitacional N-cuerpos",
  description:
    "Integra la gravitación newtoniana entre todos los cuerpos masivos (Dormand–Prince 5(4) adaptativo, RK4 o leapfrog simpléctico), detecta colisiones con localización exacta del contacto y sigue los escombros como partículas balísticas.",
  capabilities: {
    computes: [
      "Trayectorias por gravitación universal (N cuerpos)",
      "Instante, velocidad y ángulo exactos de contacto",
      "Conservación de energía y momento (verificada en cada corrida)",
      "Órbitas balísticas de los escombros en el campo de los cuerpos masivos",
      "Transferencia de momento angular al cuerpo remanente",
    ],
    approximates: [
      "Resultado de la colisión (Leinhardt & Stewart 2012)",
      "Masa y velocidades de la eyecta (Housen & Holsapple 2011)",
      "Cráteres (Collins et al. 2005)",
      "Calentamiento y fusión (eficiencia térmica supuesta del 50 %)",
      "Disgregación por marea (límite de Roche + tiempo dinámico)",
    ],
    notModeled: [
      "Deformación y flujo hidrodinámico de los cuerpos (requiere SPH)",
      "Autogravedad de los escombros y formación de nuevas lunas",
      "Efectos relativistas, presión de radiación y mareas sobre las órbitas",
      "Atmósferas durante la entrada (salvo nota)",
    ],
  },
  run: (spec, progress, cancel) => runOrbital(spec as ScenarioSpec & { model: OrbitalModel }, progress, cancel),
};


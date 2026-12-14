/**
 * Resolves high-level initial conditions (orbital elements, approach geometry) into
 * Cartesian state vectors in an inertial frame (SI, ecliptic: x-y plane, z = north).
 */
import { DEG, G } from "../core/constants";
import { add, norm, normalize, cross, scale, sub, type V3, perpendicular } from "../core/vec";
import type { BodySpec, OrbitalModel } from "../protocol/schema";

export interface ResolvedBody {
  spec: BodySpec;
  mass: number;
  radius: number;
  position: V3;
  velocity: V3;
}

/** Solve Kepler's equation E - e sin E = M (elliptic) by Newton iteration. */
export function solveKepler(M: number, e: number): number {
  let Mn = M % (2 * Math.PI);
  if (Mn < 0) Mn += 2 * Math.PI;
  let E = e < 0.8 ? Mn : Math.PI;
  for (let k = 0; k < 50; k++) {
    const f = E - e * Math.sin(E) - Mn;
    const fp = 1 - e * Math.cos(E);
    const dE = -f / fp;
    E += dE;
    if (Math.abs(dE) < 1e-14) break;
  }
  return E;
}

/** Keplerian elements (angles in degrees) → state relative to the primary. */
export function elementsToState(
  mu: number,
  a: number,
  e: number,
  iDeg: number,
  nodeDeg: number,
  periDeg: number,
  meanAnomalyDeg: number,
): { r: V3; v: V3 } {
  const E = solveKepler(meanAnomalyDeg * DEG, e);
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const sq = Math.sqrt(1 - e * e);
  // perifocal coordinates
  const xp = a * (cosE - e);
  const yp = a * sq * sinE;
  const rmag = a * (1 - e * cosE);
  const n = Math.sqrt(mu / (a * a * a));
  const vxp = (-a * n * sinE * a) / rmag;
  const vyp = (a * n * sq * cosE * a) / rmag;
  const O = nodeDeg * DEG;
  const w = periDeg * DEG;
  const inc = iDeg * DEG;
  const cO = Math.cos(O), sO = Math.sin(O), cw = Math.cos(w), sw = Math.sin(w), ci = Math.cos(inc), si = Math.sin(inc);
  const R11 = cO * cw - sO * sw * ci;
  const R12 = -cO * sw - sO * cw * ci;
  const R21 = sO * cw + cO * sw * ci;
  const R22 = -sO * sw + cO * cw * ci;
  const R31 = sw * si;
  const R32 = cw * si;
  return {
    r: [R11 * xp + R12 * yp, R21 * xp + R22 * yp, R31 * xp + R32 * yp],
    v: [R11 * vxp + R12 * vyp, R21 * vxp + R22 * vyp, R31 * vxp + R32 * vyp],
  };
}

/** Unit vector from longitude/latitude (deg) in the scene frame. */
export function dirFromLonLat(lonDeg: number, latDeg: number): V3 {
  const lon = lonDeg * DEG;
  const lat = latDeg * DEG;
  return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
}

export function resolveBodies(model: Pick<OrbitalModel, "bodies">, zeroMomentum = true): ResolvedBody[] {
  const specs = model.bodies;
  const out = new Map<string, ResolvedBody>();
  const pending = new Set(specs.map((b) => b.id));
  let guard = specs.length + 2;
  while (pending.size && guard-- > 0) {
    for (const b of specs) {
      if (!pending.has(b.id)) continue;
      const init = b.initial;
      let position: V3;
      let velocity: V3;
      if (init.type === "origin") {
        position = [0, 0, 0];
        velocity = [0, 0, 0];
      } else if (init.type === "state") {
        position = [...init.position] as V3;
        velocity = [...init.velocity] as V3;
      } else if (init.type === "orbit") {
        const p = out.get(init.primary);
        if (!p) continue;
        const mu = G * (p.mass + b.mass);
        const st = elementsToState(mu, init.a, init.e, init.i, init.node, init.peri, init.meanAnomaly);
        position = add(p.position, st.r);
        velocity = add(p.velocity, st.v);
      } else {
        const t = out.get(init.target);
        if (!t) continue;
        const dir = dirFromLonLat(init.lon, init.lat); // from target to body
        position = add(t.position, scale(dir, init.distance));
        const rel = approachVelocity(
          G * (t.mass + b.mass),
          init.distance,
          init.speed,
          init.impactParameter,
          t.radius + b.radius,
          dir,
        );
        velocity = add(t.velocity, rel);
      }
      out.set(b.id, { spec: b, mass: b.mass, radius: b.radius, position, velocity });
      pending.delete(b.id);
    }
  }
  if (pending.size) throw new Error(`No se pudieron resolver las condiciones iniciales de: ${[...pending].join(", ")}`);
  const list = specs.map((b) => out.get(b.id)!);
  if (zeroMomentum) {
    let M = 0;
    let p: V3 = [0, 0, 0];
    let r: V3 = [0, 0, 0];
    for (const b of list) {
      M += b.mass;
      p = add(p, scale(b.velocity, b.mass));
      r = add(r, scale(b.position, b.mass));
    }
    const vcm = scale(p, 1 / M);
    const rcm = scale(r, 1 / M);
    for (const b of list) {
      b.velocity = sub(b.velocity, vcm);
      b.position = sub(b.position, rcm);
    }
  }
  return list;
}

/**
 * Relative velocity for a body at distance d (direction `dir` from the target) such that the
 * two-body trajectory reaches contact (r = Rc) with impact parameter b = sin(impact angle).
 * Uses conservation of energy and angular momentum (exact for the two-body problem).
 */
export function approachVelocity(mu: number, d: number, speed: number, b: number, Rc: number, dir: V3): V3 {
  const inward = scale(dir, -1);
  const tangential = perpendicular(dir);
  if (b <= 0) return scale(inward, speed);
  // contact speed from energy conservation
  const vc2 = speed * speed + 2 * mu * (1 / Rc - 1 / d);
  const h = Rc * Math.sqrt(Math.max(vc2, 0)) * Math.min(b, 0.999999);
  if (speed <= 0 || h >= d * speed) {
    // purely tangential start with the required angular momentum (falls in on an ellipse)
    const vt = h / d;
    const vr = Math.sqrt(Math.max(speed * speed - vt * vt, 0));
    return add(scale(tangential, vt), scale(inward, vr));
  }
  const sinA = h / (d * speed);
  const cosA = Math.sqrt(1 - sinA * sinA);
  return add(scale(inward, speed * cosA), scale(tangential, speed * sinA));
}

/** Spin axis (unit) for a body: tilt from ecliptic north toward +x. */
export function spinAxis(tiltDeg: number): V3 {
  const t = tiltDeg * DEG;
  return normalize([Math.sin(t), 0, Math.cos(t)]);
}

export const angularMomentumOf = (bodies: { mass: number; position: V3; velocity: V3 }[]): V3 =>
  bodies.reduce<V3>((acc, b) => add(acc, scale(cross(b.position, b.velocity), b.mass)), [0, 0, 0]);

export const distance = (a: V3, b: V3) => norm(sub(a, b));

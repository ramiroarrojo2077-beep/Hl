/**
 * Numerical integrators for first-order systems y' = f(t, y), state stored in Float64Array.
 *
 * - leapfrog (kick-drift-kick): symplectic, 2nd order, time-reversible; excellent long-term energy
 *   behaviour for conservative orbits with a fixed step.
 * - rk4: classical 4th-order Runge-Kutta, fixed step.
 * - dopri5: Dormand-Prince 5(4) embedded pair with adaptive step-size control (the method behind
 *   MATLAB ode45 / SciPy RK45). Default for scenarios with close encounters and collisions.
 */

export type Deriv = (t: number, y: Float64Array, dy: Float64Array) => void;

/** Leapfrog KDK for a second-order system packed as y = [x (n), v (n)]. `acc` writes a(x, v, t). */
export function leapfrogStep(
  t: number,
  y: Float64Array,
  h: number,
  acc: (t: number, x: Float64Array, v: Float64Array, a: Float64Array) => void,
  work: { a: Float64Array; x: Float64Array; v: Float64Array },
): void {
  const n = y.length / 2;
  const { a, x, v } = work;
  for (let i = 0; i < n; i++) {
    x[i] = y[i];
    v[i] = y[n + i];
  }
  acc(t, x, v, a);
  for (let i = 0; i < n; i++) v[i] += 0.5 * h * a[i];
  for (let i = 0; i < n; i++) x[i] += h * v[i];
  acc(t + h, x, v, a);
  for (let i = 0; i < n; i++) v[i] += 0.5 * h * a[i];
  for (let i = 0; i < n; i++) {
    y[i] = x[i];
    y[n + i] = v[i];
  }
}

export class RK4 {
  private k1: Float64Array;
  private k2: Float64Array;
  private k3: Float64Array;
  private k4: Float64Array;
  private tmp: Float64Array;
  constructor(n: number) {
    this.k1 = new Float64Array(n);
    this.k2 = new Float64Array(n);
    this.k3 = new Float64Array(n);
    this.k4 = new Float64Array(n);
    this.tmp = new Float64Array(n);
  }
  step(f: Deriv, t: number, y: Float64Array, h: number): void {
    const { k1, k2, k3, k4, tmp } = this;
    const n = y.length;
    f(t, y, k1);
    for (let i = 0; i < n; i++) tmp[i] = y[i] + 0.5 * h * k1[i];
    f(t + 0.5 * h, tmp, k2);
    for (let i = 0; i < n; i++) tmp[i] = y[i] + 0.5 * h * k2[i];
    f(t + 0.5 * h, tmp, k3);
    for (let i = 0; i < n; i++) tmp[i] = y[i] + h * k3[i];
    f(t + h, tmp, k4);
    for (let i = 0; i < n; i++) y[i] += (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
}

// Dormand-Prince 5(4) Butcher tableau
const c2 = 1 / 5, c3 = 3 / 10, c4 = 4 / 5, c5 = 8 / 9;
const a21 = 1 / 5;
const a31 = 3 / 40, a32 = 9 / 40;
const a41 = 44 / 45, a42 = -56 / 15, a43 = 32 / 9;
const a51 = 19372 / 6561, a52 = -25360 / 2187, a53 = 64448 / 6561, a54 = -212 / 729;
const a61 = 9017 / 3168, a62 = -355 / 33, a63 = 46732 / 5247, a64 = 49 / 176, a65 = -5103 / 18656;
const b1 = 35 / 384, b3 = 500 / 1113, b4 = 125 / 192, b5 = -2187 / 6784, b6 = 11 / 84;
// error coefficients (5th order minus 4th order)
const e1 = 71 / 57600, e3 = -71 / 16695, e4 = 71 / 1920, e5 = -17253 / 339200, e6 = 22 / 525, e7 = -1 / 40;

export interface Dopri5Result {
  accepted: boolean;
  /** Suggested next step. */
  hNext: number;
  err: number;
}

export class Dopri5 {
  k1: Float64Array; k2: Float64Array; k3: Float64Array; k4: Float64Array; k5: Float64Array; k6: Float64Array; k7: Float64Array;
  yNew: Float64Array;
  tmp: Float64Array;
  /** Per-component absolute tolerance scale (set by the caller). */
  atol: Float64Array;
  rtol: number;
  private fsal = false;
  constructor(n: number, rtol: number, atol: Float64Array) {
    this.k1 = new Float64Array(n); this.k2 = new Float64Array(n); this.k3 = new Float64Array(n);
    this.k4 = new Float64Array(n); this.k5 = new Float64Array(n); this.k6 = new Float64Array(n);
    this.k7 = new Float64Array(n);
    this.yNew = new Float64Array(n);
    this.tmp = new Float64Array(n);
    this.atol = atol;
    this.rtol = rtol;
  }
  /** Invalidate first-same-as-last cache (call after the state was modified externally). */
  reset(): void {
    this.fsal = false;
  }
  /**
   * Attempt one step of size h from (t, y). On acceptance y is updated in place.
   * Returns acceptance and the recommended next step size.
   */
  step(f: Deriv, t: number, y: Float64Array, h: number): Dopri5Result {
    const n = y.length;
    const { k1, k2, k3, k4, k5, k6, k7, yNew, tmp } = this;
    if (!this.fsal) f(t, y, k1);
    for (let i = 0; i < n; i++) tmp[i] = y[i] + h * a21 * k1[i];
    f(t + c2 * h, tmp, k2);
    for (let i = 0; i < n; i++) tmp[i] = y[i] + h * (a31 * k1[i] + a32 * k2[i]);
    f(t + c3 * h, tmp, k3);
    for (let i = 0; i < n; i++) tmp[i] = y[i] + h * (a41 * k1[i] + a42 * k2[i] + a43 * k3[i]);
    f(t + c4 * h, tmp, k4);
    for (let i = 0; i < n; i++) tmp[i] = y[i] + h * (a51 * k1[i] + a52 * k2[i] + a53 * k3[i] + a54 * k4[i]);
    f(t + c5 * h, tmp, k5);
    for (let i = 0; i < n; i++)
      tmp[i] = y[i] + h * (a61 * k1[i] + a62 * k2[i] + a63 * k3[i] + a64 * k4[i] + a65 * k5[i]);
    f(t + h, tmp, k6);
    for (let i = 0; i < n; i++)
      yNew[i] = y[i] + h * (b1 * k1[i] + b3 * k3[i] + b4 * k4[i] + b5 * k5[i] + b6 * k6[i]);
    f(t + h, yNew, k7);
    let err = 0;
    for (let i = 0; i < n; i++) {
      const ei = h * (e1 * k1[i] + e3 * k3[i] + e4 * k4[i] + e5 * k5[i] + e6 * k6[i] + e7 * k7[i]);
      const sc = this.atol[i] + this.rtol * Math.max(Math.abs(y[i]), Math.abs(yNew[i]));
      const r = ei / sc;
      err += r * r;
    }
    err = Math.sqrt(err / n);
    if (!Number.isFinite(err)) return { accepted: false, hNext: h * 0.1, err };
    const fac = err === 0 ? 5 : Math.min(5, Math.max(0.2, 0.9 * Math.pow(err, -0.2)));
    if (err <= 1) {
      y.set(yNew);
      k1.set(k7); // FSAL
      this.fsal = true;
      return { accepted: true, hNext: h * fac, err };
    }
    this.fsal = true; // k1 still valid for the same (t, y)
    return { accepted: false, hNext: h * Math.min(1, fac), err };
  }
}

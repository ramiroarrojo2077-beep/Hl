/**
 * Timeline & playback clock.
 *
 * Three different times are kept strictly apart:
 *  - simulation time  t   (seconds of physical time inside the experiment, from the engine)
 *  - presentation time p  (seconds of playback at 1x)
 *  - real time            (wall clock; p advances by realDt × speed)
 *
 * Playback speed never changes the physics: the engine output is fixed, playback only chooses
 * which instant to display. "Adaptive" presentation spends more playback time where the engine
 * stored dense frames (close approaches, impacts), like a slow-motion camera; "linear" maps
 * p ∝ t. Both clocks are always shown to the user.
 */
import type { BodyTrack, SimOutput } from "../engines/types";

export const SPEEDS = [0.25, 0.5, 1, 2, 5, 10, 50, 100, 1000] as const;
export type TimeMapping = "adaptive" | "linear";

export class Timeline {
  readonly n: number;
  readonly frameTimes: Float64Array;
  /** cumulative presentation time per frame */
  private p: Float64Array;
  readonly duration: number; // presentation seconds at 1x

  constructor(out: SimOutput, mapping: TimeMapping = "adaptive", alpha = 0.3) {
    this.frameTimes = out.frameTimes;
    this.n = out.frameTimes.length;
    this.duration = out.nominalPlaybackSeconds;
    this.p = new Float64Array(this.n);
    const ft = out.frameTimes;
    const total = ft[this.n - 1] - ft[0] || 1;
    let acc = 0;
    for (let i = 1; i < this.n; i++) {
      const dt = Math.max(ft[i] - ft[i - 1], 0);
      acc += mapping === "linear" ? dt / total : Math.pow(dt / total, alpha);
      this.p[i] = acc;
    }
    const scale = acc > 0 ? this.duration / acc : 0;
    for (let i = 0; i < this.n; i++) this.p[i] *= scale;
  }

  /** Fractional frame index for a presentation time. */
  frameAtPresentation(p: number): number {
    const P = this.p;
    if (p <= 0 || this.n < 2) return 0;
    if (p >= P[this.n - 1]) return this.n - 1;
    let lo = 0, hi = this.n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (P[mid] <= p) lo = mid; else hi = mid;
    }
    const span = P[hi] - P[lo];
    return lo + (span > 0 ? (p - P[lo]) / span : 0);
  }

  presentationAtFrame(f: number): number {
    const i = Math.max(0, Math.min(this.n - 1, Math.floor(f)));
    const u = f - i;
    return i >= this.n - 1 ? this.p[this.n - 1] : this.p[i] + u * (this.p[i + 1] - this.p[i]);
  }

  simTimeAtFrame(f: number): number {
    const i = Math.max(0, Math.min(this.n - 1, Math.floor(f)));
    const u = f - i;
    return i >= this.n - 1 ? this.frameTimes[this.n - 1] : this.frameTimes[i] + u * (this.frameTimes[i + 1] - this.frameTimes[i]);
  }

  frameAtSimTime(t: number): number {
    const T = this.frameTimes;
    if (t <= T[0]) return 0;
    if (t >= T[this.n - 1]) return this.n - 1;
    let lo = 0, hi = this.n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (T[mid] <= t) lo = mid; else hi = mid;
    }
    return lo + (t - T[lo]) / (T[hi] - T[lo] || 1);
  }

  /** Simulation seconds shown per real second at the current position and speed. */
  rate(f: number, speed: number): number {
    const i = Math.max(0, Math.min(this.n - 2, Math.floor(f)));
    const dp = this.p[i + 1] - this.p[i];
    const dt = this.frameTimes[i + 1] - this.frameTimes[i];
    return dp > 0 ? (dt / dp) * speed : 0;
  }
}

/**
 * Body position at fractional frame f by cubic Hermite interpolation using the engine's own
 * velocities (exact at frames, C¹ between them). Returns false if the body does not exist.
 */
export function bodyStateAt(b: BodyTrack, tl: Timeline, f: number, out: number[]): boolean {
  const n = tl.n;
  let i = Math.floor(f);
  if (i >= n - 1) i = n - 2;
  if (i < 0) i = 0;
  const u = Math.min(Math.max(f - i, 0), 1);
  const a = i * 3, c = (i + 1) * 3;
  const p0x = b.pos[a];
  const p1x = b.pos[c];
  const aliveA = !Number.isNaN(p0x), aliveC = !Number.isNaN(p1x);
  if (!aliveA && !aliveC) return false;
  if (!aliveA || !aliveC) {
    // appearing/disappearing between frames: snap to the existing frame
    const k = aliveA ? a : c;
    if ((aliveA && u > 0.5) || (aliveC && u < 0.5)) return false;
    out[0] = b.pos[k]; out[1] = b.pos[k + 1]; out[2] = b.pos[k + 2];
    return true;
  }
  const h = tl.frameTimes[i + 1] - tl.frameTimes[i];
  const u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  for (let k = 0; k < 3; k++) {
    out[k] = h00 * b.pos[a + k] + h10 * h * b.vel[a + k] + h01 * b.pos[c + k] + h11 * h * b.vel[c + k];
  }
  return true;
}

export function bodyScalarAt(arr: Float32Array | Float64Array, f: number): number {
  const n = arr.length;
  const i = Math.max(0, Math.min(n - 1, Math.floor(f)));
  if (i >= n - 1) return arr[n - 1];
  const u = f - i;
  const a = arr[i], b = arr[i + 1];
  if (Number.isNaN(a)) return b;
  if (Number.isNaN(b)) return a;
  return a + u * (b - a);
}

export function seriesAt(values: Float64Array, f: number): number {
  return bodyScalarAt(values, f);
}

/** Playback controller (UI-independent; drive with tick(realDt)). */
export class Playback {
  pTime = 0;
  speed = 1;
  playing = false;
  constructor(public tl: Timeline) {}
  get frame() { return this.tl.frameAtPresentation(this.pTime); }
  get simTime() { return this.tl.simTimeAtFrame(this.frame); }
  get atEnd() { return this.pTime >= this.tl.duration - 1e-9; }
  tick(realDt: number) {
    if (!this.playing) return;
    this.pTime = Math.min(this.tl.duration, this.pTime + realDt * this.speed);
    if (this.atEnd) this.playing = false;
  }
  play() { if (this.atEnd) this.pTime = 0; this.playing = true; }
  pause() { this.playing = false; }
  restart() { this.pTime = 0; }
  seekFraction(x: number) { this.pTime = Math.max(0, Math.min(1, x)) * this.tl.duration; }
  seekSimTime(t: number) { this.pTime = this.tl.presentationAtFrame(this.tl.frameAtSimTime(t)); }
  /** Step one stored frame forward/backward (exact engine frames). */
  step(dir: 1 | -1) {
    this.playing = false;
    const f = this.frame;
    const target = dir > 0 ? Math.min(this.tl.n - 1, Math.floor(f + 1e-6) + 1) : Math.max(0, Math.ceil(f - 1e-6) - 1);
    this.pTime = this.tl.presentationAtFrame(target);
  }
}

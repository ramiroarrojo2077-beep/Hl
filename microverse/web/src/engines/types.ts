/**
 * Common output format of every scientific engine. The renderer, the charts, the explanation
 * generator and the narrator consume ONLY this structure — they never compute physics themselves.
 */
import type { EngineModel, ScenarioSpec, ValidationLevel } from "../protocol/schema";

export interface TrackMeta {
  id: string;
  name: string;
  kind: string;
  composition: string;
  appearance: string;
  rotationPeriod: number;
  axialTilt: number;
  luminosity?: number;
  temperature?: number;
  catalogId?: string;
}

/** A massive body followed frame by frame (positions are inertial, SI). */
export interface BodyTrack extends TrackMeta {
  /** 3 values per frame; NaN when the body does not exist at that frame. */
  pos: Float64Array;
  vel: Float64Array;
  mass: Float32Array;
  radius: Float32Array;
}

/** Many light particles (debris). Positions relative to the frame-centre body at each frame. */
export interface ParticleSet {
  count: number;
  /** First frame index stored. */
  startFrame: number;
  /** 3 floats per particle per stored frame; NaN for inactive. Frame f is at offset (f-startFrame)*count*3. */
  pos: Float32Array;
  /** Per-particle mass (kg) and radius (m) for rendering sizes and bookkeeping. */
  mass: Float32Array;
  size: Float32Array;
  /** Time each particle was created (s). */
  birth: Float32Array;
}

export interface SimEvent {
  t: number;
  kind:
    | "start" | "end" | "collision" | "roche" | "disruption" | "gravity-off" | "remove"
    | "closest-approach" | "milestone" | "warning" | "phase";
  title: string;
  detail: string;
  /** Narration line linked to this event (Spanish). */
  narration?: string;
  importance: 1 | 2 | 3;
}

export interface Series {
  key: string;
  label: string;
  unit: string;
  values: Float64Array; // one value per frame
  /** Optional baseline (control simulation) for comparison. */
  baseline?: Float64Array;
}

export interface ResultItem {
  key: string;
  label: string;
  value: number;
  unit: string;
  display: string;
  note?: string;
  /** "computed" by an engine, "derived" from computed values, "reference" from catalog data. */
  origin: "computed" | "derived" | "reference";
  uncertainty?: string;
}

export interface Diagnostics {
  integrator?: string;
  steps: number;
  rejectedSteps: number;
  wallTimeMs: number;
  energyDriftRel?: number;
  momentumDriftRel?: number;
  angularMomentumDriftRel?: number;
  conservationChecked: boolean;
  warnings: string[];
}

export interface CapabilityReport {
  computes: string[];
  approximates: string[];
  notModeled: string[];
}

export interface SimOutput {
  scenarioId: string;
  engine: EngineModel["engine"];
  validation: ValidationLevel;
  frameTimes: Float64Array;
  frameCenter: string; // body id or "barycenter"
  bodies: BodyTrack[];
  baselineBodies?: BodyTrack[];
  particles?: ParticleSet;
  events: SimEvent[];
  series: Series[];
  results: ResultItem[];
  diagnostics: Diagnostics;
  capabilities: CapabilityReport;
  assumptions: string[];
  /** Engine-specific data consumed by the matching scene module. */
  extra: Record<string, unknown>;
  /** Suggested presentation: seconds of playback at 1x for the whole run. */
  nominalPlaybackSeconds: number;
}

export type ProgressFn = (fraction: number, message: string) => void;

export interface Engine<M extends EngineModel = EngineModel> {
  id: M["engine"];
  name: string;
  description: string;
  capabilities: CapabilityReport;
  run(spec: ScenarioSpec & { model: M }, progress: ProgressFn, shouldCancel: () => boolean): SimOutput;
}

export class SimCancelled extends Error {
  constructor() {
    super("Simulación cancelada");
  }
}

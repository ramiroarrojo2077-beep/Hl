/**
 * Engine registry: the single entry point that turns a validated ScenarioSpec into a SimOutput.
 * New scientific modules register here (one Engine per model type in the protocol).
 */
import { parseScenario, type EngineId, type ScenarioSpec } from "../protocol/schema";
import { orbitalEngine } from "./orbital/engine";
import { relativityEngine } from "./relativity";
import { rotationEngine } from "./rotation";
import { thermoEngine } from "./thermo";
import { colonyEngine } from "./colony";
import type { Engine, ProgressFn, SimOutput } from "./types";

export const ENGINES: Record<EngineId, Engine> = {
  orbital: orbitalEngine as unknown as Engine,
  relativity: relativityEngine,
  rotation: rotationEngine,
  thermo: thermoEngine,
  colony: colonyEngine,
};

export class SpecInvalidError extends Error {
  constructor(readonly errors: string[]) {
    super("Parámetros inválidos: " + errors.join("; "));
  }
}

/** Rough cost estimate (body-steps) used to warn before heavy runs and to pick local vs remote. */
export function estimateCost(spec: ScenarioSpec): { units: number; heavy: boolean; note: string } {
  const m = spec.model;
  if (m.engine !== "orbital") return { units: 1, heavy: false, note: "" };
  const n = m.bodies.length;
  const frag = m.collisions === "fragment" ? Math.min(m.maxFragments, spec.complexity === "advanced" ? 1200 : spec.complexity === "basic" ? 160 : 450) : 0;
  const pairs = (n * (n - 1)) / 2 + n * frag;
  // adaptive integrators take ~ a few hundred steps per shortest orbit; use timestep as a proxy
  const steps = Math.min(m.duration / Math.max(m.timestep, 1), 5e6);
  const units = pairs * steps;
  const heavy = units > 4e8;
  return { units, heavy, note: heavy ? "Simulación pesada: puede tardar más de un minuto en este dispositivo." : "" };
}

/** Validate and run synchronously (used inside the worker, in tests and in the remote server). */
export function runSpec(input: unknown, progress: ProgressFn, shouldCancel: () => boolean): SimOutput {
  const parsed = parseScenario(input);
  if (!parsed.ok) throw new SpecInvalidError(parsed.errors);
  const spec = parsed.value;
  const engine = ENGINES[spec.model.engine];
  if (!engine) throw new SpecInvalidError([`No existe un motor para "${spec.model.engine}".`]);
  const out = engine.run(spec as never, progress, shouldCancel);
  // final sanity: a result must never carry NaN/Infinity silently
  const bad = out.results.filter((r) => !Number.isFinite(r.value));
  if (bad.length) out.diagnostics.warnings.push(`Resultados no finitos descartados: ${bad.map((b) => b.label).join(", ")}`);
  out.results = out.results.filter((r) => Number.isFinite(r.value));
  return out;
}

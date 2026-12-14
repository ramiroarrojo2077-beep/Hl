/**
 * MICROVERSE Scenario Protocol v1.
 *
 * This is the ONLY contract between the interpretation layer (local NLU or Claude) and the
 * scientific engines. Everything that reaches an engine has been parsed by these zod schemas,
 * so: no free-form code, bounded numeric ranges, SI units everywhere.
 */
import { z } from "zod";

export const SCHEMA_VERSION = 1;

const finite = () => z.number().refine(Number.isFinite, "debe ser un número finito");
const pos = (max: number) => finite().positive().max(max);

export const Vec3 = z.tuple([finite(), finite(), finite()]);
export const Id = z.string().regex(/^[a-z0-9][a-z0-9-]{0,40}$/, "id inválido");

export const ValidationLevel = z.enum(["validated", "approximate", "conceptual", "speculative"]);
export type ValidationLevel = z.infer<typeof ValidationLevel>;

export const Complexity = z.enum(["basic", "intermediate", "advanced"]);
export type Complexity = z.infer<typeof Complexity>;

export const Composition = z.enum(["stellar", "gas", "ice-giant", "rocky", "icy", "iron", "rubble", "cometary"]);
export const BodyKind = z.enum(["star", "planet", "dwarf", "moon", "asteroid", "comet", "fragment", "spacecraft"]);

/** How a body's initial position/velocity is specified. Resolved to state vectors by scenario/resolve.ts. */
export const InitialState = z.discriminatedUnion("type", [
  z.object({ type: z.literal("origin") }),
  z.object({ type: z.literal("state"), position: Vec3, velocity: Vec3 }),
  z.object({
    type: z.literal("orbit"),
    primary: Id,
    a: pos(1e15), // semi-major axis, m
    e: z.number().min(0).max(0.99),
    i: z.number().min(-180).max(180).default(0), // deg
    node: z.number().min(-360).max(360).default(0),
    peri: z.number().min(-360).max(360).default(0),
    meanAnomaly: z.number().min(-360).max(360).default(0),
  }),
  z.object({
    type: z.literal("approach"),
    target: Id,
    distance: pos(1e15), // centre-to-centre, m
    speed: z.number().min(0).max(3e7), // relative speed, m/s (Newtonian engine: < 0.1 c)
    /** 0 = head-on, 1 = grazing (impact parameter / (R1+R2)), >1 = miss. */
    impactParameter: z.number().min(0).max(5).default(0),
    /** Direction from target to the body, as longitude/latitude in the scene frame (deg). */
    lon: z.number().min(-360).max(360).default(0),
    lat: z.number().min(-90).max(90).default(0),
  }),
]);
export type InitialState = z.infer<typeof InitialState>;

export const BodySpec = z.object({
  id: Id,
  name: z.string().min(1).max(60),
  catalogId: z.string().max(40).optional(),
  kind: BodyKind,
  composition: Composition,
  mass: z.number().min(1).max(1e33),
  radius: z.number().min(0.1).max(5e10),
  rotationPeriod: z.number().min(-1e10).max(1e10).default(86_400),
  axialTilt: z.number().min(0).max(180).default(0),
  luminosity: z.number().min(0).max(1e33).optional(),
  temperature: z.number().min(0).max(1e5).optional(),
  appearance: z.string().max(40),
  initial: InitialState,
});
export type BodySpec = z.infer<typeof BodySpec>;

export const Integrator = z.enum(["leapfrog", "rk4", "dopri5"]);
export type Integrator = z.infer<typeof Integrator>;

export const OrbitalModel = z.object({
  engine: z.literal("orbital"),
  bodies: z.array(BodySpec).min(1).max(40),
  duration: pos(1e13), // s of simulated time
  integrator: Integrator.default("dopri5"),
  timestep: pos(1e9).default(600), // s, fixed-step integrators and initial step for dopri5
  tolerance: z.number().min(1e-14).max(1e-4).default(1e-10), // relative error per step (dopri5)
  collisions: z.enum(["fragment", "merge", "none"]).default("fragment"),
  rocheDisruption: z.boolean().default(true),
  frameCenter: z.string().max(40).default("barycenter"),
  focus: z.string().max(40).optional(),
  /** Gravity switched off at t >= at (s). */
  gravityOff: z.object({ at: z.number().min(0) }).optional(),
  /** A body ceases to exist at time `at`. */
  removeBody: z.object({ id: Id, at: z.number().min(0) }).optional(),
  /** Hypothetical tangential braking that drives a body toward a primary (not a natural force). */
  decay: z.object({ body: Id, primary: Id, timescale: pos(1e13) }).optional(),
  /** Run a control simulation without the hypothetical change, to compare. */
  baseline: z.boolean().default(false),
  /** Bodies of the control run when they differ from `bodies` (e.g. the real, unmodified system). Same ids, same order. */
  controlBodies: z.array(BodySpec).max(40).optional(),
  /** Simulated time to keep running after the first collision. */
  afterImpact: z.number().min(0).max(1e9).default(6 * 3600),
  maxFragments: z.number().int().min(0).max(4000).default(600),
  /** Direction of sunlight in the scene when the Sun is not simulated. */
  sunDirection: Vec3.default([1, 0.15, 0.35]),
  /** Visual-only: radius exaggeration factor for rendering (does not affect physics). */
  visualRadiusScale: z.number().min(1).max(5000).default(1),
});
export type OrbitalModel = z.infer<typeof OrbitalModel>;

export const RelativityModel = z.object({
  engine: z.literal("relativity"),
  profile: z.enum(["cruise", "accelerate-flip"]).default("cruise"),
  beta: z.number().min(0).max(0.999999999), // v/c for cruise
  properAcceleration: z.number().min(0.01).max(1000).default(9.80665), // m/s^2 for accelerate-flip
  distance: pos(1e26), // m, in the departure frame
  destination: z.string().max(60).default("Próxima Centauri"),
  objectLength: pos(1e6).default(100), // m (rest length)
  objectMass: pos(1e12).default(1e6), // kg (rest mass)
});
export type RelativityModel = z.infer<typeof RelativityModel>;

export const RotationModel = z.object({
  engine: z.literal("rotation"),
  body: z.string().max(40).default("earth"),
  mode: z.enum(["instant", "gradual"]).default("instant"),
  stopDuration: z.number().min(0).max(1e12).default(0), // s to brake the solid body (gradual)
  /** e-folding time for the atmosphere to lose its momentum by surface friction (model parameter). */
  atmosphereDragTimescale: pos(1e9).default(2.5 * 86_400),
  duration: pos(1e10).default(5 * 86_400),
});
export type RotationModel = z.infer<typeof RotationModel>;

export const ThermoModel = z.object({
  engine: z.literal("thermo"),
  freezeFraction: z.number().min(0).max(1).default(1),
  initialOceanTemperature: z.number().min(271).max(320).default(276.7), // K (mean ~3.5 °C)
  iceAlbedo: z.number().min(0.2).max(0.9).default(0.6),
  oceanAlbedo: z.number().min(0.02).max(0.3).default(0.06),
  years: z.number().min(1).max(2000).default(200),
  co2Forcing: z.number().min(-20).max(40).default(0), // W/m^2 extra radiative forcing
});
export type ThermoModel = z.infer<typeof ThermoModel>;

export const ColonyModel = z.object({
  engine: z.literal("colony"),
  body: z.string().max(40).default("mars"),
  population: z.number().int().min(1).max(1e7).default(1000),
  domeRadius: z.number().min(5).max(5000).default(150), // m
  internalPressure: z.number().min(1e4).max(2e5).default(70_000), // Pa (habitats ~ 0.7 atm)
  projectileSpeed: z.number().min(0.1).max(200).default(20), // m/s
  projectileAngle: z.number().min(1).max(89).default(45), // deg
  projectileMass: z.number().min(0.01).max(1000).default(0.43), // kg (football)
  projectileDiameter: z.number().min(0.01).max(5).default(0.22), // m
  powerPerPerson: z.number().min(100).max(1e5).default(5000), // W
});
export type ColonyModel = z.infer<typeof ColonyModel>;

export const EngineModel = z.discriminatedUnion("engine", [
  OrbitalModel,
  RelativityModel,
  RotationModel,
  ThermoModel,
  ColonyModel,
]);
export type EngineModel = z.infer<typeof EngineModel>;
export type EngineId = EngineModel["engine"];

export const Category = z.enum([
  "universo", "astronomia", "fisica", "geologia", "naturaleza", "tecnologia", "ingenieria", "hipotetico",
]);
export type Category = z.infer<typeof Category>;

export const ScenarioSpec = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().max(80),
  title: z.string().min(1).max(120),
  question: z.string().max(600),
  summary: z.string().max(600),
  template: z.string().max(40),
  category: Category,
  model: EngineModel,
  validation: ValidationLevel,
  assumptions: z.array(z.string().max(300)).max(20),
  complexity: Complexity.default("intermediate"),
  seed: z.number().int().min(0).max(2 ** 32 - 1).default(1),
  createdAt: z.number().optional(),
  variantOf: z.string().max(80).optional(),
  variantLabel: z.string().max(60).optional(),
});
export type ScenarioSpec = z.infer<typeof ScenarioSpec>;

/** Validate untrusted JSON into a ScenarioSpec, returning readable error messages in Spanish. */
export function parseScenario(input: unknown): { ok: true; value: ScenarioSpec } | { ok: false; errors: string[] } {
  const r = ScenarioSpec.safeParse(input);
  if (r.success) {
    const extra = semanticChecks(r.data);
    if (extra.length) return { ok: false, errors: extra };
    return { ok: true, value: r.data };
  }
  return {
    ok: false,
    errors: r.error.issues.map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`),
  };
}

/** Cross-field checks zod cannot express (references between bodies, Newtonian validity...). */
export function semanticChecks(s: ScenarioSpec): string[] {
  const errs: string[] = [];
  const m = s.model;
  if (m.engine === "orbital") {
    const ids = new Set<string>();
    for (const b of m.bodies) {
      if (ids.has(b.id)) errs.push(`id de cuerpo repetido: ${b.id}`);
      ids.add(b.id);
    }
    for (const b of m.bodies) {
      const ref = b.initial.type === "orbit" ? b.initial.primary : b.initial.type === "approach" ? b.initial.target : null;
      if (ref && !ids.has(ref)) errs.push(`${b.id}: referencia a cuerpo inexistente "${ref}"`);
      if (ref === b.id) errs.push(`${b.id}: no puede referirse a sí mismo`);
      if (b.initial.type === "approach" && b.initial.speed > 0.1 * 299_792_458)
        errs.push(`${b.id}: velocidad > 0,1 c; el motor orbital es newtoniano (usar el motor relativista)`);
    }
    if (m.frameCenter !== "barycenter" && !ids.has(m.frameCenter)) errs.push(`marco de referencia desconocido: ${m.frameCenter}`);
    if (m.removeBody && !ids.has(m.removeBody.id)) errs.push(`removeBody: cuerpo desconocido ${m.removeBody.id}`);
    if (m.decay && (!ids.has(m.decay.body) || !ids.has(m.decay.primary))) errs.push("decay: cuerpos desconocidos");
    if (m.controlBodies && (m.controlBodies.length !== m.bodies.length || m.controlBodies.some((b, i) => b.id !== m.bodies[i].id)))
      errs.push("controlBodies debe tener los mismos cuerpos, en el mismo orden, que bodies");
    if (m.integrator !== "dopri5" && m.duration / m.timestep > 5e6) errs.push("demasiados pasos de integración: aumentar el paso temporal");
  }
  if (m.engine === "relativity" && m.profile === "cruise" && m.beta <= 0) errs.push("la velocidad debe ser mayor que 0");
  return errs;
}

export const VALIDATION_LABELS: Record<ValidationLevel, { label: string; description: string }> = {
  validated: {
    label: "Modelo físico validado",
    description: "Las ecuaciones usadas son exactas o están validadas para este escenario y el motor pasa pruebas de referencia.",
  },
  approximate: {
    label: "Simulación física aproximada",
    description: "Se calcula con leyes físicas reales, pero algunos procesos se modelan con aproximaciones o leyes de escalado.",
  },
  conceptual: {
    label: "Visualización conceptual",
    description: "Los números clave se calculan, pero la escena ilustra el fenómeno sin simular toda su dinámica.",
  },
  speculative: {
    label: "Escenario especulativo",
    description: "La premisa viola la física conocida o depende de mecanismos hipotéticos; los resultados exploran consecuencias, no predicciones.",
  },
};

/**
 * Structured modifications of an existing scenario ("Duplicá la masa de la Luna").
 * Natural-language edits (local or AI) are converted to these operations, validated, applied to a
 * copy of the spec, and the result is re-validated with the full scenario schema. The physics is
 * then recomputed from scratch — an edit never patches an animation.
 */
import { z } from "zod";
import { BodySpec, parseScenario, type ScenarioSpec } from "./schema";

const Field = z.enum(["mass", "radius", "rotationPeriod", "axialTilt"]);
const InitField = z.enum(["distance", "speed", "impactParameter", "a", "e", "i", "meanAnomaly", "lon", "lat"]);
const ModelField = z.enum([
  "duration", "tolerance", "timestep", "integrator", "afterImpact", "maxFragments", "collisions",
  // relativity
  "beta", "distance", "properAcceleration", "profile",
  // rotation
  "mode", "stopDuration", "atmosphereDragTimescale",
  // thermo
  "freezeFraction", "iceAlbedo", "years", "co2Forcing",
  // colony
  "body", "population", "domeRadius", "internalPressure", "projectileSpeed", "projectileAngle",
]);

export const PatchOp = z.discriminatedUnion("op", [
  z.object({ op: z.literal("scale-body"), body: z.string(), field: Field, factor: z.number().positive().max(1e6) }),
  z.object({ op: z.literal("set-body"), body: z.string(), field: Field, value: z.number() }),
  z.object({ op: z.literal("scale-initial"), body: z.string(), field: InitField, factor: z.number().positive().max(1e6) }),
  z.object({ op: z.literal("set-initial"), body: z.string(), field: InitField, value: z.number() }),
  z.object({ op: z.literal("add-body"), body: BodySpec }),
  z.object({ op: z.literal("remove-body"), body: z.string() }),
  z.object({ op: z.literal("set-model"), field: ModelField, value: z.union([z.number(), z.string()]) }),
  z.object({ op: z.literal("scale-model"), field: ModelField, factor: z.number().positive().max(1e6) }),
]);
export type PatchOp = z.infer<typeof PatchOp>;

export interface PatchResult {
  ok: boolean;
  spec?: ScenarioSpec;
  errors: string[];
  descriptions: string[];
}

const FIELD_LABEL: Record<string, string> = {
  mass: "masa", radius: "radio", rotationPeriod: "período de rotación", axialTilt: "inclinación del eje",
  distance: "distancia inicial", speed: "velocidad inicial", impactParameter: "parámetro de impacto", a: "semieje mayor",
  e: "excentricidad", i: "inclinación orbital", meanAnomaly: "anomalía media", lon: "longitud de aproximación", lat: "latitud de aproximación",
  duration: "duración", tolerance: "tolerancia numérica", timestep: "paso temporal", integrator: "integrador", afterImpact: "tiempo posterior al impacto",
  beta: "velocidad (fracción de c)", properAcceleration: "aceleración propia", profile: "perfil de viaje", mode: "modo",
  stopDuration: "tiempo de frenado", atmosphereDragTimescale: "escala de frenado atmosférico", freezeFraction: "fracción congelada",
  iceAlbedo: "albedo del hielo", years: "años simulados", co2Forcing: "forzamiento radiativo", body: "mundo", population: "población",
  domeRadius: "radio de la cúpula", internalPressure: "presión interna", projectileSpeed: "velocidad del proyectil", projectileAngle: "ángulo de lanzamiento",
  maxFragments: "máximo de fragmentos", collisions: "modelo de colisiones",
};

export function describeOp(op: PatchOp, spec: ScenarioSpec): string {
  const name = (id: string) => (spec.model.engine === "orbital" ? spec.model.bodies.find((b) => b.id === id)?.name : undefined) ?? id;
  switch (op.op) {
    case "scale-body": return `${FIELD_LABEL[op.field]} de ${name(op.body)} × ${+op.factor.toPrecision(4)}`;
    case "set-body": return `${FIELD_LABEL[op.field]} de ${name(op.body)} = ${op.value}`;
    case "scale-initial": return `${FIELD_LABEL[op.field]} de ${name(op.body)} × ${+op.factor.toPrecision(4)}`;
    case "set-initial": return `${FIELD_LABEL[op.field]} de ${name(op.body)} = ${op.value}`;
    case "add-body": return `se agrega ${op.body.name}`;
    case "remove-body": return `se quita ${name(op.body)}`;
    case "set-model": return `${FIELD_LABEL[op.field] ?? op.field} = ${op.value}`;
    case "scale-model": return `${FIELD_LABEL[op.field] ?? op.field} × ${+op.factor.toPrecision(4)}`;
  }
}

/** Adding/removing bodies breaks the one-to-one control run; the comparison is turned off and reported. */
function dropControlBodies(m: { controlBodies?: unknown; baseline: boolean }, notes: string[]) {
  if (m.controlBodies) {
    m.controlBodies = undefined;
    m.baseline = false;
    notes.push("la comparación con el sistema real se desactiva porque cambió la lista de cuerpos");
  }
}

export function applyPatch(spec: ScenarioSpec, ops: unknown[], label?: string): PatchResult {
  const errors: string[] = [];
  const descriptions: string[] = [];
  const next: ScenarioSpec = structuredClone(spec);
  for (const raw of ops) {
    const parsed = PatchOp.safeParse(raw);
    if (!parsed.success) {
      errors.push(`Operación inválida: ${parsed.error.issues.map((i) => i.message).join(", ")}`);
      continue;
    }
    const op = parsed.data;
    const m = next.model;
    if (op.op === "set-model" || op.op === "scale-model") {
      const rec = m as unknown as Record<string, unknown>;
      if (!(op.field in rec)) {
        errors.push(`El modelo ${m.engine} no tiene el parámetro "${FIELD_LABEL[op.field] ?? op.field}".`);
        continue;
      }
      if (op.op === "set-model") rec[op.field] = op.value;
      else {
        if (typeof rec[op.field] !== "number") { errors.push(`"${op.field}" no es numérico.`); continue; }
        rec[op.field] = (rec[op.field] as number) * op.factor;
      }
      descriptions.push(describeOp(op, spec));
      continue;
    }
    if (m.engine !== "orbital") {
      errors.push("Esta operación solo se aplica a escenarios gravitatorios.");
      continue;
    }
    if (op.op === "add-body") {
      if (m.bodies.some((b) => b.id === op.body.id)) op.body.id = `${op.body.id}-${m.bodies.length + 1}`.slice(0, 40);
      m.bodies.push(op.body);
      dropControlBodies(m, descriptions);
      descriptions.push(describeOp(op, spec));
      continue;
    }
    const body = m.bodies.find((b) => b.id === op.body);
    if (!body) {
      errors.push(`No existe el cuerpo "${op.body}" en este experimento.`);
      continue;
    }
    if (op.op === "remove-body") {
      if (m.bodies.length <= 1) { errors.push("No se puede quitar el último cuerpo."); continue; }
      m.bodies = m.bodies.filter((b) => b.id !== op.body);
      if (m.focus === op.body) m.focus = undefined;
      dropControlBodies(m, descriptions);
      descriptions.push(describeOp(op, spec));
      continue;
    }
    if (op.op === "scale-body" || op.op === "set-body") {
      const old = body[op.field] as number;
      const v = op.op === "scale-body" ? old * op.factor : op.value;
      (body as Record<string, unknown>)[op.field] = v;
      // keep density when only the mass is scaled? No: the user asked for mass; radius unchanged (density changes). Documented.
      descriptions.push(describeOp(op, spec));
      continue;
    }
    // initial-state fields
    const init = body.initial as Record<string, unknown>;
    if (!(op.field in init)) {
      errors.push(`${body.name}: su condición inicial (${body.initial.type}) no tiene "${FIELD_LABEL[op.field]}".`);
      continue;
    }
    const old = init[op.field] as number;
    init[op.field] = op.op === "scale-initial" ? old * op.factor : op.value;
    descriptions.push(describeOp(op, spec));
  }
  if (errors.length && !descriptions.length) return { ok: false, errors, descriptions };
  next.assumptions = [...next.assumptions.filter((a) => !a.startsWith("Modificación: ")), `Modificación: ${descriptions.join("; ")}.`].slice(-20);
  next.variantOf = spec.variantOf ?? spec.id;
  next.variantLabel = label ?? descriptions.join(", ").slice(0, 60);
  next.id = `${spec.id.split("~")[0]}~${Date.now().toString(36)}`;
  next.createdAt = Date.now();
  // the time to impact depends on the new conditions: give the run room
  if (next.model.engine === "orbital" && next.model.bodies.some((b) => b.initial.type === "approach")) {
    next.model.duration = Math.max(next.model.duration, spec.model.engine === "orbital" ? spec.model.duration * 2 : 0);
  }
  const r = parseScenario(next);
  if (!r.ok) return { ok: false, errors: [...errors, ...r.errors], descriptions };
  return { ok: true, spec: r.value, errors, descriptions };
}

/**
 * WHAT-IF ENGINE — AI path (Claude API via the official Anthropic TypeScript SDK).
 *
 * The model NEVER computes physics and never returns code. It only:
 *   1. maps a hypothesis onto one of the experiment templates + catalog entities + bounded knobs,
 *   2. maps an edit request onto structured patch operations,
 *   3. optionally rewrites an explanation from numbers the engines computed (numbers are checked).
 * Every answer is parsed with a zod schema (structured outputs) and then re-validated by the
 * domain schemas before anything reaches an engine.
 */
import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";
import { CATALOG } from "../catalog/bodies";
import { TEMPLATES, type CustomBody, type Knobs, type TemplateId, type TemplateRequest } from "../scenario/templates";
import type { Interpretation } from "./local";
import type { EditInterpretation } from "./edits";
import { PatchOp } from "../protocol/patch";
import { BodySpec, type ScenarioSpec } from "../protocol/schema";
import type { SimOutput } from "../engines/types";

export const DEFAULT_MODEL = "claude-opus-5-5";

export interface AIConfig {
  apiKey: string;
  model: string;
  effort: "low" | "medium" | "high";
}

const TEMPLATE_IDS = TEMPLATES.map((t) => t.id) as [TemplateId, ...TemplateId[]];
const KINDS = ["star", "planet", "dwarf", "moon", "asteroid", "comet"] as const;
const COMPOSITIONS = ["stellar", "gas", "ice-giant", "rocky", "icy", "iron", "rubble", "cometary"] as const;

const AIKnobs = z.object({
  distance_km: z.number().nullable(),
  speed_km_s: z.number().nullable(),
  impact_angle_deg: z.number().nullable(),
  mass_factor: z.number().nullable(),
  radius_factor: z.number().nullable(),
  distance_factor: z.number().nullable(),
  speed_factor: z.number().nullable(),
  approach_days: z.number().nullable(),
  years: z.number().nullable(),
  days: z.number().nullable(),
  separation_au: z.number().nullable(),
  second_star_mass_suns: z.number().nullable(),
  beta: z.number().nullable(),
  distance_ly: z.number().nullable(),
  proper_acceleration_g: z.number().nullable(),
  profile: z.enum(["cruise", "accelerate-flip"]).nullable(),
  mode: z.enum(["instant", "gradual"]).nullable(),
  stop_hours: z.number().nullable(),
  freeze_fraction: z.number().nullable(),
  projectile_speed_m_s: z.number().nullable(),
  population: z.number().nullable(),
});

const AICustomBody = z.object({
  id: z.string(),
  name: z.string(),
  kind: z.enum(KINDS),
  composition: z.enum(COMPOSITIONS),
  mass_kg: z.number(),
  radius_km: z.number(),
});

export const AIInterpretationSchema = z.object({
  status: z.enum(["ok", "ambiguous", "unsupported"]),
  restatement: z.string(),
  template: z.enum(TEMPLATE_IDS),
  entities: z.array(z.string()),
  knobs: AIKnobs,
  custom_bodies: z.array(AICustomBody),
  candidates: z.array(z.object({ label: z.string(), template: z.enum(TEMPLATE_IDS), entities: z.array(z.string()) })),
  reason: z.string().nullable(),
});
type AIInterpretation = z.infer<typeof AIInterpretationSchema>;

export const AIEditSchema = z.object({
  ok: z.boolean(),
  summary: z.string(),
  reason: z.string().nullable(),
  ops: z.array(
    z.object({
      op: z.enum(["scale-body", "set-body", "scale-initial", "set-initial", "remove-body", "set-model", "scale-model", "add-catalog-body"]),
      body: z.string().nullable(),
      field: z.string().nullable(),
      factor: z.number().nullable(),
      value: z.number().nullable(),
      value_text: z.string().nullable(),
      catalog_id: z.string().nullable(),
      orbit_primary: z.string().nullable(),
      orbit_distance_km: z.number().nullable(),
    }),
  ),
});

const ExplanationSchema = z.object({
  paragraphs: z.array(z.string()),
});

// ---------------------------------------------------------------------------------------------

const catalogTable = CATALOG.map((b) => `${b.id} (${b.label})`).join(", ");
const templateTable = TEMPLATES.map((t) => `- ${t.id}: ${t.description}${t.roles.length ? ` Entidades en orden: ${t.roles.join(", ")}.` : ""}`).join("\n");

const INTERPRET_SYSTEM = `Sos el intérprete de hipótesis de MICROVERSE, un laboratorio de simulación científica.
Tu única tarea es traducir una pregunta "¿Qué pasaría si...?" (en español o inglés) a una configuración estructurada.
NO resolvés la física, NO estimás resultados, NO escribís código: los motores numéricos hacen los cálculos.

Plantillas de experimento disponibles:
${templateTable}

Cuerpos del catálogo (usá estos ids exactos en "entities"): ${catalogTable}.

Reglas:
- Elegí la plantilla que mejor convierta la hipótesis en un experimento calculable.
- "knobs": completá solo lo que la pregunta especifica o implica claramente; el resto en null (el sistema usa valores por defecto con base científica).
- Unidades: distance_km en km, speed_km_s en km/s, beta como fracción de c (0 < beta < 1), distance_ly en años luz.
- Si la hipótesis menciona un objeto que no está en el catálogo (p. ej. "un asteroide de 2 km"), crealo en custom_bodies con masa y radio físicamente plausibles (densidad rocosa 2600 kg/m³ si no se indica) y usá su id en entities.
- status "ambiguous": la pregunta admite varias lecturas; ofrecé 2 a 4 candidates.
- status "unsupported": no existe un modelo físico calculable con estas plantillas (temas sociales, biológicos complejos, o física imposible como superar la velocidad de la luz). Explicá el motivo en "reason" en una o dos frases y ofrecé en candidates una alternativa simplificada si existe.
- "restatement": una oración en español que describa el experimento que se va a simular.`;

const EDIT_SYSTEM = `Sos el editor de experimentos de MICROVERSE. Recibís el escenario actual (JSON) y una instrucción en lenguaje natural.
Devolvés operaciones estructuradas que modifican parámetros; nunca calculás resultados.
Operaciones:
- scale-body / set-body: field ∈ mass, radius, rotationPeriod, axialTilt (SI: kg, m, s, grados).
- scale-initial / set-initial: field ∈ distance (m), speed (m/s), impactParameter (0 frontal … 1 rasante), a (m), e, i, meanAnomaly, lon, lat.
- remove-body: quita "body".
- set-model / scale-model: field es un parámetro del modelo (duration s, tolerance, integrator [leapfrog|rk4|dopri5] en value_text, beta, distance, years, mode en value_text, etc.).
- add-catalog-body: agrega catalog_id orbitando orbit_primary a orbit_distance_km.
"body" es el id del cuerpo en el escenario. Si la instrucción no se puede expresar con estas operaciones, ok=false y explicá en "reason".`;

const EXPLAIN_SYSTEM = `Sos el divulgador científico de MICROVERSE. Recibís los resultados que calcularon los motores numéricos.
Escribí una explicación clara en español rioplatense neutro (3 a 6 párrafos breves) sobre qué pasa, por qué, qué principios intervienen, qué es aproximado y qué incertidumbres hay.
REGLA ESTRICTA: solo podés usar números que aparezcan en los datos recibidos (podés redondearlos). No inventes cifras, fechas ni magnitudes nuevas. Si un aspecto no fue calculado, decilo explícitamente.`;

async function client(cfg: AIConfig): Promise<Anthropic> {
  const { default: AnthropicCtor } = await import("@anthropic-ai/sdk");
  // The key belongs to the user of this device and is entered by them in Ajustes; on Android it is
  // stored encrypted by the native layer. Requests go directly from the device to the Claude API.
  return new AnthropicCtor({ apiKey: cfg.apiKey, dangerouslyAllowBrowser: true, maxRetries: 2, timeout: 60_000 });
}

async function parseWithModel<T extends z.ZodType>(cfg: AIConfig, system: string, user: string, schema: T): Promise<z.infer<T>> {
  const anthropic = await client(cfg);
  const { betaZodOutputFormat } = await import("@anthropic-ai/sdk/helpers/beta/zod");
  const response = await anthropic.beta.messages.parse({
    model: cfg.model || DEFAULT_MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: cfg.effort, format: betaZodOutputFormat(schema) },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: user }],
  });
  if (response.stop_reason === "refusal") throw new AIError("La IA declinó procesar esta solicitud.", "refusal");
  if (response.stop_reason === "max_tokens") throw new AIError("La respuesta de la IA quedó incompleta.", "truncated");
  const parsed = response.parsed_output as z.infer<T> | null;
  if (!parsed) throw new AIError("La IA devolvió una respuesta que no cumple el esquema.", "invalid");
  // re-validate locally (defence in depth)
  const check = schema.safeParse(parsed);
  if (!check.success) throw new AIError("La respuesta de la IA no pasó la validación local.", "invalid");
  return check.data;
}

export class AIError extends Error {
  constructor(message: string, readonly code: "refusal" | "truncated" | "invalid" | "network" | "auth" | "rate" | "other") {
    super(message);
  }
}

/** Map SDK errors to user-facing Spanish messages. */
export async function describeAIError(e: unknown): Promise<AIError> {
  if (e instanceof AIError) return e;
  const { default: A } = await import("@anthropic-ai/sdk");
  if (e instanceof A.AuthenticationError) return new AIError("La clave de API de Claude no es válida. Revisala en Ajustes.", "auth");
  if (e instanceof A.PermissionDeniedError) return new AIError("La clave no tiene permiso para usar este modelo.", "auth");
  if (e instanceof A.RateLimitError) return new AIError("Se alcanzó el límite de uso de la API; se usa el intérprete local.", "rate");
  if (e instanceof A.APIConnectionError) return new AIError("Sin conexión con la API de Claude; se usa el intérprete local.", "network");
  if (e instanceof A.APIError) return new AIError(`Error de la API de Claude (${e.status ?? "?"}); se usa el intérprete local.`, "other");
  return new AIError(e instanceof Error ? e.message : "Error desconocido de la IA.", "other");
}

const nn = <T>(v: T | null | undefined) => (v === null ? undefined : v);

function toKnobs(k: AIInterpretation["knobs"]): Knobs {
  return {
    distance: k.distance_km != null ? k.distance_km * 1000 : undefined,
    speed: k.speed_km_s != null ? k.speed_km_s * 1000 : undefined,
    impactAngleDeg: nn(k.impact_angle_deg),
    massFactor: nn(k.mass_factor),
    radiusFactor: nn(k.radius_factor),
    distanceFactor: nn(k.distance_factor),
    speedFactor: nn(k.speed_factor),
    approachDays: nn(k.approach_days),
    years: nn(k.years),
    days: nn(k.days),
    separationAU: nn(k.separation_au),
    secondStarMass: nn(k.second_star_mass_suns),
    beta: nn(k.beta),
    distanceLy: nn(k.distance_ly),
    properAccelerationG: nn(k.proper_acceleration_g),
    profile: nn(k.profile),
    mode: nn(k.mode),
    stopHours: nn(k.stop_hours),
    freezeFraction: nn(k.freeze_fraction),
    projectileSpeed: nn(k.projectile_speed_m_s),
    population: nn(k.population),
  };
}

const sanitizeId = (s: string) => s.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "cuerpo";

export async function interpretWithClaude(question: string, cfg: AIConfig): Promise<Interpretation> {
  const ai = await parseWithModel(cfg, INTERPRET_SYSTEM, `Hipótesis: ${question}`, AIInterpretationSchema);
  const catalogIds = new Set(CATALOG.map((b) => b.id));
  const custom: CustomBody[] = ai.custom_bodies
    .filter((c) => c.mass_kg > 0 && c.radius_km > 0 && Number.isFinite(c.mass_kg))
    .map((c) => ({ id: sanitizeId(c.id), name: c.name.slice(0, 60), kind: c.kind, composition: c.composition, mass: c.mass_kg, radius: c.radius_km * 1000 }));
  const customIds = new Set(custom.map((c) => c.id));
  const entities = ai.entities.map((e) => (catalogIds.has(e) ? e : sanitizeId(e))).filter((e) => catalogIds.has(e) || customIds.has(e));
  const req = (template: TemplateId, ents: string[]): TemplateRequest => ({ template, entities: ents, knobs: toKnobs(ai.knobs), question, customBodies: custom.length ? custom : undefined });
  return {
    status: ai.status,
    source: "claude",
    restatement: ai.restatement,
    confidence: ai.status === "ok" ? 0.9 : 0.5,
    request: ai.status === "ok" ? req(ai.template, entities) : undefined,
    candidates: ai.candidates.map((c) => ({ label: c.label, request: req(c.template, c.entities.filter((e) => catalogIds.has(e) || customIds.has(e))) })),
    reason: nn(ai.reason),
    detected: { entities, quantities: [], intent: ai.template },
  };
}

export async function interpretEditWithClaude(text: string, spec: ScenarioSpec, cfg: AIConfig): Promise<EditInterpretation> {
  const compact = JSON.stringify({ template: spec.template, model: spec.model });
  const ai = await parseWithModel(cfg, EDIT_SYSTEM, `Escenario actual:\n${compact}\n\nInstrucción: ${text}`, AIEditSchema);
  if (!ai.ok) return { ok: false, ops: [], summary: ai.summary, reason: nn(ai.reason) ?? "La IA no pudo expresar el cambio.", source: "claude" };
  const ops: PatchOp[] = [];
  for (const o of ai.ops) {
    let candidate: unknown;
    if (o.op === "add-catalog-body") {
      const c = CATALOG.find((b) => b.id === o.catalog_id);
      if (!c || !o.orbit_primary) continue;
      const body = BodySpec.safeParse({
        id: `${c.id}-extra`, name: `${c.label} (añadida)`, kind: c.kind, composition: c.composition, mass: c.mass, radius: c.radius,
        rotationPeriod: c.rotationPeriod, axialTilt: c.axialTilt, appearance: c.appearance,
        initial: { type: "orbit", primary: o.orbit_primary, a: (o.orbit_distance_km ?? 4e5) * 1000, e: 0, i: 0, node: 0, peri: 0, meanAnomaly: 90 },
      });
      if (!body.success) continue;
      candidate = { op: "add-body", body: body.data };
    } else if (o.op === "set-model") {
      candidate = { op: o.op, field: o.field, value: o.value ?? o.value_text };
    } else {
      candidate = { op: o.op, body: o.body, field: o.field, factor: o.factor ?? undefined, value: o.value ?? undefined };
    }
    const p = PatchOp.safeParse(candidate);
    if (p.success) ops.push(p.data);
  }
  if (!ops.length) return { ok: false, ops: [], summary: "", reason: "La IA no produjo operaciones válidas.", source: "claude" };
  return { ok: true, ops, summary: ai.summary, source: "claude" };
}

/** Numbers appearing in a text (handles "1,5", "384.400", "3,5×10²⁰"). */
export function numbersIn(text: string): number[] {
  const sup: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };
  const t = text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => "^" + m.split("").map((c) => sup[c]).join(""));
  const re = /(\d+(?:[.\s]\d{3})*(?:,\d+)?|\d+(?:\.\d+)?)(?:\s*[×x]\s*10\^(-?\d+))?/g;
  const out: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    let s = m[1];
    if (/,/.test(s)) s = s.replace(/[.\s]/g, "").replace(",", ".");
    else if (/^\d{1,3}([.\s]\d{3})+$/.test(s)) s = s.replace(/[.\s]/g, "");
    let v = Number(s);
    if (m[2]) v *= Math.pow(10, Number(m[2]));
    if (Number.isFinite(v)) out.push(v);
  }
  return out;
}

/**
 * Check that every number in an AI text can be traced to the computed data (within 3 %, any
 * power-of-ten unit conversion), small integers excepted. Returns the untraceable numbers.
 */
export function untraceableNumbers(text: string, allowed: number[]): number[] {
  const pool = allowed.filter((x) => Number.isFinite(x) && x !== 0).map(Math.abs);
  return numbersIn(text).filter((n) => {
    if (n <= 12 && Number.isInteger(n)) return false; // enumerations, small counts
    if (n >= 1900 && n <= 2100 && Number.isInteger(n)) return false; // years in citations
    return !pool.some((p) => {
      for (let k = -12; k <= 12; k += 3) {
        const scaled = p * Math.pow(10, k);
        if (Math.abs(scaled - n) <= 0.035 * Math.max(Math.abs(n), 1e-30)) return true;
      }
      // percentages of ratios
      return Math.abs(p * 100 - n) <= 0.035 * n;
    });
  });
}

export async function explainWithClaude(out: SimOutput, spec: ScenarioSpec, cfg: AIConfig): Promise<{ paragraphs: string[]; rejected: number[] }> {
  const data = {
    pregunta: spec.question || spec.title,
    resumen: spec.summary,
    validacion: out.validation,
    supuestos: out.assumptions,
    resultados: out.results.map((r) => ({ dato: r.label, valor: r.display, incertidumbre: r.uncertainty })),
    eventos: out.events.filter((e) => e.importance >= 2).map((e) => ({ titulo: e.title, detalle: e.detail })),
    calcula: out.capabilities.computes,
    aproxima: out.capabilities.approximates,
    no_modela: out.capabilities.notModeled,
  };
  const ai = await parseWithModel(cfg, EXPLAIN_SYSTEM, JSON.stringify(data), ExplanationSchema);
  const allowed = [
    ...out.results.map((r) => r.value),
    ...numbersIn(JSON.stringify(data)),
  ];
  const rejected = untraceableNumbers(ai.paragraphs.join(" "), allowed);
  return { paragraphs: ai.paragraphs, rejected };
}

/** Verify the key and model access without spending tokens (Models API lookup). */
export async function testConnection(cfg: AIConfig): Promise<{ ok: true; model: string } | { ok: false; message: string }> {
  try {
    const anthropic = await client(cfg);
    const m = await anthropic.models.retrieve(cfg.model || DEFAULT_MODEL);
    return { ok: true, model: m.display_name || m.id };
  } catch (e) {
    return { ok: false, message: (await describeAIError(e)).message.replace(/; se usa el intérprete local\.?$/, ".") };
  }
}

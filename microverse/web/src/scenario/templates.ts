/**
 * Experiment templates: turn an interpretation (template id + entities + knobs) into a complete,
 * validated ScenarioSpec. Templates encode the scientific set-up decisions (system to include,
 * initial conditions, duration, integrator) and state every assumption explicitly.
 */
import { AU, DAY, G, HOUR, LIGHT_YEAR, YEAR } from "../core/constants";
import { getCatalogBody, requireCatalogBody, type CatalogBody } from "../catalog/bodies";
import {
  SCHEMA_VERSION, OrbitalModel as OrbitalModelZ, parseScenario, type BodySpec, type Category, type Complexity,
  type InitialState, type OrbitalModel, type ValidationLevel,
} from "../protocol/schema";
import { fmtDistance, fmtNum, fmtSpeed, art, Art } from "../core/format";
import { hashString } from "../core/rng";
import type { ScenarioSpec } from "../protocol/schema";

export type TemplateId =
  | "collision"
  | "spiral-approach"
  | "remove-body"
  | "binary-star"
  | "gravity-off"
  | "modify-body"
  | "stop-rotation"
  | "relativistic-travel"
  | "freeze-oceans"
  | "colony"
  | "custom-orbital";

export interface CustomBody {
  id: string;
  name: string;
  kind: BodySpec["kind"];
  composition: BodySpec["composition"];
  mass: number;
  radius: number;
  appearance?: string;
}

export interface Knobs {
  distance?: number; // m
  speed?: number; // m/s
  impactAngleDeg?: number; // from vertical
  massFactor?: number;
  radiusFactor?: number;
  distanceFactor?: number;
  speedFactor?: number;
  approachDays?: number;
  years?: number;
  days?: number;
  separationAU?: number;
  secondStarMass?: number; // solar masses
  beta?: number;
  distanceLy?: number;
  properAccelerationG?: number;
  destinationName?: string;
  profile?: "cruise" | "accelerate-flip";
  mode?: "instant" | "gradual";
  stopHours?: number;
  freezeFraction?: number;
  projectileSpeed?: number;
  population?: number;
}

export interface TemplateRequest {
  template: TemplateId;
  entities: string[]; // catalog ids, role order defined per template
  knobs: Knobs;
  question: string;
  customBodies?: CustomBody[];
  complexity?: Complexity;
  title?: string;
}

export interface TemplateInfo {
  id: TemplateId;
  label: string;
  description: string;
  roles: string[];
}

export const TEMPLATES: TemplateInfo[] = [
  { id: "collision", label: "Colisión entre cuerpos", description: "Un cuerpo se dirige hacia otro y choca.", roles: ["proyectil", "blanco"] },
  { id: "spiral-approach", label: "Acercamiento gradual", description: "Un satélite pierde energía orbital y se acerca en espiral hasta el límite de Roche.", roles: ["satélite", "primario"] },
  { id: "remove-body", label: "Desaparición de un cuerpo", description: "Un cuerpo deja de existir y se observa cómo evoluciona el resto del sistema.", roles: ["cuerpo eliminado"] },
  { id: "binary-star", label: "Sistema con dos soles", description: "Se agrega una segunda estrella al Sistema Solar interior.", roles: [] },
  { id: "gravity-off", label: "Sin gravedad", description: "La constante de gravitación se anula de golpe.", roles: [] },
  { id: "modify-body", label: "Modificar un cuerpo", description: "Cambiar la masa, el tamaño, la distancia o la velocidad de un cuerpo y comparar con la realidad.", roles: ["cuerpo"] },
  { id: "stop-rotation", label: "La Tierra deja de girar", description: "Frenado de la rotación terrestre y respuesta de la atmósfera.", roles: [] },
  { id: "relativistic-travel", label: "Viaje relativista", description: "Un objeto viaja a una fracción de la velocidad de la luz.", roles: [] },
  { id: "freeze-oceans", label: "Océanos congelados", description: "Balance energético de congelar los océanos y evolución del clima.", roles: [] },
  { id: "colony", label: "Ciudad en otro mundo", description: "Condiciones físicas para una colonia y comparación de dinámica con la Tierra.", roles: ["mundo"] },
  { id: "custom-orbital", label: "Sistema gravitatorio a medida", description: "Cualquier combinación de cuerpos del catálogo o personalizados.", roles: [] },
];

// ---------------------------------------------------------------------------------------------
// helpers

const slug = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "x";

export function bodyFromCatalog(id: string, initial: InitialState, over: Partial<BodySpec> = {}): BodySpec {
  const c = requireCatalogBody(id);
  return {
    id: c.id,
    name: c.label,
    catalogId: c.id,
    kind: c.kind,
    composition: c.composition,
    mass: c.mass,
    radius: c.radius,
    rotationPeriod: c.rotationPeriod,
    axialTilt: c.axialTilt,
    luminosity: c.luminosity,
    temperature: c.temperature,
    appearance: c.appearance,
    initial,
    ...over,
  };
}

/** Catalog mean orbit as an InitialState (or origin for the root). */
export function catalogOrbit(c: CatalogBody, overrideA?: number): InitialState {
  if (!c.orbit) return { type: "origin" };
  return {
    type: "orbit",
    primary: c.orbit.primary,
    a: overrideA ?? c.orbit.a,
    e: c.orbit.e,
    i: c.orbit.i,
    node: c.orbit.node ?? 0,
    peri: c.orbit.peri ?? 0,
    meanAnomaly: c.orbit.meanAnomaly ?? 0,
  };
}

function customToBody(cb: CustomBody, initial: InitialState): BodySpec {
  const appearance =
    cb.appearance ??
    (cb.kind === "star" ? "star-g" : cb.composition === "gas" ? "gas-generic" : cb.composition === "icy" ? "icy-generic" : cb.kind === "asteroid" ? "asteroid" : cb.kind === "comet" ? "comet" : "rocky-generic");
  return {
    id: slug(cb.id),
    name: cb.name,
    kind: cb.kind,
    composition: cb.composition,
    mass: cb.mass,
    radius: cb.radius,
    rotationPeriod: cb.kind === "asteroid" ? 6 * HOUR : DAY,
    axialTilt: 0,
    appearance,
    initial,
  };
}

function finish(p: {
  req: TemplateRequest;
  title: string;
  summary: string;
  category: Category;
  model: ScenarioSpec["model"];
  validation: ValidationLevel;
  assumptions: string[];
}): ScenarioSpec {
  const raw = {
    schemaVersion: SCHEMA_VERSION,
    id: `${p.req.template}-${hashString(p.req.question + JSON.stringify(p.req.knobs) + p.req.entities.join()).toString(36)}`,
    title: p.req.title ?? p.title,
    question: p.req.question,
    summary: p.summary,
    template: p.req.template,
    category: p.category,
    model: p.model,
    validation: p.validation,
    assumptions: p.assumptions,
    complexity: p.req.complexity ?? "intermediate",
    seed: hashString(p.req.question || p.title) % 2 ** 31,
    createdAt: Date.now(),
  };
  const r = parseScenario(raw);
  if (!r.ok) throw new TemplateError(`El escenario generado no es válido: ${r.errors.join("; ")}`);
  return r.value;
}

export class TemplateError extends Error {}

const orbital = (m: Partial<OrbitalModel> & Pick<OrbitalModel, "bodies" | "duration">): OrbitalModel =>
  OrbitalModelZ.parse({ engine: "orbital", ...m });

/** Rough time to reach contact for two bodies (s): free-fall if slow, else straight line. */
function timeToContact(mu: number, d: number, v: number, rc: number): number {
  if (v * v < 2 * mu / d) {
    const x = rc / d;
    // start with inward speed v: bound; use free fall from the apocentre-equivalent distance
    const E = 0.5 * v * v - mu / d;
    const dmax = -mu / E;
    const xm = rc / dmax;
    const tff = Math.sqrt(dmax ** 3 / (2 * mu)) * (Math.sqrt(xm * (1 - xm)) + Math.acos(Math.sqrt(xm)));
    return Number.isFinite(tff) ? tff : Math.sqrt(d ** 3 / (2 * mu)) * (Math.sqrt(x * (1 - x)) + Math.acos(Math.sqrt(x)));
  }
  return (d - rc) / v;
}

// ---------------------------------------------------------------------------------------------
// builders

function buildCollision(req: TemplateRequest): ScenarioSpec {
  const custom = req.customBodies ?? [];
  let [projId, targetId] = req.entities;
  const massOf = (id: string) => getCatalogBody(id)?.mass ?? custom.find((c) => c.id === id)?.mass ?? 0;
  if (getCatalogBody(projId) && massOf(projId) > massOf(targetId)) [projId, targetId] = [targetId, projId];
  const proj = getCatalogBody(projId);
  const target = getCatalogBody(targetId);
  if (!target) throw new TemplateError(`No conozco el cuerpo "${targetId}".`);
  const projCustom = !proj ? custom.find((c) => c.id === projId) : undefined;
  if (!proj && !projCustom) throw new TemplateError(`No conozco el cuerpo "${projId}".`);
  const k = req.knobs;
  const projMass = (proj?.mass ?? projCustom!.mass) * (k.massFactor ?? 1);
  const projRadius = (proj?.radius ?? projCustom!.radius) * Math.cbrt(k.massFactor ?? 1);
  const small = projMass / target.mass < 1e-4;
  const mu = G * (target.mass + projMass);
  const rc = target.radius + projRadius;
  // default geometry
  const naturalOrbit = proj?.orbit?.primary === target.id ? proj.orbit.a : undefined;
  const distance = k.distance ?? naturalOrbit ?? (small ? Math.max(40 * target.radius, 2e8) : 20 * rc);
  const vEscT = Math.sqrt((2 * G * target.mass) / target.radius);
  const defaultSpeed = naturalOrbit ? 0 : small ? (proj?.kind === "comet" ? 30_000 : Math.max(12_000, 1.2 * vEscT)) : 0;
  const speed = k.speed ?? defaultSpeed;
  const angle = k.impactAngleDeg ?? (small ? 45 : 20);
  const b = Math.sin((Math.min(Math.max(angle, 0), 89) * Math.PI) / 180);
  const initial: InitialState = { type: "approach", target: target.id, distance, speed, impactParameter: b, lon: 0, lat: 0 };
  const projBody = proj
    ? bodyFromCatalog(proj.id, initial, { mass: projMass, radius: projRadius })
    : customToBody({ ...projCustom!, mass: projMass, radius: projRadius }, initial);
  const targetBody = bodyFromCatalog(target.id, { type: "origin" });
  const tc = timeToContact(mu, distance, speed, rc);
  const after = small ? 40 * 60 : 6 * HOUR;
  const vImp = Math.sqrt(speed * speed + 2 * mu * (1 / rc - 1 / distance));
  const assumptions = [
    `Distancia inicial centro a centro: ${fmtDistance(distance)}.`,
    speed === 0
      ? `${Art(projBody.name)} parte sin velocidad orbital (premisa hipotética: se le quita su movimiento) y cae por gravedad.`
      : `Velocidad relativa inicial: ${fmtSpeed(speed)}.`,
    `Ángulo de impacto objetivo ≈ ${fmtNum(angle, 2)}° respecto de la vertical (parámetro de impacto ${fmtNum(b, 2)}).`,
    "Cuerpos esféricos y rígidos hasta el contacto; gravedad newtoniana exacta entre ellos.",
    small
      ? "El resultado del impacto se estima con el escalado de cráteres de Collins et al. (2005). No se modela la entrada atmosférica."
      : "El resultado del impacto se estima con leyes de escalado (Leinhardt & Stewart 2012; Housen & Holsapple 2011), no con hidrodinámica.",
    "Los escombros son partículas balísticas sin autogravedad.",
  ];
  if (k.massFactor && k.massFactor !== 1) assumptions.push(`Masa de ${art(projBody.name)} multiplicada por ${fmtNum(k.massFactor)} (densidad constante).`);
  return finish({
    req,
    title: `¿Qué pasaría si ${art(projBody.name)} chocara contra ${art(targetBody.name)}?`,
    summary: `${Art(projBody.name)} recorre ${fmtDistance(distance - rc)} hasta tocar ${art(targetBody.name)}; la velocidad de contacto prevista es ≈ ${fmtSpeed(vImp)}.`,
    category: "astronomia",
    model: orbital({
      bodies: [targetBody, projBody],
      duration: Math.min(tc * 2.5 + after, 5e9),
      integrator: "dopri5",
      timestep: Math.min(600, tc / 50),
      tolerance: 1e-10,
      collisions: "fragment",
      rocheDisruption: true,
      frameCenter: target.id,
      focus: target.id,
      afterImpact: after,
      maxFragments: 1200,
      sunDirection: [1, 0.25, 0.3],
    }),
    validation: "approximate",
    assumptions,
  });
}

function buildSpiral(req: TemplateRequest): ScenarioSpec {
  const [satId, primId] = req.entities;
  const sat = requireCatalogBody(satId);
  const prim = requireCatalogBody(primId ?? sat.orbit?.primary ?? "earth");
  const a0 = req.knobs.distance ?? (sat.orbit?.primary === prim.id ? sat.orbit.a : 30 * prim.radius);
  const days = req.knobs.approachDays ?? 45;
  const rhoP = prim.mass / ((4 / 3) * Math.PI * prim.radius ** 3);
  const rhoS = sat.mass / ((4 / 3) * Math.PI * sat.radius ** 3);
  const roche = 2.44 * prim.radius * Math.cbrt(rhoP / rhoS);
  const T = days * DAY;
  const tau = (2 * T) / Math.log(a0 / (0.9 * roche));
  const satBody = bodyFromCatalog(sat.id, { type: "orbit", primary: prim.id, a: a0, e: 0, i: 0, node: 0, peri: 0, meanAnomaly: 0 });
  const primBody = bodyFromCatalog(prim.id, { type: "origin" });
  return finish({
    req,
    title: `¿Qué pasaría si ${art(sat.label)} se acercara lentamente a ${art(prim.label)}?`,
    summary: `${Art(sat.label)} pierde energía orbital de forma gradual y se acerca en espiral; al cruzar el límite de Roche (${fmtDistance(roche)}) las mareas la desintegran.`,
    category: "astronomia",
    model: orbital({
      bodies: [primBody, satBody],
      duration: T * 1.15 + 3 * DAY,
      integrator: "dopri5",
      timestep: 300,
      tolerance: 1e-9,
      collisions: "fragment",
      rocheDisruption: true,
      frameCenter: prim.id,
      focus: prim.id,
      decay: { body: sat.id, primary: prim.id, timescale: tau },
      afterImpact: 4 * HOUR,
      maxFragments: 1200,
    }),
    validation: "approximate",
    assumptions: [
      `Se introduce un frenado tangencial hipotético con escala de tiempo τ = ${fmtNum(tau / DAY)} días para forzar el acercamiento (en la realidad la Luna se aleja 3,8 cm/año).`,
      "La órbita parte circular; la gravedad entre ambos cuerpos es exacta.",
      `Límite de Roche fluido: ${fmtDistance(roche)}; la disgregación se dispara tras un tiempo dinámico dentro del límite.`,
      "Los fragmentos son partículas balísticas sin autogravedad ni colisiones entre sí.",
    ],
  });
}

const SOLAR_PLANETS = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"];

function buildRemoveBody(req: TemplateRequest): ScenarioSpec {
  const id = req.entities[0] ?? "jupiter";
  const c = requireCatalogBody(id);
  const years = req.knobs.years;
  let bodies: BodySpec[];
  let duration: number;
  let removeAt: number;
  let frameCenter = "sun";
  let focus = id;
  const extraAssumptions: string[] = [];
  let summary: string;
  if (id === "sun") {
    bodies = [bodyFromCatalog("sun", { type: "origin" }), ...["mercury", "venus", "earth", "mars", "jupiter"].map((p) => bodyFromCatalog(p, catalogOrbit(requireCatalogBody(p))))];
    duration = (years ?? 1.5) * YEAR;
    removeAt = 10 * DAY;
    frameCenter = "barycenter";
    focus = "earth";
    extraAssumptions.push("En la realidad la ausencia de gravedad solar se notaría en la Tierra recién 8 min 20 s después (velocidad de la luz); el motor la aplica de forma instantánea, un error despreciable a escala de meses.");
    summary = "Sin la gravedad del Sol, cada planeta sigue en línea recta tangente a su órbita.";
  } else if (id === "moon") {
    bodies = [bodyFromCatalog("sun", { type: "origin" }), bodyFromCatalog("earth", catalogOrbit(requireCatalogBody("earth"))), bodyFromCatalog("moon", catalogOrbit(c))];
    duration = (years ?? 0.25) * YEAR;
    removeAt = 5 * DAY;
    frameCenter = "earth";
    focus = "earth";
    summary = "Sin la Luna, la Tierra deja de oscilar alrededor del baricentro y las mareas pasan a depender solo del Sol.";
  } else if (c.orbit?.primary === "sun") {
    const ids = id === "jupiter" ? ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "io", "europa", "ganymede", "callisto"] : [...SOLAR_PLANETS];
    if (!ids.includes(id)) ids.push(id);
    bodies = [bodyFromCatalog("sun", { type: "origin" }), ...ids.map((p) => bodyFromCatalog(p, catalogOrbit(requireCatalogBody(p))))];
    duration = (years ?? 12) * YEAR;
    removeAt = 30 * DAY;
    focus = id;
    summary = `Al desaparecer ${art(c.label)}, sus lunas quedan libres y el resto del Sistema Solar pierde su influencia gravitatoria.`;
    if (id === "jupiter")
      extraAssumptions.push("Los efectos de largo plazo (resonancias seculares, cinturón de asteroides, bombardeo de cometas) actúan en millones de años y no se simulan aquí; se cuantifican los cambios en esta ventana temporal.");
  } else {
    const prim = c.orbit?.primary ?? "sun";
    const siblings = [prim, id];
    bodies = siblings.map((s) => bodyFromCatalog(s, s === prim ? { type: "origin" } : catalogOrbit(requireCatalogBody(s))));
    duration = (years ?? 0.5) * YEAR;
    removeAt = 5 * DAY;
    frameCenter = prim;
    focus = prim;
    summary = `${Art(c.label)} desaparece del sistema.`;
  }
  return finish({
    req,
    title: `¿Qué pasaría si ${art(c.label)} desapareciera?`,
    summary,
    category: "universo",
    model: orbital({
      bodies,
      duration,
      integrator: "dopri5",
      timestep: 3600,
      tolerance: 1e-10,
      collisions: "merge",
      rocheDisruption: false,
      frameCenter,
      focus,
      removeBody: { id, at: removeAt },
      baseline: true,
      visualRadiusScale: 1,
    }),
    validation: "speculative",
    assumptions: [
      `${Art(c.label)} desaparece instantáneamente (premisa imposible: viola la conservación de la masa-energía).`,
      "Las órbitas iniciales son las órbitas medias J2000; la gravedad entre todos los cuerpos es exacta.",
      "Se simula en paralelo el sistema real (control) para medir las diferencias.",
      ...extraAssumptions,
    ],
  });
}

function buildBinaryStar(req: TemplateRequest): ScenarioSpec {
  const sep = (req.knobs.separationAU ?? 0.3) * AU;
  const m2 = (req.knobs.secondStarMass ?? 1) * requireCatalogBody("sun").mass;
  const m1 = requireCatalogBody("sun").mass;
  // circular binary around the barycentre
  const vrel = Math.sqrt((G * (m1 + m2)) / sep);
  const r1 = (sep * m2) / (m1 + m2), r2 = (sep * m1) / (m1 + m2);
  const v1 = (vrel * m2) / (m1 + m2), v2 = (vrel * m1) / (m1 + m2);
  const sun = bodyFromCatalog("sun", { type: "state", position: [-r1, 0, 0], velocity: [0, -v1, 0] }, { name: "Sol A" });
  const lum2 = requireCatalogBody("sun").luminosity! * Math.pow(m2 / m1, 3.5);
  const sun2: BodySpec = {
    ...bodyFromCatalog("sun", { type: "state", position: [r2, 0, 0], velocity: [0, v2, 0] }),
    id: "sun-b",
    name: "Sol B",
    catalogId: undefined,
    mass: m2,
    radius: 6.957e8 * Math.pow(m2 / m1, 0.8),
    luminosity: lum2,
    temperature: 5772 * Math.pow(m2 / m1, 0.5),
    appearance: m2 / m1 > 1.2 ? "star-f" : m2 / m1 < 0.8 ? "star-k" : "star-g",
  };
  const planets = ["mercury", "venus", "earth", "mars"].map((p) => {
    const c = requireCatalogBody(p);
    const o = c.orbit!;
    // planets keep the velocity they had around a single Sun (sudden appearance), unless keepCircular
    return bodyFromCatalog(p, {
      type: "orbit", primary: "sun", a: o.a, e: o.e, i: o.i, node: o.node ?? 0, peri: o.peri ?? 0, meanAnomaly: o.meanAnomaly ?? 0,
    });
  });
  // planets orbit the barycentre: we place them relative to Sol A but with velocities for a single Sun.
  const model = orbital({
    bodies: [sun, sun2, ...planets],
    duration: (req.knobs.years ?? 4) * YEAR,
    integrator: "dopri5",
    timestep: 3600,
    tolerance: 1e-10,
    collisions: "merge",
    rocheDisruption: false,
    frameCenter: "barycenter",
    focus: "earth",
    baseline: false,
  });
  return finish({
    req,
    title: "¿Qué pasaría si hubiera dos soles?",
    summary: `Una segunda estrella de ${fmtNum(m2 / m1)} masas solares orbita al Sol a ${fmtNum(sep / AU)} UA. Los planetas conservan su velocidad actual, pero ahora sienten el doble de masa central.`,
    category: "universo",
    model,
    validation: "approximate",
    assumptions: [
      `Binaria circular con separación ${fmtNum(sep / AU)} UA y período ${fmtNum((2 * Math.PI * Math.sqrt(sep ** 3 / (G * (m1 + m2)))) / DAY)} días.`,
      "La segunda estrella aparece de golpe (premisa hipotética); los planetas mantienen las velocidades que tenían con un solo Sol.",
      `Luminosidad de la segunda estrella ∝ M^3,5 (relación masa-luminosidad de la secuencia principal): ${fmtNum(lum2 / 3.828e26)} L☉.`,
      "Las temperaturas son de equilibrio radiativo (sin efecto invernadero ni inercia térmica).",
    ],
  });
}

function buildGravityOff(req: TemplateRequest): ScenarioSpec {
  const hours = req.knobs.days ? req.knobs.days * 24 : 72;
  const bodies = [
    bodyFromCatalog("sun", { type: "origin" }),
    bodyFromCatalog("earth", catalogOrbit(requireCatalogBody("earth"))),
    bodyFromCatalog("moon", catalogOrbit(requireCatalogBody("moon"))),
  ];
  return finish({
    req,
    title: "¿Qué pasaría si desapareciera la gravedad?",
    summary: "Al anularse G, la Luna, la Tierra y todo objeto suelto siguen en línea recta con la velocidad que tenían; la atmósfera se dispersa a la velocidad térmica de sus moléculas.",
    category: "fisica",
    model: orbital({
      bodies,
      duration: hours * HOUR,
      integrator: "dopri5",
      timestep: 600,
      tolerance: 1e-10,
      collisions: "none",
      rocheDisruption: false,
      frameCenter: "earth",
      focus: "earth",
      gravityOff: { at: 2 * HOUR },
      baseline: true,
    }),
    validation: "speculative",
    assumptions: [
      "G = 0 de forma instantánea en todo el universo (premisa imposible).",
      "Las demás fuerzas siguen igual: la Tierra no se desarma por su resistencia mecánica, pero su interior (hoy comprimido a 360 GPa) se descomprimiría; ese proceso no se simula.",
      "La atmósfera se dispersa a la velocidad media térmica de las moléculas de N₂ a 288 K.",
    ],
  });
}

function buildModifyBody(req: TemplateRequest): ScenarioSpec {
  const id = req.entities[0] ?? "earth";
  const c = requireCatalogBody(id);
  const k = req.knobs;
  const mf = k.massFactor ?? 1, rf = k.radiusFactor ?? 1, df = k.distanceFactor ?? 1, sf = k.speedFactor ?? 1;
  let frameCenter: string;
  let duration: number;
  const makeBodies = (mf: number, rf: number, df: number, sf: number): BodySpec[] => {
    let bodies: BodySpec[];
    if (id === "earth") {
      bodies = [
        bodyFromCatalog("sun", { type: "origin" }),
        bodyFromCatalog("earth", catalogOrbit(c, c.orbit!.a * df), { mass: c.mass * mf, radius: c.radius * rf }),
        bodyFromCatalog("moon", catalogOrbit(requireCatalogBody("moon"))),
      ];
    } else if (id === "moon") {
      const moon = requireCatalogBody("moon");
      bodies = [
        bodyFromCatalog("earth", { type: "origin" }),
        bodyFromCatalog("moon", { type: "orbit", primary: "earth", a: moon.orbit!.a * df, e: moon.orbit!.e, i: 0, node: 0, peri: 0, meanAnomaly: 0 }, { mass: moon.mass * mf, radius: moon.radius * rf }),
      ];
    } else {
      const prim = c.orbit?.primary ?? "sun";
      bodies = [bodyFromCatalog(prim, { type: "origin" }), bodyFromCatalog(id, catalogOrbit(c, (c.orbit?.a ?? 1e9) * df), { mass: c.mass * mf, radius: c.radius * rf })];
    }
    if (sf !== 1) {
      // A speed factor changes the orbit shape: v' = sf·v at pericentre, same position.
      for (const b of bodies) {
        if (b.id === id && b.initial.type === "orbit") {
          const ini = b.initial;
          const mu = G * (bodies.find((x) => x.id === ini.primary)!.mass + b.mass);
          const r = ini.a * (1 - ini.e);
          const v = Math.sqrt(mu * (2 / r - 1 / ini.a)) * sf;
          const aNew = 1 / (2 / r - (v * v) / mu);
          if (aNew > 0) {
            const eNew = Math.min(0.99, Math.abs(1 - r / aNew));
            // slower than at pericentre → the same point becomes the apocentre: rotate the periapsis by 180°
            b.initial = sf >= 1
              ? { ...ini, a: aNew, e: eNew, meanAnomaly: 0 }
              : { ...ini, a: aNew, e: eNew, meanAnomaly: 180, peri: (ini.peri + 180) % 360 };
          }
        }
      }
    }
    return bodies;
  };
  const bodies = makeBodies(mf, rf, df, sf);
  const controlBodies = makeBodies(1, 1, 1, 1);
  if (id === "earth" || id === "moon") {
    frameCenter = "earth";
    duration = (k.days ?? (id === "earth" ? 120 : 90)) * DAY;
  } else {
    const prim = c.orbit?.primary ?? "sun";
    frameCenter = prim;
    const P = c.orbit ? 2 * Math.PI * Math.sqrt(((c.orbit.a * df) ** 3) / (G * requireCatalogBody(prim).mass)) : YEAR;
    duration = k.days ? k.days * DAY : Math.min(3 * P, 30 * YEAR);
  }
  const changes: string[] = [];
  if (mf !== 1) changes.push(`masa × ${fmtNum(mf)}`);
  if (rf !== 1) changes.push(`radio × ${fmtNum(rf)}`);
  if (df !== 1) changes.push(`distancia orbital × ${fmtNum(df)}`);
  if (sf !== 1) changes.push(`velocidad orbital × ${fmtNum(sf)}`);
  return finish({
    req,
    title: `¿Qué pasaría si ${art(c.label)} cambiara (${changes.join(", ") || "sin cambios"})?`,
    summary: `Se compara el sistema modificado con el real, integrando ambos con la misma precisión.`,
    category: "astronomia",
    model: orbital({
      bodies, duration, integrator: "dopri5", timestep: 3600, tolerance: 1e-10, collisions: "fragment",
      rocheDisruption: true, frameCenter, focus: id, baseline: true, controlBodies,
    }),
    validation: "approximate",
    assumptions: [
      `Cambio aplicado de forma instantánea: ${changes.join(", ") || "ninguno"}.`,
      "El resto del sistema conserva sus órbitas medias J2000.",
      "Se simula también el sistema real como control.",
      ...(mf !== 1 && rf === 1 ? ["Al cambiar la masa sin cambiar el radio, cambia la densidad media."] : []),
    ],
  });
}

function buildStopRotation(req: TemplateRequest): ScenarioSpec {
  const mode = req.knobs.mode ?? "instant";
  const stop = mode === "gradual" ? (req.knobs.stopHours ?? 24) * HOUR : 0;
  return finish({
    req,
    title: "¿Qué pasaría si la Tierra dejara de girar?",
    summary:
      mode === "instant"
        ? "La corteza se detiene de golpe pero la atmósfera y los océanos conservan su impulso: vientos de hasta 465 m/s en el ecuador que se frenan por fricción."
        : "La rotación se frena gradualmente; se calcula la energía liberada, los vientos y la nueva duración del día.",
    category: "geologia",
    model: { engine: "rotation", body: "earth", mode, stopDuration: stop, atmosphereDragTimescale: 2.5 * DAY, duration: (req.knobs.days ?? 6) * DAY },
    validation: mode === "instant" ? "speculative" : "approximate",
    assumptions: [
      mode === "instant" ? "La Tierra sólida se detiene instantáneamente (premisa imposible: viola la conservación del momento angular)." : `La rotación se frena uniformemente en ${fmtNum(stop / HOUR)} h por un agente externo hipotético.`,
      "La atmósfera conserva su velocidad y la pierde por fricción con una escala de tiempo e-fold de 2,5 días (parámetro del modelo).",
      "La redistribución de los océanos hacia los polos (por la pérdida del abultamiento ecuatorial) se estima de forma estática.",
    ],
  });
}

function buildRelativity(req: TemplateRequest): ScenarioSpec {
  const k = req.knobs;
  const beta = Math.min(k.beta ?? 0.9, 0.999999999);
  const distanceLy = k.distanceLy ?? 4.2465;
  const profile = k.profile ?? "cruise";
  const g = k.properAccelerationG ?? 1;
  const destination = k.destinationName ?? (Math.abs(distanceLy - 4.2465) < 1e-6 ? "Próxima Centauri" : `un destino a ${fmtNum(distanceLy)} años luz`);
  return finish({
    req,
    title: profile === "accelerate-flip"
      ? `¿Qué pasaría si una nave viajara a ${destination} acelerando a ${fmtNum(g)} g y frenando a mitad de camino?`
      : `¿Qué pasaría si un objeto viajara al ${fmtNum(beta * 100, 4)} % de la velocidad de la luz?`,
    summary: "Relatividad especial: dilatación del tiempo, contracción de longitudes, energía cinética y aberración, calculadas con las transformaciones de Lorentz.",
    category: "fisica",
    model: {
      engine: "relativity",
      profile,
      beta,
      properAcceleration: g * 9.80665,
      distance: distanceLy * LIGHT_YEAR,
      destination,
      objectLength: 100,
      objectMass: 1e6,
    },
    validation: "validated",
    assumptions: [
      "Relatividad especial exacta (espacio-tiempo plano, sin gravedad).",
      `Distancia en el marco de partida: ${fmtNum(distanceLy)} años luz (${destination}).`,
      profile === "cruise" ? "Velocidad constante durante todo el viaje (las fases de aceleración se ignoran)." : "Aceleración propia constante hasta la mitad del camino y frenado simétrico.",
      "Nave de 100 m de longitud propia y 1000 toneladas de masa en reposo.",
    ],
  });
}

function buildFreezeOceans(req: TemplateRequest): ScenarioSpec {
  return finish({
    req,
    title: "¿Qué pasaría si toda el agua de los océanos se congelara?",
    summary: "Balance de energía del congelamiento, cambio de volumen y retroalimentación hielo-albedo con un modelo climático de balance energético.",
    category: "naturaleza",
    model: { engine: "thermo", freezeFraction: req.knobs.freezeFraction ?? 1, initialOceanTemperature: 276.7, iceAlbedo: 0.6, oceanAlbedo: 0.06, years: req.knobs.years ?? 200, co2Forcing: 0 },
    validation: "approximate",
    assumptions: [
      "Masa oceánica 1,335×10²¹ kg a 3,5 °C de media (NOAA).",
      "El congelamiento ocurre por una extracción de calor hipotética; luego el clima evoluciona libremente.",
      "Modelo de balance energético de una capa (Budyko–Sellers simplificado) con retroalimentación hielo-albedo.",
      "Sin circulación oceánica, nubes dinámicas ni ciclo del carbono.",
    ],
  });
}

function buildColony(req: TemplateRequest): ScenarioSpec {
  const id = req.entities[0] ?? "mars";
  const c = requireCatalogBody(id);
  if (c.kind === "star" || c.composition === "gas" || c.composition === "ice-giant")
    throw new TemplateError(`${Art(c.label)} no tiene una superficie sólida donde construir; probá con Marte, la Luna, Venus o Titán.`);
  return finish({
    req,
    title: `¿Qué pasaría si construyéramos una ciudad en ${art(c.label)}?`,
    summary: `Condiciones físicas de ${art(c.label)} para una colonia: gravedad, presión, temperatura, radiación, energía solar y cómo se mueve un objeto lanzado allí comparado con la Tierra.`,
    category: "tecnologia",
    model: {
      engine: "colony", body: id, population: req.knobs.population ?? 1000, domeRadius: 150, internalPressure: 70_000,
      projectileSpeed: req.knobs.projectileSpeed ?? 20, projectileAngle: 45, projectileMass: 0.43, projectileDiameter: 0.22, powerPerPerson: 5000,
    },
    validation: "conceptual",
    assumptions: [
      `Datos ambientales de ${art(c.label)}: fichas planetarias de la NASA.`,
      "La trayectoria balística (con arrastre aerodinámico) se integra numéricamente; la ciudad es una visualización conceptual.",
      "Hábitats presurizados a 0,7 atm; 5 kW por persona.",
    ],
  });
}

function buildCustomOrbital(req: TemplateRequest): ScenarioSpec {
  const bodies: BodySpec[] = [];
  const all = [...req.entities];
  if (!all.length && !(req.customBodies ?? []).length) throw new TemplateError("No se indicaron cuerpos para el sistema.");
  // catalog bodies keep their catalog orbits when the primary is present
  const present = new Set(all);
  const root = all.map((id) => requireCatalogBody(id)).sort((a, b) => b.mass - a.mass)[0];
  for (const id of all) {
    const c = requireCatalogBody(id);
    const init: InitialState = c.id === root?.id ? { type: "origin" } : c.orbit && present.has(c.orbit.primary) ? catalogOrbit(c) : { type: "orbit", primary: root.id, a: Math.max(10 * root.radius, c.orbit?.a ?? 50 * root.radius), e: 0, i: 0, node: 0, peri: 0, meanAnomaly: 0 };
    bodies.push(bodyFromCatalog(c.id, init));
  }
  for (const cb of req.customBodies ?? []) {
    const primary = root ?? undefined;
    const init: InitialState = primary
      ? { type: "orbit", primary: primary.id, a: req.knobs.distance ?? 30 * primary.radius, e: 0, i: 0, node: 0, peri: 0, meanAnomaly: 90 }
      : { type: "origin" };
    bodies.push(customToBody(cb, init));
  }
  const prim = root ? root.id : bodies[0].id;
  const longest = Math.max(...bodies.map((b) => (b.initial.type === "orbit" ? 2 * Math.PI * Math.sqrt(b.initial.a ** 3 / (G * (requireCatalogBody(prim)?.mass ?? b.mass))) : 0)));
  return finish({
    req,
    title: req.title ?? "Sistema gravitatorio personalizado",
    summary: "Sistema construido a partir de la hipótesis; se integra la gravitación entre todos sus cuerpos.",
    category: "astronomia",
    model: orbital({
      bodies, duration: req.knobs.days ? req.knobs.days * DAY : Math.min(Math.max(longest * 2, 10 * DAY), 50 * YEAR),
      integrator: "dopri5", timestep: 600, tolerance: 1e-10, collisions: "fragment", rocheDisruption: true, frameCenter: prim, focus: prim,
    }),
    validation: "approximate",
    assumptions: ["Órbitas iniciales circulares salvo cuerpos con órbita de catálogo.", "Gravitación newtoniana exacta; colisiones con modelos de escalado."],
  });
}

export function buildScenario(req: TemplateRequest): ScenarioSpec {
  switch (req.template) {
    case "collision": return buildCollision(req);
    case "spiral-approach": return buildSpiral(req);
    case "remove-body": return buildRemoveBody(req);
    case "binary-star": return buildBinaryStar(req);
    case "gravity-off": return buildGravityOff(req);
    case "modify-body": return buildModifyBody(req);
    case "stop-rotation": return buildStopRotation(req);
    case "relativistic-travel": return buildRelativity(req);
    case "freeze-oceans": return buildFreezeOceans(req);
    case "colony": return buildColony(req);
    case "custom-orbital": return buildCustomOrbital(req);
  }
}


/**
 * Local (offline) interpreter. Deterministic rule-based NLU that maps a hypothesis in Spanish or
 * English onto an experiment template + entities + knobs. Used when no AI key is configured, when
 * the device is offline, or as a fallback when the AI answer fails validation.
 */
import { getCatalogBody } from "../catalog/bodies";
import { DAY, HOUR, YEAR } from "../core/constants";
import type { CustomBody, Knobs, TemplateId, TemplateRequest } from "../scenario/templates";
import { extractFactor, extractQuantities, findEntities, normalize, type Quantity } from "./text";

export interface Interpretation {
  status: "ok" | "ambiguous" | "unsupported";
  source: "local" | "claude";
  restatement: string;
  request?: TemplateRequest;
  candidates?: { label: string; request: TemplateRequest }[];
  reason?: string;
  alternative?: { label: string; request: TemplateRequest };
  confidence: number;
  detected: { entities: string[]; quantities: string[]; intent: string };
}

const has = (t: string, ...words: (string | RegExp)[]) =>
  words.some((w) => (typeof w === "string" ? t.includes(w) : w.test(t)));

const PREFIXES = [
  /^(y )?(que|q) (pasaria|sucederia|ocurriria) si /,
  /^(quiero|me gustaria|quisiera) (saber|ver) (que|q) (pasaria|sucederia|ocurriria) si /,
  /^(mostrame|muestrame|simula|simular|simulame) (que pasaria si |que pasa si |)?/,
  /^what (would|will) happen if /,
  /^what if /,
  /^imagina (que|si) /,
  /^si /,
];

export function stripPrefix(t: string): string {
  let s = t;
  for (const p of PREFIXES) s = s.replace(p, "");
  return s.trim();
}

const COLLIDE = /\b(chocar\w*|choque\w*|choca\w*|impact\w*|colision\w*|estrell\w*|golpe\w*|cayera\w* (sobre|en|contra)|caer\w* (sobre|en|contra)|crash\w*|collid\w*|hit\w*|smash\w*|embist\w*)\b/;
const SLOW = /\b(lentamente|poco a poco|gradualmente|en espiral|cada vez mas cerca|lento|slowly|gradually|spiral)\b/;
const APPROACH = /\b(acerc\w*|aproxim\w*|approach\w*|closer|cerca)\b/;
const VANISH = /\b(desapareci\w*|desaparec\w*|no existiera|dejara de existir|no hubiera|se esfumara|se evaporara|disappear\w*|vanish\w*|didn ?t exist|no longer existed)\b/;
const GRAVITY = /\b(gravedad|gravity|gravitacion)\b/;
const STOP_SPIN = /\b(dejara de (girar|rotar)|dejase de (girar|rotar)|se detuviera|detuviera su rotacion|stop(ped)? (spinning|rotating)|sin rotacion|no girara|frenara su rotacion)\b/;
const FREEZE = /\b(congel\w*|froze|freez\w*|glaciacion|bola de nieve)\b/;
const OCEAN = /\b(oceano\w*|mares|agua|ocean\w*|sea\w*)\b/;
/** Named interstellar destinations (distances from the Sun, light-years). */
const STARS: { re: RegExp; name: string; ly: number }[] = [
  { re: /\bpr[oó]xima( centauri)?\b/, name: "Próxima Centauri", ly: 4.2465 },
  { re: /\balfa centauri|alpha centauri\b/, name: "Alfa Centauri", ly: 4.37 },
  { re: /\bestrella de barnard|barnard\b/, name: "la estrella de Barnard", ly: 5.96 },
  { re: /\bsirio|sirius\b/, name: "Sirio", ly: 8.6 },
  { re: /\bvega\b/, name: "Vega", ly: 25 },
  { re: /\btrappist\b/, name: "TRAPPIST-1", ly: 40.7 },
  { re: /\bcentro (de la )?gal[aá]ctico|centro de la v[ií]a l[aá]ctea|galactic center\b/, name: "el centro de la Vía Láctea", ly: 26_000 },
  { re: /\bandr[oó]meda\b/, name: "la galaxia de Andrómeda", ly: 2.5e6 },
];

const LIGHT = /\b(velocidad[a-z ]{0,30}de la luz|velocidad[a-z ]{0,20}luz|speed of light|velocidad luz|light ?speed|relativ\w*|casi a la luz|near light|\d+(\.\d+)?\s*c\b)/;
const COLONY = /\b(ciudad\w*|colonia\w*|coloniz\w*|vivir en|viviera\w* en|construy\w*|base en|habitar\w*|asentamiento\w*|city|colony|colonize|settle\w*|terraform\w*)\b/;
const TWO_SUNS = /\b(dos soles|two suns|segundo sol|otro sol|otra estrella|second sun|sol doble|binari\w*|tatooine)\b/;
const MASS = /\b(masa|masiv\w*|pes\w*|mass\w*|heav\w*)\b/;
const SIZE = /\b(grande|tamano|radio|chic\w*|pequen\w*|big\w*|size|small\w*|larger)\b/;
const DIST = /\b(cerca|lejos|distancia|closer|farther|further|distance)\b/;
const SPEED = /\b(velocidad|rapid\w*|lent\w*|fast\w*|slow\w*|speed)\b/;
const EXTRA_MOON = /\b(dos lunas|otra luna|segunda luna|mas lunas|two moons|another moon|second moon|otro satelite|segundo satelite)\b/;

/** Pick the first quantity of a kind. */
const q = (qs: Quantity[], k: Quantity["kind"]) => qs.find((x) => x.kind === k)?.value;

const genericAsteroid = (t: string, qs: Quantity[]): CustomBody => {
  const isComet = /\bcomet\w*\b/.test(t);
  // size: "de 10 km" → diameter
  const len = q(qs, "length");
  const diameter = len && len < 5e6 ? len : isComet ? 5_000 : 1_000;
  const density = isComet ? 600 : 2_600;
  const radius = diameter / 2;
  return {
    id: isComet ? "cometa" : "asteroide",
    name: isComet ? `Cometa de ${fmtLen(diameter)}` : `Asteroide de ${fmtLen(diameter)}`,
    kind: isComet ? "comet" : "asteroid",
    composition: isComet ? "cometary" : "rocky",
    mass: (4 / 3) * Math.PI * radius ** 3 * density,
    radius,
    appearance: isComet ? "comet" : "asteroid",
  };
};

const fmtLen = (m: number) => (m >= 1000 ? `${+(m / 1000).toPrecision(3)} km` : `${+m.toPrecision(3)} m`);

const label = (id: string) => getCatalogBody(id)?.label ?? id;

export function interpretLocal(question: string): Interpretation {
  const t0 = normalize(question);
  const t = stripPrefix(t0);
  const qs = extractQuantities(t);
  const ents = findEntities(t);
  const ids = ents.map((e) => e.id);
  const factor = extractFactor(t, qs);
  const mentionsAsteroid = /\b(asteroide\w*|meteorit\w*|meteoro\w*|cometa\w*|asteroid\w*|comet\w*|roca espacial)\b/.test(t);
  const base = { entities: ids, quantities: qs.map((x) => x.raw) };
  const ok = (intent: string, template: TemplateId, entities: string[], knobs: Knobs, restatement: string, confidence = 0.85, customBodies?: CustomBody[]): Interpretation => ({
    status: "ok",
    source: "local",
    restatement,
    confidence,
    request: { template, entities, knobs, question, customBodies },
    detected: { ...base, intent },
  });

  if (!t) {
    return { status: "ambiguous", source: "local", restatement: "No escribiste ninguna hipótesis.", confidence: 0, candidates: defaultCandidates(question), detected: { ...base, intent: "vacío" } };
  }

  // 1) relativity (explicit fraction of c, or an interstellar trip under constant thrust)
  const star = STARS.find((st) => st.re.test(t));
  const thrustTrip = q(qs, "acceleration-g") !== undefined && (star !== undefined || /\b(viaj\w*|nave|cohete|ship|rocket|travel\w*)\b/.test(t));
  if (has(t, LIGHT) || q(qs, "fraction-c") !== undefined || thrustTrip) {
    let beta = q(qs, "fraction-c");
    if (beta === undefined) beta = has(t, /\b(casi|cerca|near|close to|cercana)\b/) ? 0.99 : 0.9;
    if (beta >= 1) {
      return {
        status: "unsupported", source: "local", confidence: 0.8,
        restatement: "Viajar a la velocidad de la luz o más rápido.",
        reason: "Un objeto con masa no puede alcanzar ni superar la velocidad de la luz: haría falta energía infinita (relatividad especial). No hay un modelo físico para eso.",
        alternative: { label: "Simular un viaje al 99,99 % de la velocidad de la luz", request: { template: "relativistic-travel", entities: [], knobs: { beta: 0.9999 }, question } },
        detected: { ...base, intent: "relatividad (v ≥ c)" },
      };
    }
    const dist = q(qs, "length");
    const accel = q(qs, "acceleration-g");
    const flip = accel !== undefined || /\bacelera\w*\b/.test(t);
    const distanceLy = dist ? dist / 9.4607304725808e15 : star?.ly;
    const where = star && !dist ? star.name : undefined;
    return ok("relatividad", "relativistic-travel", [], {
      beta, distanceLy, destinationName: where,
      profile: flip ? "accelerate-flip" : "cruise",
      properAccelerationG: accel,
    }, flip
      ? `Una nave viaja${where ? ` a ${where}` : ""} con aceleración propia constante de ${accel ?? 1} g y frena a mitad de camino.`
      : `Un objeto viaja al ${+(beta * 100).toPrecision(6)} % de la velocidad de la luz${where ? ` hacia ${where}` : ""}.`);
  }

  // 2) gravity disappears
  if (has(t, GRAVITY) && (has(t, VANISH) || /\b(sin gravedad|no hubiera gravedad|cero gravedad|zero gravity|no gravity|se apagara|turned off)\b/.test(t))) {
    const tm = q(qs, "time");
    return ok("gravedad desaparece", "gravity-off", [], { days: tm ? Math.min(tm / DAY, 30) : undefined }, "La gravedad deja de existir de golpe.");
  }

  // 3) Earth stops spinning
  if (has(t, STOP_SPIN) || (/\b(rotacion|girar|rotar|spin\w*)\b/.test(t) && /\b(detuv\w*|par\w*|stop\w*|frenar\w*|dejar\w*)\b/.test(t))) {
    const gradual = has(t, SLOW) || /\b(frenara|desacelerara|en \d+)\b/.test(t);
    const tm = q(qs, "time");
    return ok("rotación se detiene", "stop-rotation", ["earth"], { mode: gradual ? "gradual" : "instant", stopHours: tm ? tm / HOUR : undefined },
      gradual ? "La rotación de la Tierra se frena gradualmente hasta detenerse." : "La Tierra deja de girar de golpe.");
  }

  // 4) oceans freeze
  if (has(t, FREEZE) && (has(t, OCEAN) || ids.includes("earth") || !ids.length)) {
    const pct = q(qs, "percent");
    return ok("océanos congelados", "freeze-oceans", ["earth"], { freezeFraction: pct ?? 1, years: (q(qs, "time") ?? 0) / YEAR || undefined },
      `${pct ? `${pct * 100} % del` : "Todo el"} agua de los océanos se congela.`);
  }

  // 5) two suns
  if (has(t, TWO_SUNS)) {
    const sep = q(qs, "length");
    return ok("dos soles", "binary-star", ["sun"], { separationAU: sep ? sep / 1.495978707e11 : undefined, secondStarMass: factor && factor <= 10 ? factor : undefined },
      "Aparece una segunda estrella como el Sol.");
  }

  // 6) colony / city
  if (has(t, COLONY)) {
    const world = ids.find((id) => id !== "earth") ?? (ids[0] === "earth" ? undefined : "mars");
    if (!world) {
      return {
        status: "ambiguous", source: "local", confidence: 0.4, restatement: "Construir una ciudad, pero no sé en qué mundo.",
        candidates: ["mars", "moon", "venus", "titan"].map((w) => ({ label: `Una ciudad en ${label(w)}`, request: { template: "colony" as TemplateId, entities: [w], knobs: {}, question } })),
        detected: { ...base, intent: "colonia" },
      };
    }
    return ok("colonia", "colony", [world], { population: undefined, projectileSpeed: q(qs, "speed") }, `Construir una ciudad en ${label(world)}.`);
  }

  // 7) extra moon
  if (has(t, EXTRA_MOON)) {
    const moon = getCatalogBody("moon")!;
    return ok("otra luna", "custom-orbital", ["earth", "moon"], { distance: q(qs, "length") ?? 1.6 * moon.orbit!.a, days: 120 },
      "La Tierra tiene una segunda luna igual a la actual.", 0.75,
      [{ id: "luna-2", name: "Segunda Luna", kind: "moon", composition: "rocky", mass: moon.mass, radius: moon.radius, appearance: "moon" }]);
  }

  // 8) spiral approach (before collision: "se acercara lentamente ... hasta chocar")
  if (has(t, SLOW) && (has(t, APPROACH) || has(t, COLLIDE)) && ids.length >= 1) {
    const sat = pickSatellite(ids);
    if (sat) {
      const prim = ids.find((x) => x !== sat) ?? getCatalogBody(sat)?.orbit?.primary ?? "earth";
      const tm = q(qs, "time");
      return ok("acercamiento gradual", "spiral-approach", [sat, prim], { approachDays: tm ? tm / DAY : undefined },
        `${label(sat)} se acerca lentamente a ${label(prim)} hasta que la marea o el choque la destruyen.`);
    }
  }

  // 9) collision
  if (has(t, COLLIDE) || (mentionsAsteroid && has(t, /\b(cay\w*|fall\w*|lleg\w*|tierra|marte|luna)\b/))) {
    let entities = [...ids];
    let custom: CustomBody[] | undefined;
    if (mentionsAsteroid) {
      const a = genericAsteroid(t, qs);
      custom = [a];
      const named = ents.find((e) => ["apophis", "bennu", "chicxulub-impactor", "halley"].includes(e.id));
      const target = ids.find((id) => !["apophis", "bennu", "chicxulub-impactor", "halley"].includes(id)) ?? "earth";
      entities = named ? [named.id, target] : [a.id, target];
      if (named) custom = undefined;
    } else if (entities.length === 1) {
      const only = entities[0];
      const prim = getCatalogBody(only)?.orbit?.primary;
      entities = prim && prim !== "sun" ? [only, prim] : [only, "earth"];
      if (entities[0] === entities[1]) entities = ["moon", "earth"];
    } else if (entities.length === 0) {
      return {
        status: "ambiguous", source: "local", confidence: 0.3, restatement: "Un choque, pero no identifiqué los cuerpos.",
        candidates: [
          { label: "La Luna choca contra la Tierra", request: { template: "collision", entities: ["moon", "earth"], knobs: {}, question } },
          { label: "Un asteroide de 10 km impacta la Tierra", request: { template: "collision", entities: ["chicxulub-impactor", "earth"], knobs: {}, question } },
          { label: "Marte choca contra la Tierra", request: { template: "collision", entities: ["mars", "earth"], knobs: {}, question } },
        ],
        detected: { ...base, intent: "colisión" },
      };
    }
    // order: [projectile, target] — the "contra/con/sobre" complement is the target
    const [a, b] = entities;
    let proj = a, target = b;
    const pos = (id: string) => ents.find((e) => e.id === id)?.index ?? -1;
    const contraIdx = t.search(/\b(contra|con|sobre|en|into|with|on)\b/);
    if (contraIdx >= 0 && pos(a) > contraIdx && pos(b) < contraIdx) [proj, target] = [b, a];
    const speed = q(qs, "speed");
    const angle = q(qs, "angle");
    const len = qs.filter((x) => x.kind === "length").map((x) => x.value);
    const distance = len.find((x) => x > 5e6 && (!mentionsAsteroid || x !== len[0]));
    const mf = MASS.test(t) ? factor : undefined;
    const restate = `${custom?.[0]?.name ?? label(proj)} choca contra ${label(target)}${speed ? ` a ${speed / 1000} km/s` : ""}.`;
    return ok("colisión", "collision", [proj, target], { speed, impactAngleDeg: angle, distance, massFactor: mf }, restate, 0.9, custom);
  }

  // 10) a body disappears
  if (has(t, VANISH) && ids.length) {
    const target = ids[0];
    return ok("desaparición", "remove-body", [target], { years: (q(qs, "time") ?? 0) / YEAR || undefined }, `${label(target)} desaparece de golpe.`);
  }

  // 11) modify a body
  if (ids.length && (has(t, MASS) || has(t, SIZE) || has(t, DIST) || has(t, SPEED) || factor !== undefined)) {
    const id = ids[0];
    const knobs: Knobs = {};
    const fac = factor ?? (/\b(mas|more|bigger|closer|cerca)\b/.test(t) ? 2 : /\b(menos|less|smaller|lejos)\b/.test(t) ? 0.5 : undefined);
    if (has(t, MASS)) knobs.massFactor = fac ?? 2;
    else if (has(t, SIZE)) knobs.radiusFactor = /\b(chic\w*|pequen\w*|small\w*)\b/.test(t) ? 1 / (fac && fac > 1 ? fac : 2) : fac ?? 2;
    else if (has(t, DIST)) {
      const closer = /\b(cerca|closer|mitad|half)\b/.test(t);
      knobs.distanceFactor = factor ? (closer && factor > 1 ? 1 / factor : factor) : closer ? 0.5 : 2;
    } else if (has(t, SPEED)) knobs.speedFactor = /\b(lent\w*|slow\w*)\b/.test(t) ? 0.8 : fac && fac < 1.42 ? fac : 1.2;
    else knobs.massFactor = fac;
    const parts = [
      knobs.massFactor && `masa × ${knobs.massFactor}`,
      knobs.radiusFactor && `radio × ${+knobs.radiusFactor.toPrecision(3)}`,
      knobs.distanceFactor && `distancia × ${+knobs.distanceFactor.toPrecision(3)}`,
      knobs.speedFactor && `velocidad × ${+knobs.speedFactor.toPrecision(3)}`,
    ].filter(Boolean);
    return ok("modificar cuerpo", "modify-body", [id], knobs, `${label(id)} con ${parts.join(", ")}.`, 0.7);
  }

  // 12) only bodies mentioned: offer options
  if (ids.length) {
    const id = ids[0];
    const prim = getCatalogBody(id)?.orbit?.primary;
    const cands: { label: string; request: TemplateRequest }[] = [
      { label: `${label(id)} desaparece`, request: { template: "remove-body", entities: [id], knobs: {}, question } },
      { label: `${label(id)} tiene el doble de masa`, request: { template: "modify-body", entities: [id], knobs: { massFactor: 2 }, question } },
    ];
    if (prim && prim !== "sun") cands.unshift({ label: `${label(id)} choca contra ${label(prim)}`, request: { template: "collision", entities: [id, prim], knobs: {}, question } });
    if (ids.length >= 2) cands.unshift({ label: `${label(ids[0])} choca contra ${label(ids[1])}`, request: { template: "collision", entities: [ids[0], ids[1]], knobs: {}, question } });
    return {
      status: "ambiguous", source: "local", confidence: 0.4,
      restatement: `Hablás de ${ids.map(label).join(" y ")}, pero no identifiqué qué cambio querés simular.`,
      candidates: cands.slice(0, 4),
      detected: { ...base, intent: "indeterminado" },
    };
  }

  // 13) nothing recognised
  return {
    status: "unsupported", source: "local", confidence: 0.2,
    restatement: "No encontré objetos ni fenómenos físicos que pueda simular en esta hipótesis.",
    reason: "El intérprete local reconoce cuerpos del Sistema Solar, asteroides, la gravedad, la rotación terrestre, los océanos, viajes cercanos a la luz y colonias. Configurá una clave de IA para hipótesis más abiertas, o elegí una alternativa.",
    candidates: defaultCandidates(question),
    detected: { ...base, intent: "desconocido" },
  };
}

function pickSatellite(ids: string[]): string | undefined {
  // the less massive body that orbits something else in the list (or any moon)
  const bodies = ids.map((id) => getCatalogBody(id)!).filter(Boolean);
  const sorted = [...bodies].sort((a, b) => a.mass - b.mass);
  return sorted[0]?.id;
}

export function defaultCandidates(question: string): { label: string; request: TemplateRequest }[] {
  return [
    { label: "La Luna choca contra la Tierra", request: { template: "collision", entities: ["moon", "earth"], knobs: {}, question } },
    { label: "Júpiter desaparece", request: { template: "remove-body", entities: ["jupiter"], knobs: {}, question } },
    { label: "Un viaje al 99 % de la velocidad de la luz", request: { template: "relativistic-travel", entities: [], knobs: { beta: 0.99 }, question } },
    { label: "Una ciudad en Marte", request: { template: "colony", entities: ["mars"], knobs: {}, question } },
  ];
}

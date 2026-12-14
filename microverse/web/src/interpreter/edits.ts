/**
 * Local parser for natural-language modifications of the current experiment.
 * Output: structured PatchOps (see protocol/patch.ts). Nothing here touches the physics.
 */
import { getCatalogBody } from "../catalog/bodies";
import { DAY, HOUR, LIGHT_YEAR, YEAR } from "../core/constants";
import type { PatchOp } from "../protocol/patch";
import type { BodySpec, ScenarioSpec } from "../protocol/schema";
import { bodyFromCatalog } from "../scenario/templates";
import { extractFactor, extractQuantities, findEntities, normalize } from "./text";

export interface EditInterpretation {
  ok: boolean;
  ops: PatchOp[];
  summary: string;
  reason?: string;
  source: "local" | "claude";
}


export function interpretEditLocal(text: string, spec: ScenarioSpec): EditInterpretation {
  const t = normalize(text);
  const qs = extractQuantities(t);
  const factor = extractFactor(t, qs);
  const ops: PatchOp[] = [];
  const notes: string[] = [];
  const m = spec.model;
  const fail = (reason: string): EditInterpretation => ({ ok: false, ops: [], summary: "", reason, source: "local" });

  if (m.engine === "orbital") {
    const bodies = m.bodies;
    const mentioned = findEntities(t)
      .map((e) => bodies.find((b) => b.catalogId === e.id || b.id === e.id))
      .filter((b): b is BodySpec => !!b);
    // names of custom bodies
    for (const b of bodies) if (!mentioned.includes(b) && t.includes(normalize(b.name))) mentioned.push(b);
    const mover = bodies.find((b) => b.initial.type === "approach") ?? bodies.find((b) => b.id === m.decay?.body) ?? bodies.find((b) => b.id === m.focus && b.initial.type !== "origin") ?? bodies[1] ?? bodies[0];
    const target = mentioned[0] ?? mover;

    // add a satellite / body
    if (/\b(agreg\w*|anad\w*|sum\w*|pon\w*|add)\b/.test(t) && /\b(satelite|luna|moon|cuerpo|planeta|asteroide)\b/.test(t)) {
      const primary = bodies.find((b) => b.catalogId === "earth") ?? [...bodies].sort((a, b) => b.mass - a.mass)[0];
      const n = bodies.filter((b) => b.kind === "moon").length + 1;
      const moon = getCatalogBody("moon")!;
      let body: BodySpec;
      if (/\basteroide\b/.test(t)) {
        const r = (qs.find((x) => x.kind === "length")?.value ?? 2000) / 2;
        body = { id: `asteroide-${n}`, name: `Asteroide ${n}`, kind: "asteroid", composition: "rocky", mass: (4 / 3) * Math.PI * r ** 3 * 2600, radius: r, rotationPeriod: 6 * HOUR, axialTilt: 0, appearance: "asteroid", initial: { type: "approach", target: primary.id, distance: 40 * primary.radius, speed: 15000, impactParameter: 0.5, lon: 60, lat: 10 } };
      } else {
        const a = qs.find((x) => x.kind === "length")?.value ?? Math.max(primary.radius * 30, moon.orbit!.a * (0.6 + 0.5 * n));
        body = { ...bodyFromCatalog("moon", { type: "orbit", primary: primary.id, a, e: 0.02, i: 4, node: 0, peri: 0, meanAnomaly: 120 * n }), id: `luna-${n + 1}`, name: `Luna ${n + 1}`, catalogId: undefined };
      }
      ops.push({ op: "add-body", body });
      if (m.duration < 60 * DAY && body.kind === "moon") ops.push({ op: "set-model", field: "duration", value: 90 * DAY });
      return { ok: true, ops, summary: `Se agrega ${body.name}.`, source: "local" };
    }
    // remove
    if (/\b(quit\w*|sac\w*|elimin\w*|borr\w*|remove)\b/.test(t) && mentioned.length) {
      for (const b of mentioned) ops.push({ op: "remove-body", body: b.id });
      return { ok: true, ops, summary: `Se quita ${mentioned.map((b) => b.name).join(", ")}.`, source: "local" };
    }
    // mass
    if (/\b(masa|masiv\w*|pes\w*|mass)\b/.test(t) || (/\b(duplic\w*|tripl\w*)\b/.test(t) && !/\b(velocidad|distancia)\b/.test(t))) {
      const f = factor ?? (/\b(menos|menor|less)\b/.test(t) ? 0.5 : 2);
      ops.push({ op: "scale-body", body: target.id, field: "mass", factor: f });
      notes.push(`masa de ${target.name} × ${f}`);
    }
    // radius / size
    if (/\b(grande|tamano|radio|chic\w*|pequen\w*|size)\b/.test(t)) {
      const f = factor ?? (/\b(chic\w*|pequen\w*|small)\b/.test(t) ? 0.5 : 2);
      ops.push({ op: "scale-body", body: target.id, field: "radius", factor: f });
      notes.push(`radio de ${target.name} × ${f}`);
    }
    // distance
    const len = qs.find((x) => x.kind === "length")?.value;
    const moving = mentioned.find((b) => b.initial.type !== "origin") ?? mover;
    if (/\b(cerca|lejos|distancia|closer|farther|empiece|arranque|parta)\b/.test(t) || (len && !/\basteroide\b/.test(t))) {
      const init = moving.initial;
      const field = init.type === "approach" ? "distance" : init.type === "orbit" ? "a" : null;
      if (!field) return fail(`${moving.name} no tiene una distancia inicial editable.`);
      if (len) {
        ops.push({ op: "set-initial", body: moving.id, field, value: len });
        notes.push(`distancia inicial de ${moving.name} = ${Math.round(len / 1000).toLocaleString("es-AR")} km`);
      } else {
        const closer = /\b(cerca|closer|menos)\b/.test(t);
        const f = factor ? (closer && factor > 1 ? 1 / factor : factor) : closer ? 0.5 : 2;
        ops.push({ op: "scale-initial", body: moving.id, field, factor: f });
        notes.push(`distancia inicial de ${moving.name} × ${+f.toPrecision(3)}`);
      }
    }
    // speed
    const spd = qs.find((x) => x.kind === "speed")?.value;
    if (/\b(velocidad|rapid\w*|lent\w*|speed|fast\w*|slow\w*)\b/.test(t) || spd !== undefined) {
      const init = moving.initial;
      if (init.type !== "approach") {
        if (init.type === "orbit") {
          // orbital speed change → equivalent eccentric orbit handled by modify-body; here scale e/a heuristically is wrong: refuse clearly
          return fail("Para cambiar la velocidad orbital usá el editor de parámetros (semieje y excentricidad) o formulá la hipótesis como «¿qué pasaría si X fuera más rápido?».");
        }
        return fail(`${moving.name} no tiene velocidad inicial editable.`);
      }
      if (spd !== undefined) {
        ops.push({ op: "set-initial", body: moving.id, field: "speed", value: spd });
        notes.push(`velocidad inicial = ${spd / 1000} km/s`);
      } else {
        const slower = /\b(lent\w*|slow\w*|menos)\b/.test(t);
        const cur = init.speed;
        if (cur === 0) {
          const v = slower ? 0 : 5000;
          ops.push({ op: "set-initial", body: moving.id, field: "speed", value: v });
          notes.push(`velocidad inicial = ${v / 1000} km/s (antes partía del reposo)`);
        } else {
          const f = factor ?? (slower ? 0.5 : 2);
          ops.push({ op: "scale-initial", body: moving.id, field: "speed", factor: f });
          notes.push(`velocidad inicial × ${f}`);
        }
      }
    }
    // impact angle
    const ang = qs.find((x) => x.kind === "angle")?.value;
    if (ang !== undefined || /\b(rasante|frontal|de frente|oblicu\w*|head.on|grazing)\b/.test(t)) {
      const b = ang !== undefined ? Math.sin((Math.min(ang, 89) * Math.PI) / 180) : /\b(frontal|de frente|head.on)\b/.test(t) ? 0 : 0.9;
      if (mover.initial.type === "approach") {
        ops.push({ op: "set-initial", body: mover.id, field: "impactParameter", value: b });
        notes.push(`ángulo de impacto ≈ ${ang ?? (b === 0 ? 0 : 64)}° desde la vertical`);
      }
    }
  }

  if (m.engine === "relativity") {
    const beta = qs.find((x) => x.kind === "fraction-c")?.value;
    if (beta !== undefined) {
      if (beta >= 1) return fail("La velocidad debe ser menor que la de la luz.");
      ops.push({ op: "set-model", field: "beta", value: beta });
      notes.push(`velocidad = ${beta * 100} % de c`);
    }
    const d = qs.find((x) => x.kind === "length")?.value;
    if (d) { ops.push({ op: "set-model", field: "distance", value: d }); notes.push(`distancia = ${(d / LIGHT_YEAR).toPrecision(3)} años luz`); }
    if (/\bacelera\w*\b/.test(t)) { ops.push({ op: "set-model", field: "profile", value: "accelerate-flip" }); notes.push("perfil con aceleración constante"); }
    if (/\b(constante|crucero)\b/.test(t)) { ops.push({ op: "set-model", field: "profile", value: "cruise" }); notes.push("velocidad crucero"); }
  }
  if (m.engine === "rotation") {
    if (/\b(gradual|lent\w*|poco a poco)\b/.test(t)) { ops.push({ op: "set-model", field: "mode", value: "gradual" }); ops.push({ op: "set-model", field: "stopDuration", value: (qs.find((x) => x.kind === "time")?.value ?? 24 * HOUR) }); notes.push("frenado gradual"); }
    if (/\b(de golpe|instant\w*|repent\w*)\b/.test(t)) { ops.push({ op: "set-model", field: "mode", value: "instant" }); notes.push("frenado instantáneo"); }
  }
  if (m.engine === "thermo") {
    const pct = qs.find((x) => x.kind === "percent")?.value;
    if (pct !== undefined) { ops.push({ op: "set-model", field: "freezeFraction", value: Math.min(pct, 1) }); notes.push(`fracción congelada = ${pct * 100} %`); }
    const co2 = /\b(co2|invernadero|dioxido)\b/.test(t);
    if (co2) { ops.push({ op: "set-model", field: "co2Forcing", value: (factor ?? 2) > 1 ? 3.7 * Math.log2(factor ?? 2) : -3.7 }); notes.push("forzamiento de CO₂"); }
  }
  if (m.engine === "colony") {
    const world = findEntities(t)[0];
    if (world) { ops.push({ op: "set-model", field: "body", value: world.id }); notes.push(`mundo = ${getCatalogBody(world.id)?.label}`); }
    const spd = qs.find((x) => x.kind === "speed")?.value;
    if (spd) { ops.push({ op: "set-model", field: "projectileSpeed", value: spd }); notes.push(`lanzamiento a ${spd} m/s`); }
  }
  // generic: duration / precision / integrator
  const tm = qs.find((x) => x.kind === "time")?.value;
  if (tm && /\b(simul\w*|durante|dur\w*|por)\b/.test(t) && m.engine !== "rotation") {
    if (m.engine === "thermo") ops.push({ op: "set-model", field: "years", value: Math.max(1, tm / YEAR) });
    else ops.push({ op: "set-model", field: "duration", value: tm });
    notes.push(`duración = ${tm >= YEAR ? (tm / YEAR).toPrecision(3) + " años" : (tm / DAY).toPrecision(3) + " días"}`);
  }
  if (m.engine === "orbital") {
    if (/\b(mas precis\w*|mayor precision|more precise|more accuracy)\b/.test(t)) { ops.push({ op: "scale-model", field: "tolerance", factor: 0.01 }); notes.push("tolerancia × 0,01"); }
    for (const [k, v] of [["rk4", "rk4"], ["runge", "rk4"], ["leapfrog", "leapfrog"], ["verlet", "leapfrog"], ["dormand", "dopri5"], ["adaptativ", "dopri5"]] as const)
      if (t.includes(k)) { ops.push({ op: "set-model", field: "integrator", value: v }); notes.push(`integrador ${v}`); break; }
  }
  if (!ops.length) {
    return fail("No identifiqué qué parámetro cambiar. Probá con: «duplicá la masa de la Luna», «que empiece más cerca», «a 20 km/s», «agregá otro satélite» o usá el editor de parámetros.");
  }
  return { ok: true, ops, summary: notes.join("; ") + ".", source: "local" };
}


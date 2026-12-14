/**
 * Local scientific explanation generator. Every sentence is assembled from engine results
 * (their display strings) and events: no number appears here that the engine did not compute.
 * When a value is missing, the sentence is omitted rather than invented.
 */
import type { ResultItem, SimOutput } from "../engines/types";
import type { ScenarioSpec } from "../protocol/schema";
import { VALIDATION_LABELS } from "../protocol/schema";
import { fmtNum } from "../core/format";

export interface Explanation {
  paragraphs: string[];
  modelNote: string;
  caveats: string[];
  numerics: string;
}

export function explain(out: SimOutput, spec: ScenarioSpec): Explanation {
  const R = new Map(out.results.map((r) => [r.key, r]));
  const d = (k: string) => R.get(k)?.display;
  const P: string[] = [];
  const say = (parts: (string | undefined | false)[], sentence: (...xs: string[]) => string) => {
    if (parts.every((x) => typeof x === "string" && x.length)) P.push(sentence(...(parts as string[])));
  };
  if (spec.summary) P.push(spec.summary);
  const ev = (kind: string) => out.events.find((e) => e.kind === kind);

  switch (out.engine) {
    case "orbital": {
      const m = spec.model.engine === "orbital" ? spec.model : null;
      const impact = ev("collision");
      if (impact) {
        say([d("d0"), d("v0")], (a, b) => `Al comenzar, los cuerpos están a ${a} (centro a centro) y se acercan a ${b}.`);
        const roche = ev("roche");
        if (roche) P.push(`${roche.title}. ${roche.detail}`);
        say([d("tImpact"), d("vImpact"), d("angle")], (a, b, c) => `La gravedad los acelera y el contacto ocurre a los ${a}, a ${b}, con un ángulo de ${c} respecto de la vertical.`);
        say([d("energy")], (a) => `La energía cinética del choque es ${a}.`);
        if (R.has("craterD")) {
          say([d("craterD"), d("craterDepth")], (a, b) => `Es un impacto de craterización: el cráter final mide ${a} de diámetro y ${b} de profundidad.`);
          say([d("seismic")], (a) => `La sacudida equivale a un terremoto de magnitud ${a}.`);
        } else {
          say([d("regime"), d("mlr")], (a, b) => `Según las leyes de escalado de colisiones gigantes, el resultado es «${a}»: el cuerpo remanente conserva ${b}.`);
          say([d("magma"), d("dT")], (a, b) => `La energía depositada alcanza para un océano de magma equivalente a ${a} de profundidad y calienta el remanente en promedio ${b}.`);
          if (R.has("oceans")) say([d("oceans")], (a) => `Comparada con la energía necesaria para evaporar todos los océanos, la energía térmica es ${a}.`);
        }
        say([d("debris")], (a) => `Se eyectan ${a} de material.`);
        if (R.has("fall")) say([d("fall"), d("orbit"), d("escape")], (a, b, c) => `De los fragmentos que el motor sigue uno por uno: ${a} vuelven a caer, ${b} quedan ligados y ${c} escapan.`);
        say([d("day")], (a) => `La rotación cambia por el momento angular del impacto: el día pasa a durar ${a}.`);
      } else if (m?.gravityOff) {
        const g = ev("gravity-off");
        if (g) P.push(`${g.title}. ${g.detail}`);
        say([d("vEq"), d("lift1h")], (a, b) => `Un objeto suelto en el ecuador sigue en línea recta a ${a}: en una hora ya está ${b} por encima del suelo, porque la superficie se curva debajo de él.`);
        say([d("vth"), d("atmDay")], (a, b) => `Las moléculas de aire se mueven en promedio a ${a}; sin gravedad, la atmósfera se expande unos ${b} por día.`);
        say([d("moonFinal")], (a) => `La Luna deja de orbitar y se aleja en línea recta: al final de la simulación está a ${a}.`);
      } else {
        for (const e of out.events.filter((x) => x.importance >= 2 && x.kind !== "start" && x.kind !== "end")) P.push(`${e.title}. ${e.detail}`);
        const cmp = out.results.filter((r) => /^(freed|disp|da|de):/.test(r.key));
        if (cmp.length) P.push("Comparado con el sistema real simulado en paralelo: " + cmp.slice(0, 6).map((r) => `${lc(r.label)}: ${r.display}`).join("; ") + ".");
        say([d("minSep")], (a) => `La distancia mínima alcanzada fue ${a}.`);
      }
      break;
    }
    case "relativity": {
      say([d("beta"), d("gamma")], (a, b) => `La nave viaja a ${a}; el factor de Lorentz es γ = ${b}.`);
      say([d("T"), d("tau")], (a, b) => `Para quienes esperan en la Tierra el viaje dura ${a}, pero para la tripulación pasan solo ${b}.`);
      say([d("dt")], (a) => `Al llegar, la tripulación es ${a} más joven que si se hubiera quedado.`);
      say([d("distC"), d("len")], (a, b) => `Desde la nave, la distancia al destino se contrae a ${a}; desde la Tierra, la nave mide ${b}.`);
      say([d("ke"), d("keWorld")], (a, b) => `Su energía cinética es ${a}: el consumo energético mundial de ${b}.`);
      say([d("doppler"), d("aberr")], (a, b) => `La luz de las estrellas de adelante llega con ${a}, y las estrellas que estaban de costado aparecen a ${b}.`);
      say([d("mr")], (a) => `Incluso con un cohete de fotones ideal, la relación entre masa inicial y final sería ${a}.`);
      break;
    }
    case "rotation": {
      say([d("veq"), d("erot")], (a, b) => `El suelo del ecuador gira a ${a}; detenerlo exige disipar ${b}.`);
      say([d("maxwind"), d("cat5")], (a, b) => `La atmósfera conserva su impulso: el viento respecto del suelo llega a ${a}, ${b} que un huracán categoría 5.`);
      say([d("dtatm")], (a) => `Si toda esa energía del aire se disipa en calor, la atmósfera se calienta en promedio ${a}.`);
      say([d("seaEq"), d("seaPole")], (a, b) => `Sin la fuerza centrífuga, los océanos migran hacia los polos: el nivel del mar cambia ${a} en el ecuador y ${b} en los polos (equilibrio final).`);
      say([d("newday")], (a) => `Un día solar pasaría a durar ${a}: medio año de luz y medio de noche.`);
      break;
    }
    case "thermo": {
      say([d("E"), d("years")], (a, b) => `Congelar los océanos requiere extraer ${a}, lo que la Tierra absorbe del Sol en ${b}.`);
      say([d("Elat")], (a) => `De esa energía, ${a} es calor latente de fusión.`);
      say([d("vol"), d("rise")], (a, b) => `El agua se expande ${a} al congelarse; la superficie del hielo quedaría ${b} por encima del nivel del mar actual.`);
      say([d("Tsnow"), d("Tfinal")], (a, b) => `Un planeta blanco refleja más luz: el modelo climático lleva la temperatura de equilibrio a ${a}; tras la simulación, ${b}.`);
      say([d("escape")], (a) => `Para salir de ese estado haría falta un forzamiento adicional de ${a}.`);
      break;
    }
    case "colony": {
      say([d("g"), d("weight")], (a, b) => `La gravedad es ${a}: una persona de 70 kg pesaría como ${b}.`);
      say([d("p"), d("T")], (a, b) => `La presión atmosférica es ${a} y la temperatura media ${b}.`);
      say([d("dP"), d("steel")], (a, b) => `La cúpula soporta ${a}; una de acero necesitaría al menos ${b} de espesor.`);
      say([d("ballast")], (a) => `Para que la presión interna no la levante hace falta anclarla con ${a} de regolito.`);
      say([d("power"), d("solar")], (a, b) => `La colonia necesita ${a}; con paneles solares, ${b}.`);
      say([d("dose")], (a) => `Radiación en superficie: ${a}.`);
      say([d("range"), d("flight")], (a, b) => `La misma pelota llega a ${a} y vuela ${b}.`);
      break;
    }
  }
  if (P.length <= 1) {
    // generic fallback: the strongest computed results
    for (const r of out.results.filter((x) => x.origin === "computed").slice(0, 6)) P.push(`${r.label}: ${r.display}.`);
  }
  const vl = VALIDATION_LABELS[out.validation];
  const caveats = [...out.capabilities.approximates.map((x) => `Aproximado: ${lc(x)}.`), ...out.capabilities.notModeled.map((x) => `No modelado: ${lc(x)}.`)];
  const dg = out.diagnostics;
  const numerics = [
    dg.integrator ? `Integrador ${dg.integrator}` : "",
    dg.steps ? `${fmtNum(dg.steps)} pasos` : "",
    dg.energyDriftRel !== undefined ? `error relativo de energía ${fmtNum(dg.energyDriftRel, 2)}` : "",
    dg.momentumDriftRel !== undefined ? `de momento ${fmtNum(dg.momentumDriftRel, 2)}` : "",
    `cálculo en ${fmtNum(dg.wallTimeMs / 1000, 2)} s`,
  ].filter(Boolean).join(" · ");
  return { paragraphs: P, modelNote: `${vl.label}: ${vl.description}`, caveats, numerics };
}

const lc = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

export function highlights(out: SimOutput, n = 4): { label: string; display: string }[] {
  const pref = ["tImpact", "vImpact", "energy", "regime", "craterD", "day", "T", "tau", "maxwind", "seaEq", "Tfinal", "E", "g", "range"];
  const by = new Map(out.results.map((r) => [r.key, r] as [string, ResultItem]));
  const picked: ResultItem[] = [];
  for (const k of pref) { const r = by.get(k); if (r) picked.push(r); if (picked.length >= n) break; }
  for (const r of out.results) { if (picked.length >= n) break; if (!picked.includes(r) && r.key !== "simTime") picked.push(r); }
  return picked.map((r) => ({ label: r.label, display: r.display }));
}

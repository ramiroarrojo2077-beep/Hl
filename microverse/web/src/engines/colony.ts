/**
 * PLANETARY ENVIRONMENT ENGINE — a city on another world.
 * Computes surface gravity, escape speed, solar flux, structural loads on a pressurised dome,
 * power needs, and integrates the trajectory of a thrown object WITH aerodynamic drag on the
 * chosen world and on Earth (RK4), for a like-for-like comparison.
 */
import { AU, G, L_SUN } from "../core/constants";
import { getCatalogBody, requireCatalogBody } from "../catalog/bodies";
import { fmtDistance, fmtDuration, fmtNum, fmtSpeed } from "../core/format";
import type { ColonyModel, ScenarioSpec } from "../protocol/schema";
import type { Engine, ResultItem, Series, SimEvent, SimOutput } from "./types";

const CD_SPHERE = 0.25; // drag coefficient of a football (supercritical)
const STEEL_ALLOWABLE = 250e6; // Pa
const SOLAR_EFFICIENCY = 0.22;

export interface Trajectory { t: number[]; x: number[]; y: number[]; range: number; apex: number; flight: number; }

export function ballistic(v0: number, angleDeg: number, g: number, rho: number, mass: number, diameter: number): Trajectory {
  const A = Math.PI * (diameter / 2) ** 2;
  const k = (0.5 * rho * CD_SPHERE * A) / mass;
  let x = 0, y = 0;
  let vx = v0 * Math.cos((angleDeg * Math.PI) / 180), vy = v0 * Math.sin((angleDeg * Math.PI) / 180);
  const out: Trajectory = { t: [0], x: [0], y: [0], range: 0, apex: 0, flight: 0 };
  const dt = Math.max(1e-3, (2 * v0) / g / 4000);
  let t = 0;
  const acc = (vx_: number, vy_: number) => {
    const v = Math.hypot(vx_, vy_);
    return [-k * v * vx_, -g - k * v * vy_];
  };
  for (let i = 0; i < 2_000_000; i++) {
    const [ax1, ay1] = acc(vx, vy);
    const [ax2, ay2] = acc(vx + 0.5 * dt * ax1, vy + 0.5 * dt * ay1);
    const [ax3, ay3] = acc(vx + 0.5 * dt * ax2, vy + 0.5 * dt * ay2);
    const [ax4, ay4] = acc(vx + dt * ax3, vy + dt * ay3);
    const nx = x + dt * (vx + (dt / 6) * (ax1 + ax2 + ax3));
    const ny = y + dt * (vy + (dt / 6) * (ay1 + ay2 + ay3));
    vx += (dt / 6) * (ax1 + 2 * ax2 + 2 * ax3 + ax4);
    vy += (dt / 6) * (ay1 + 2 * ay2 + 2 * ay3 + ay4);
    t += dt;
    if (ny < 0) {
      const u = y / (y - ny);
      out.t.push(t - dt + u * dt); out.x.push(x + u * (nx - x)); out.y.push(0);
      break;
    }
    x = nx; y = ny;
    if (i % 4 === 0) { out.t.push(t); out.x.push(x); out.y.push(y); }
    out.apex = Math.max(out.apex, y);
  }
  out.range = out.x[out.x.length - 1];
  out.flight = out.t[out.t.length - 1];
  return out;
}

const sample = (tr: Trajectory, t: number): [number, number] => {
  if (t >= tr.flight) return [tr.range, 0];
  let lo = 0, hi = tr.t.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (tr.t[mid] <= t) lo = mid; else hi = mid; }
  const u = (t - tr.t[lo]) / (tr.t[hi] - tr.t[lo] || 1);
  return [tr.x[lo] + u * (tr.x[hi] - tr.x[lo]), tr.y[lo] + u * (tr.y[hi] - tr.y[lo])];
};

export function runColony(spec: ScenarioSpec & { model: ColonyModel }): SimOutput {
  const m = spec.model;
  const t0 = performance.now();
  const b = requireCatalogBody(m.body);
  const earth = requireCatalogBody("earth");
  const g = (G * b.mass) / (b.radius * b.radius);
  const gE = (G * earth.mass) / (earth.radius * earth.radius);
  const vEsc = Math.sqrt((2 * G * b.mass) / b.radius);
  // distance from the Sun (moons: the primary's orbit)
  let sunDist = AU;
  let cur = b;
  for (let k = 0; k < 3 && cur.orbit; k++) {
    if (cur.orbit.primary === "sun") { sunDist = cur.orbit.a; break; }
    const p = getCatalogBody(cur.orbit.primary);
    if (!p) break;
    cur = p;
  }
  const flux = L_SUN / (4 * Math.PI * sunDist * sunDist);
  const pExt = b.atmosphere?.surfacePressure ?? 0;
  const rhoAtm = b.atmosphere?.surfaceDensity ?? 0;
  const Tsurf = b.atmosphere?.meanTemperature ?? Math.pow((flux * (1 - (b.albedo ?? 0.1))) / (4 * 5.670374419e-8), 0.25);
  const dP = m.internalPressure - pExt;
  const domeArea = Math.PI * m.domeRadius ** 2;
  const lift = dP * domeArea; // net upward force on the dome footprint
  const ballast = lift / g; // kg of regolith to hold it down
  const thickness = Math.abs(dP) * m.domeRadius / (2 * STEEL_ALLOWABLE);
  const power = m.population * m.powerPerPerson;
  const solarDay = b.solarDay ?? Math.abs(b.rotationPeriod);
  const arrayArea = power / (flux * SOLAR_EFFICIENCY * 0.25); // 25 % average capacity factor (night + angle)
  const jumpEarth = 0.5;
  const jump = (jumpEarth * gE) / g;
  const here = ballistic(m.projectileSpeed, m.projectileAngle, g, rhoAtm, m.projectileMass, m.projectileDiameter);
  const onEarth = ballistic(m.projectileSpeed, m.projectileAngle, gE, earth.atmosphere!.surfaceDensity, m.projectileMass, m.projectileDiameter);
  const T = Math.max(here.flight, onEarth.flight) * 1.08;
  const F = 400;
  const frameTimes = new Float64Array(F);
  const xs = new Float64Array(F), ys = new Float64Array(F), xe = new Float64Array(F), ye = new Float64Array(F);
  for (let i = 0; i < F; i++) {
    const t = (T * i) / (F - 1);
    frameTimes[i] = t;
    [xs[i], ys[i]] = sample(here, t);
    [xe[i], ye[i]] = sample(onEarth, t);
  }
  const series: Series[] = [
    { key: "height", label: `Altura del proyectil en ${b.label}`, unit: "m", values: ys, baseline: ye },
    { key: "range", label: `Distancia horizontal en ${b.label}`, unit: "m", values: xs, baseline: xe },
  ];
  const results: ResultItem[] = [];
  const c = (r: Omit<ResultItem, "origin">) => results.push({ origin: "computed", ...r });
  const ref = (r: Omit<ResultItem, "origin">) => results.push({ origin: "reference", ...r });
  c({ key: "g", label: "Gravedad superficial", value: g, unit: "m/s²", display: `${fmtNum(g, 3)} m/s² (${fmtNum(g / gE, 3)} g)` });
  c({ key: "weight", label: "Una persona de 70 kg pesaría como", value: (70 * g) / gE, unit: "kg", display: `${fmtNum((70 * g) / gE, 3)} kg en la Tierra` });
  c({ key: "jump", label: "Un salto de 50 cm en la Tierra alcanzaría", value: jump, unit: "m", display: fmtDistance(jump) });
  c({ key: "vesc", label: "Velocidad de escape", value: vEsc, unit: "m/s", display: fmtSpeed(vEsc) });
  ref({ key: "p", label: "Presión atmosférica", value: pExt, unit: "Pa", display: pExt ? `${fmtNum(pExt)} Pa (${fmtNum(pExt / 101325, 3)} atm)` : "vacío" });
  ref({ key: "T", label: "Temperatura media de superficie", value: Tsurf, unit: "K", display: `${fmtNum(Tsurf - 273.15, 3)} °C` });
  c({ key: "flux", label: "Irradiancia solar", value: flux, unit: "W/m²", display: `${fmtNum(flux, 3)} W/m² (${fmtNum((100 * flux) / 1361, 3)} % de la terrestre)` });
  ref({ key: "day", label: "Duración del día solar", value: solarDay, unit: "s", display: fmtDuration(solarDay) });
  if (b.surfaceDose) ref({ key: "dose", label: "Dosis de radiación en superficie", value: b.surfaceDose.value, unit: "Sv/año", display: `${fmtNum(b.surfaceDose.value * 1000, 3)} mSv/año (Tierra: 2,4) — ${b.surfaceDose.source}` });
  c({ key: "dP", label: "Diferencia de presión en la cúpula", value: dP, unit: "Pa", display: dP >= 0 ? `${fmtNum(dP)} Pa hacia afuera` : `${fmtNum(-dP)} Pa hacia ADENTRO (la cúpula sería aplastada)` });
  c({ key: "lift", label: `Fuerza neta sobre una cúpula de ${fmtNum(m.domeRadius)} m de radio`, value: lift, unit: "N", display: `${fmtNum(Math.abs(lift))} N` });
  if (dP > 0) c({ key: "ballast", label: "Lastre de regolito para anclarla", value: ballast, unit: "kg", display: `${fmtNum(ballast)} kg` });
  c({ key: "steel", label: "Espesor mínimo de una cúpula de acero (tensión de membrana)", value: thickness, unit: "m", display: `${fmtNum(thickness * 1000, 3)} mm` });
  c({ key: "power", label: `Potencia para ${fmtNum(m.population)} habitantes`, value: power, unit: "W", display: `${fmtNum(power / 1e6, 3)} MW` });
  c({ key: "solar", label: "Área de paneles solares necesaria", value: arrayArea, unit: "m²", display: `${fmtNum(arrayArea / 1e4, 3)} hectáreas` });
  c({ key: "range", label: `Pelota lanzada a ${fmtSpeed(m.projectileSpeed)}, ${m.projectileAngle}°: alcance`, value: here.range, unit: "m", display: `${fmtDistance(here.range)} (Tierra: ${fmtDistance(onEarth.range)})` });
  c({ key: "apex", label: "Altura máxima", value: here.apex, unit: "m", display: `${fmtDistance(here.apex)} (Tierra: ${fmtDistance(onEarth.apex)})` });
  c({ key: "flight", label: "Tiempo de vuelo", value: here.flight, unit: "s", display: `${fmtDuration(here.flight)} (Tierra: ${fmtDuration(onEarth.flight)})` });
  const events: SimEvent[] = [
    { t: 0, kind: "start", importance: 2, title: "Lanzamiento", detail: `Misma pelota, misma velocidad: en ${b.label} y en la Tierra.`, narration: `En ${b.label} la gravedad es ${fmtNum(g / gE, 2)} veces la terrestre. Lanzamos la misma pelota en los dos mundos.` },
    { t: onEarth.flight, kind: "milestone", importance: 2, title: "Aterriza en la Tierra", detail: `Alcance ${fmtDistance(onEarth.range)}.` },
    { t: here.flight, kind: "milestone", importance: 3, title: `Aterriza en ${b.label}`, detail: `Alcance ${fmtDistance(here.range)}, ${fmtNum(here.range / onEarth.range, 3)} veces el terrestre.`, narration: `En ${b.label} la pelota llega a ${fmtDistance(here.range)}: ${fmtNum(here.range / onEarth.range, 2)} veces más lejos que en la Tierra.` },
  ];
  return {
    scenarioId: spec.id, engine: "colony", validation: spec.validation, frameTimes, frameCenter: m.body, bodies: [], events, series, results,
    diagnostics: { steps: here.t.length + onEarth.t.length, rejectedSteps: 0, wallTimeMs: performance.now() - t0, conservationChecked: false, warnings: [] },
    capabilities: colonyEngine.capabilities, assumptions: spec.assumptions,
    extra: { body: b.id, appearance: b.appearance, xs, ys, xe, ye, range: here.range, rangeEarth: onEarth.range, apex: Math.max(here.apex, onEarth.apex), domeRadius: m.domeRadius, population: m.population, hasAtmosphere: rhoAtm > 0.05, crushed: dP < 0 },
    nominalPlaybackSeconds: Math.min(30, Math.max(8, T)),
  };
}

export const colonyEngine: Engine = {
  id: "colony",
  name: "Motor de entorno planetario",
  description: "Gravedad, atmósfera, radiación, cargas estructurales, energía y balística con arrastre.",
  capabilities: {
    computes: ["Gravedad y velocidad de escape", "Irradiancia solar", "Cargas de presión sobre una cúpula", "Trayectorias balísticas con arrastre (RK4)"],
    approximates: ["Potencia media de paneles (factor de capacidad 25 %)", "Espesor por tensión de membrana (cúpula esférica ideal)"],
    notModeled: ["Biología y salud humana a largo plazo", "Logística y costos", "Clima local y tormentas de polvo"],
  },
  run: (spec) => runColony(spec as ScenarioSpec & { model: ColonyModel }),
};

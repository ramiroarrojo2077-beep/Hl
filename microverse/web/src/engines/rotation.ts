/**
 * ROTATION ENGINE — what happens if the Earth's rotation stops.
 * Computes rotational energy and angular momentum, the momentum the fluid envelopes keep, the
 * wind field relative to the ground (integrated ODE with a friction time-scale), the heating from
 * dissipating that kinetic energy, and the static redistribution of the oceans once the
 * centrifugal potential disappears.
 */
import { DAY, HOUR, WATER_CP, OCEAN_MASS, YEAR } from "../core/constants";
import { requireCatalogBody } from "../catalog/bodies";
import { fmtDistance, fmtDuration, fmtEnergy, fmtNum, fmtSpeed } from "../core/format";
import type { RotationModel, ScenarioSpec } from "../protocol/schema";
import type { Engine, ResultItem, Series, SimEvent, SimOutput } from "./types";

const MOMENT_FACTOR_EARTH = 0.3307; // I / (M R^2), IERS
const ATM_MASS = 5.148e18; // kg (Trenberth & Smith 2005)
const AIR_CP = 1005;
const SPEED_OF_SOUND = 340;
export const LATITUDES = [0, 15, 30, 45, 60, 75];

export function runRotation(spec: ScenarioSpec & { model: RotationModel }): SimOutput {
  const m = spec.model;
  const t0 = performance.now();
  const body = requireCatalogBody(m.body);
  const R = body.radius, M = body.mass;
  const omega0 = (2 * Math.PI) / body.rotationPeriod;
  const I = MOMENT_FACTOR_EARTH * M * R * R;
  const Erot = 0.5 * I * omega0 * omega0;
  const L = I * omega0;
  const vEq = omega0 * R;
  const g = 9.81;
  // fluid envelopes as thin shells: I_shell = 2/3 m R^2
  const Eatm = 0.5 * (2 / 3) * ATM_MASS * R * R * omega0 * omega0;
  const Eocean = 0.5 * (2 / 3) * OCEAN_MASS * R * R * omega0 * omega0;
  const dTatm = Eatm / (ATM_MASS * AIR_CP);
  const dTocean = Eocean / (OCEAN_MASS * WATER_CP);
  // static ocean response: removing the centrifugal potential Φc = -½ ω² R² cos²φ
  const amp = (0.5 * omega0 * omega0 * R * R) / g;
  const seaLevelChange = (latDeg: number) => -amp * (Math.cos((latDeg * Math.PI) / 180) ** 2 - 2 / 3);

  // ODE: ground angular speed decays per the scenario; atmosphere relaxes toward it with time-scale tau
  const F = 700;
  const T = m.duration;
  const frameTimes = new Float64Array(F);
  const ground = new Float64Array(F);
  const atm = new Float64Array(F);
  const windSeries = LATITUDES.map(() => new Float64Array(F));
  const dayLen = new Float64Array(F);
  const tau = m.atmosphereDragTimescale;
  const stop = m.mode === "instant" ? 0 : Math.max(m.stopDuration, 1);
  const omegaGround = (t: number) => (m.mode === "instant" ? (t <= 0 ? omega0 : 0) : Math.max(0, omega0 * (1 - t / stop)));
  let w = omega0; // atmospheric angular speed (solid-body approximation per latitude band)
  const dtInt = Math.min(60, (stop || T) / 2000);
  let t = 0;
  let maxWind = 0, tMaxWind = 0;
  for (let i = 0; i < F; i++) {
    const tf = (T * i) / (F - 1);
    while (t < tf) {
      const h = Math.min(dtInt, tf - t);
      // RK4 on dw/dt = -(w - wg)/tau
      const f = (tt: number, ww: number) => -(ww - omegaGround(tt)) / tau;
      const k1 = f(t, w), k2 = f(t + h / 2, w + (h / 2) * k1), k3 = f(t + h / 2, w + (h / 2) * k2), k4 = f(t + h, w + h * k3);
      w += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      t += h;
    }
    frameTimes[i] = tf;
    const wg = omegaGround(tf + 1e-9);
    ground[i] = wg * R;
    atm[i] = w * R;
    LATITUDES.forEach((lat, k) => (windSeries[k][i] = (w - wg) * R * Math.cos((lat * Math.PI) / 180)));
    const rel = (w - wg) * R;
    if (rel > maxWind) { maxWind = rel; tMaxWind = tf; }
    // solar day for a slowly rotating Earth: 1/(1/Psid - 1/Year)
    const Psid = wg > 0 ? (2 * Math.PI) / wg : Infinity;
    dayLen[i] = Number.isFinite(Psid) ? 1 / Math.abs(1 / Psid - 1 / YEAR) : YEAR;
  }
  const series: Series[] = [
    { key: "wind0", label: "Viento en el ecuador (respecto del suelo)", unit: "m/s", values: windSeries[0] },
    { key: "wind45", label: "Viento a 45° de latitud", unit: "m/s", values: windSeries[3] },
    { key: "wind60", label: "Viento a 60° de latitud", unit: "m/s", values: windSeries[4] },
    { key: "ground", label: "Velocidad del suelo en el ecuador", unit: "m/s", values: ground },
    { key: "day", label: "Duración del día solar", unit: "s", values: dayLen },
  ];
  const results: ResultItem[] = [];
  const c = (r: Omit<ResultItem, "origin">) => results.push({ origin: "computed", ...r });
  const d = (r: Omit<ResultItem, "origin">) => results.push({ origin: "derived", ...r });
  c({ key: "erot", label: "Energía de rotación de la Tierra", value: Erot, unit: "J", display: fmtEnergy(Erot) });
  c({ key: "L", label: "Momento angular de rotación", value: L, unit: "kg·m²/s", display: `${fmtNum(L)} kg·m²/s` });
  c({ key: "veq", label: "Velocidad de rotación en el ecuador", value: vEq, unit: "m/s", display: `${fmtSpeed(vEq)} (Mach ${fmtNum(vEq / SPEED_OF_SOUND, 3)})` });
  c({ key: "maxwind", label: "Viento máximo en el ecuador", value: maxWind, unit: "m/s", display: `${fmtSpeed(maxWind)} a los ${fmtDuration(tMaxWind)}` });
  d({ key: "cat5", label: "Comparado con un huracán categoría 5 (70 m/s)", value: maxWind / 70, unit: "", display: `${fmtNum(maxWind / 70, 3)} veces más rápido` });
  c({ key: "eatm", label: "Energía cinética de la atmósfera respecto del suelo detenido", value: Eatm, unit: "J", display: fmtEnergy(Eatm) });
  d({ key: "dtatm", label: "Calentamiento medio del aire si se disipa toda", value: dTatm, unit: "K", display: `${fmtNum(dTatm, 3)} K` });
  c({ key: "eocean", label: "Energía cinética de los océanos respecto del fondo", value: Eocean, unit: "J", display: fmtEnergy(Eocean) });
  d({ key: "dtocean", label: "Calentamiento medio del océano si se disipa toda", value: dTocean, unit: "K", display: `${fmtNum(dTocean, 3)} K` });
  d({ key: "seaEq", label: "Cambio del nivel del mar en el ecuador (equilibrio estático)", value: seaLevelChange(0), unit: "m", display: fmtDistance(seaLevelChange(0)) });
  d({ key: "seaPole", label: "Cambio del nivel del mar en los polos", value: seaLevelChange(90), unit: "m", display: `+${fmtDistance(seaLevelChange(90))}` });
  d({ key: "newday", label: "Nuevo día solar (una cara al Sol medio año)", value: YEAR, unit: "s", display: fmtDuration(YEAR) });
  const events: SimEvent[] = [
    {
      t: 0, kind: m.mode === "instant" ? "phase" : "start", importance: 3,
      title: m.mode === "instant" ? "La corteza se detiene" : "Comienza el frenado",
      detail: m.mode === "instant" ? `El suelo frena de ${fmtSpeed(vEq)} a 0 en el ecuador; el aire y el agua siguen moviéndose hacia el este.` : `La rotación se frena durante ${fmtDuration(stop)}.`,
      narration: m.mode === "instant" ? `La Tierra deja de girar. Pero el aire sigue viajando hacia el este a ${fmtSpeed(vEq)} en el ecuador: más rápido que el sonido.` : `Empieza el frenado de la rotación.`,
    },
    { t: tMaxWind, kind: "milestone", importance: 2, title: "Viento máximo", detail: `${fmtSpeed(maxWind)} en el ecuador.` },
    { t: Math.min(T, tau), kind: "milestone", importance: 2, title: "El viento cae a 1/e", detail: `La fricción con la superficie disipa la energía; el aire se calienta en promedio hasta ${fmtNum(dTatm, 3)} K.`, narration: `La fricción frena los vientos y convierte su energía en calor.` },
    { t: T, kind: "end", importance: 1, title: "Fin", detail: `Sin rotación, los océanos migran hacia los polos: ${fmtDistance(seaLevelChange(0))} en el ecuador, +${fmtDistance(seaLevelChange(90))} en los polos.` },
  ];
  return {
    scenarioId: spec.id, engine: "rotation", validation: spec.validation, frameTimes, frameCenter: m.body, bodies: [], events, series, results,
    diagnostics: { steps: Math.ceil(T / dtInt), rejectedSteps: 0, wallTimeMs: performance.now() - t0, conservationChecked: false, warnings: [] },
    capabilities: rotationEngine.capabilities, assumptions: spec.assumptions,
    extra: { latitudes: LATITUDES, seaAmp: amp, vEq, groundOmega0: omega0, hour: HOUR, day: DAY, mode: m.mode, stop },
    nominalPlaybackSeconds: 40,
  };
}

export const rotationEngine: Engine = {
  id: "rotation",
  name: "Motor de rotación planetaria",
  description: "Momento angular, vientos residuales y redistribución oceánica tras detener la rotación.",
  capabilities: {
    computes: ["Energía y momento angular de rotación", "Velocidad del aire respecto del suelo (EDO con fricción)", "Nivel del mar de equilibrio sin potencial centrífugo"],
    approximates: ["Frenado del viento con una única escala de tiempo", "Calentamiento suponiendo disipación total y uniforme", "Atmósfera y océano como cáscaras delgadas", "Nivel del mar: corteza rígida, sin autoatracción del océano, promedio sobre toda la esfera"],
    notModeled: ["Turbulencia, ondas de choque y dinámica atmosférica 3D", "Terremotos por el cambio de forma de la corteza", "Cambio del campo magnético"],
  },
  run: (spec) => runRotation(spec as ScenarioSpec & { model: RotationModel }),
};

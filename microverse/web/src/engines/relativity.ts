/**
 * SPECIAL RELATIVITY ENGINE — exact Lorentz kinematics (flat spacetime).
 * cruise: constant velocity. accelerate-flip: constant proper acceleration to midpoint, then
 * symmetric deceleration (hyperbolic motion, the "relativistic rocket" equations).
 */
import { C, LIGHT_YEAR, YEAR, DAY } from "../core/constants";
import { fmtDistance, fmtDuration, fmtEnergy, fmtNum, fmtSpeed } from "../core/format";
import type { RelativityModel, ScenarioSpec } from "../protocol/schema";
import type { Engine, ResultItem, Series, SimEvent, SimOutput } from "./types";

export const lorentz = (beta: number) => 1 / Math.sqrt(1 - beta * beta);
/** Relativistic Doppler factor for light from directly ahead (f_obs / f_emit). */
export const dopplerAhead = (beta: number) => Math.sqrt((1 + beta) / (1 - beta));
/** Aberration: apparent angle (from the direction of motion) of a source at rest-frame angle theta. */
export const aberration = (theta: number, beta: number) => Math.acos((Math.cos(theta) + beta) / (1 + beta * Math.cos(theta)));

/** Hyperbolic motion from rest with proper acceleration a: state after proper time tau. */
export function hyperbolic(a: number, tau: number) {
  const phi = (a * tau) / C; // rapidity
  return { t: (C / a) * Math.sinh(phi), x: ((C * C) / a) * (Math.cosh(phi) - 1), beta: Math.tanh(phi), gamma: Math.cosh(phi), rapidity: phi };
}
/** Proper time needed to cover distance d from rest with proper acceleration a. */
export const properTimeForDistance = (a: number, d: number) => (C / a) * Math.acosh((a * d) / (C * C) + 1);

const WORLD_ENERGY_PER_YEAR = 6.2e20; // J, global primary energy ~620 EJ (IEA 2023)

export function runRelativity(spec: ScenarioSpec & { model: RelativityModel }): SimOutput {
  const m = spec.model;
  const t0 = performance.now();
  const D = m.distance;
  const F = 800;
  const frameTimes = new Float64Array(F);
  const x = new Float64Array(F), tau = new Float64Array(F), betaS = new Float64Array(F), gammaS = new Float64Array(F);
  let T: number, Tau: number, betaMax: number;
  if (m.profile === "cruise") {
    T = D / (m.beta * C);
    Tau = T / lorentz(m.beta);
    betaMax = m.beta;
    for (let i = 0; i < F; i++) {
      const t = (T * i) / (F - 1);
      frameTimes[i] = t;
      x[i] = m.beta * C * t;
      tau[i] = t / lorentz(m.beta);
      betaS[i] = m.beta;
      gammaS[i] = lorentz(m.beta);
    }
  } else {
    const a = m.properAcceleration;
    const tauHalf = properTimeForDistance(a, D / 2);
    const half = hyperbolic(a, tauHalf);
    T = 2 * half.t;
    Tau = 2 * tauHalf;
    betaMax = half.beta;
    for (let i = 0; i < F; i++) {
      // sample uniformly in coordinate time
      const t = (T * i) / (F - 1);
      frameTimes[i] = t;
      const tt = t <= half.t ? t : T - t;
      // invert t(tau) = c/a sinh(a tau / c)
      const tauP = (C / a) * Math.asinh((a * tt) / C);
      const h = hyperbolic(a, tauP);
      x[i] = t <= half.t ? h.x : D - h.x;
      tau[i] = t <= half.t ? tauP : Tau - tauP;
      betaS[i] = h.beta;
      gammaS[i] = h.gamma;
    }
  }
  const gmax = lorentz(betaMax);
  const ke = (gmax - 1) * m.objectMass * C * C;
  const contractedLen = m.objectLength / gmax;
  const contractedDist = D / gmax;
  const series: Series[] = [
    { key: "beta", label: "Velocidad (fracción de c)", unit: "", values: betaS },
    { key: "gamma", label: "Factor de Lorentz γ", unit: "", values: gammaS },
    { key: "properTime", label: "Tiempo propio de la nave", unit: "s", values: tau },
    { key: "position", label: "Distancia recorrida (marco de la Tierra)", unit: "m", values: x },
  ];
  const results: ResultItem[] = [];
  const push = (r: Omit<ResultItem, "origin">) => results.push({ origin: "computed", ...r });
  push({ key: "beta", label: m.profile === "cruise" ? "Velocidad" : "Velocidad máxima (mitad del viaje)", value: betaMax, unit: "c", display: `${fmtNum(betaMax * 100, 8)} % de c (${fmtSpeed(betaMax * C)})` });
  push({ key: "gamma", label: "Factor de Lorentz γ", value: gmax, unit: "", display: fmtNum(gmax, 6) });
  push({ key: "T", label: "Duración del viaje vista desde la Tierra", value: T, unit: "s", display: fmtDuration(T) });
  push({ key: "tau", label: "Duración del viaje para la tripulación", value: Tau, unit: "s", display: fmtDuration(Tau) });
  push({ key: "dt", label: "Diferencia de edad al llegar (Tierra − nave)", value: T - Tau, unit: "s", display: fmtDuration(T - Tau) });
  push({ key: "dist", label: `Distancia al destino (${m.destination})`, value: D, unit: "m", display: fmtDistance(D) });
  push({ key: "distC", label: "Distancia contraída medida por la nave (a velocidad máxima)", value: contractedDist, unit: "m", display: fmtDistance(contractedDist) });
  push({ key: "len", label: `Longitud de la nave vista desde la Tierra (en reposo: ${fmtNum(m.objectLength)} m)`, value: contractedLen, unit: "m", display: `${fmtNum(contractedLen, 4)} m` });
  push({ key: "ke", label: "Energía cinética a velocidad máxima", value: ke, unit: "J", display: fmtEnergy(ke) });
  results.push({ origin: "derived", key: "keWorld", label: "Equivale al consumo energético mundial de", value: ke / WORLD_ENERGY_PER_YEAR, unit: "años", display: `${fmtNum(ke / WORLD_ENERGY_PER_YEAR)} años` });
  results.push({ origin: "derived", key: "doppler", label: "Desplazamiento Doppler de la luz de frente", value: dopplerAhead(betaMax), unit: "", display: `frecuencia × ${fmtNum(dopplerAhead(betaMax), 4)} (la luz visible de 550 nm se ve a ${fmtNum(550 / dopplerAhead(betaMax), 4)} nm)` });
  results.push({ origin: "derived", key: "aberr", label: "Estrellas a 90° se ven desplazadas hacia adelante, a", value: (aberration(Math.PI / 2, betaMax) * 180) / Math.PI, unit: "°", display: `${fmtNum((aberration(Math.PI / 2, betaMax) * 180) / Math.PI, 4)}° de la dirección de avance` });
  if (m.profile === "accelerate-flip") {
    const massRatio = Math.exp((2 * m.properAcceleration * (Tau / 2)) / C);
    results.push({ origin: "derived", key: "mr", label: "Relación de masas mínima (cohete de fotones ideal)", value: massRatio, unit: "", display: `${fmtNum(massRatio)} : 1` });
  }
  const events: SimEvent[] = [
    { t: 0, kind: "start", importance: 2, title: "Partida", detail: `La nave parte hacia ${m.destination}, a ${fmtDistance(D)}.`, narration: `La nave parte hacia ${m.destination}. Desde la Tierra, la luz tardaría ${fmtDuration(D / C)} en recorrer ese camino.` },
  ];
  if (m.profile === "accelerate-flip") {
    events.push({ t: T / 2, kind: "milestone", importance: 3, title: "Mitad del viaje: giro y frenado", detail: `Velocidad máxima ${fmtNum(betaMax * 100, 6)} % de c (γ = ${fmtNum(gmax, 4)}). A bordo pasaron ${fmtDuration(Tau / 2)}; en la Tierra, ${fmtDuration(T / 2)}.`, narration: `Mitad del camino. La nave gira y empieza a frenar. A bordo pasaron ${fmtDuration(Tau / 2)}; en la Tierra, ${fmtDuration(T / 2)}.` });
  } else {
    events.push({ t: T / 2, kind: "milestone", importance: 2, title: "Mitad del viaje", detail: `Los relojes de a bordo marcan ${fmtDuration(Tau / 2)}, los de la Tierra ${fmtDuration(T / 2)}.`, narration: `Mitad del viaje. El reloj de la nave atrasa: marca ${fmtDuration(Tau / 2)} contra ${fmtDuration(T / 2)} en la Tierra.` });
  }
  events.push({ t: T, kind: "end", importance: 3, title: `Llegada a ${m.destination}`, detail: `La tripulación envejeció ${fmtDuration(Tau)}; en la Tierra pasaron ${fmtDuration(T)}.`, narration: `Llegada. La tripulación envejeció ${fmtDuration(Tau)}, mientras en la Tierra pasaron ${fmtDuration(T)}.` });
  return {
    scenarioId: spec.id, engine: "relativity", validation: spec.validation, frameTimes, frameCenter: "ship",
    bodies: [], events, series, results,
    diagnostics: { steps: F, rejectedSteps: 0, wallTimeMs: performance.now() - t0, conservationChecked: false, warnings: [] },
    capabilities: relativityEngine.capabilities, assumptions: spec.assumptions,
    extra: { distance: D, destination: m.destination, objectLength: m.objectLength, betaMax, T, Tau, profile: m.profile, ly: D / LIGHT_YEAR, years: T / YEAR, day: DAY },
    nominalPlaybackSeconds: 45,
  };
}

export const relativityEngine: Engine = {
  id: "relativity",
  name: "Motor de relatividad especial",
  description: "Transformaciones de Lorentz y movimiento hiperbólico exactos.",
  capabilities: {
    computes: ["Dilatación del tiempo", "Contracción de longitudes", "Energía cinética relativista", "Efecto Doppler relativista y aberración", "Movimiento con aceleración propia constante"],
    approximates: [],
    notModeled: ["Gravedad (relatividad general)", "Impactos con el medio interestelar a alta velocidad", "Cómo obtener la energía necesaria"],
  },
  run: (spec) => runRelativity(spec as ScenarioSpec & { model: RelativityModel }),
};

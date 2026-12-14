/**
 * THERMODYNAMICS / CLIMATE ENGINE — freezing the oceans.
 * 1) Exact energy bookkeeping of cooling + freezing the ocean mass (sensible + latent heat).
 * 2) Volume change of seawater → ice.
 * 3) Zero-dimensional energy-balance climate model (Budyko 1969 / North et al. 1981 linear OLR)
 *    with an ice-albedo feedback, integrated in time: shows whether the planet recovers or stays
 *    a "snowball" (hysteresis).
 */
import { DAY, OCEAN_MASS, WATER_CP, WATER_LATENT_FUSION, YEAR, SIGMA_SB } from "../core/constants";
import { fmtDistance, fmtEnergy, fmtNum } from "../core/format";
import type { ScenarioSpec, ThermoModel } from "../protocol/schema";
import type { Engine, ResultItem, Series, SimEvent, SimOutput } from "./types";

const S0 = 1361; // W/m^2 total solar irradiance
const A_OLR = 203.3; // W/m^2 (North et al. 1981)
const B_OLR = 2.09; // W/m^2/°C
const OCEAN_FRACTION = 0.71;
const MEAN_DEPTH = 3682; // m (NOAA)
const RHO_SEAWATER = 1025;
const RHO_ICE = 917;
const EARTH_AREA = 5.1e14; // m^2
const FREEZING_POINT = 271.35; // K (seawater, 35 PSU)
const C_WARM = 2.1e8; // J m^-2 K^-1 (50 m mixed layer)
const C_FROZEN = 2.0e7; // J m^-2 K^-1 (ice/land surface layer)

const ATM_REFLECT = 0.22; // clouds + Rayleigh, single-layer atmosphere
const LAND_ALBEDO = 0.3;
const SNOW_LAND_ALBEDO = 0.6;
/** Two-layer planetary albedo: α_p = α_a + (1−α_a)² α_s / (1 − α_a α_s). Gives 0.30 for today's surface. */
export function twoLayerAlbedo(surface: number) {
  return ATM_REFLECT + ((1 - ATM_REFLECT) ** 2 * surface) / (1 - ATM_REFLECT * surface);
}
export function planetaryAlbedo(Tc: number, iceAlbedoSurface: number, oceanAlbedo: number) {
  // ice/snow cover grows smoothly below about -5 °C global mean
  const warmSurface = OCEAN_FRACTION * oceanAlbedo + (1 - OCEAN_FRACTION) * LAND_ALBEDO;
  const frozenSurface = OCEAN_FRACTION * iceAlbedoSurface + (1 - OCEAN_FRACTION) * SNOW_LAND_ALBEDO;
  const s = 0.5 * (1 + Math.tanh((Tc + 5) / 4));
  return twoLayerAlbedo(frozenSurface + (warmSurface - frozenSurface) * s);
}

export function equilibriumTemperatureC(albedo: number, forcing = 0) {
  return (S0 / 4 * (1 - albedo) + forcing - A_OLR) / B_OLR;
}

export function runThermo(spec: ScenarioSpec & { model: ThermoModel }): SimOutput {
  const m = spec.model;
  const t0 = performance.now();
  const mass = OCEAN_MASS * m.freezeFraction;
  const eSensible = mass * WATER_CP * Math.max(0, m.initialOceanTemperature - FREEZING_POINT);
  const eLatent = mass * WATER_LATENT_FUSION;
  const E = eSensible + eLatent;
  const absorbed = (S0 / 4) * (1 - 0.3) * EARTH_AREA; // W
  const yearsOfSun = E / (absorbed * YEAR);
  const volumeFactor = RHO_SEAWATER / RHO_ICE;
  const thicknessRise = MEAN_DEPTH * (volumeFactor - 1) * m.freezeFraction;
  const tempTodayK = 288;
  // initial state right after freezing: ice-covered fraction ~ freezeFraction; temperature drops
  const T0c = 15 - 22 * m.freezeFraction; // °C, surface right after the hypothetical freeze (ocean at -1.8 °C, land cooled)
  const F = 600;
  const years = m.years;
  const frameTimes = new Float64Array(F);
  const temp = new Float64Array(F), alb = new Float64Array(F), ice = new Float64Array(F), asr = new Float64Array(F), olr = new Float64Array(F);
  let T = T0c;
  const dt = DAY;
  let t = 0;
  const iceFrac = (Tc: number) => 1 - 0.5 * (1 + Math.tanh((Tc + 5) / 4));
  for (let i = 0; i < F; i++) {
    const tf = (years * YEAR * i) / (F - 1);
    while (t < tf) {
      const h = Math.min(dt, tf - t);
      const a = planetaryAlbedo(T, m.iceAlbedo, m.oceanAlbedo);
      const C = C_FROZEN + (C_WARM - C_FROZEN) * (1 - iceFrac(T));
      const dT = ((S0 / 4) * (1 - a) + m.co2Forcing - (A_OLR + B_OLR * T)) / C;
      T += h * dT;
      t += h;
    }
    frameTimes[i] = tf;
    temp[i] = T + 273.15;
    alb[i] = planetaryAlbedo(T, m.iceAlbedo, m.oceanAlbedo);
    ice[i] = Math.max(iceFrac(T), i === 0 ? m.freezeFraction : 0);
    asr[i] = (S0 / 4) * (1 - alb[i]);
    olr[i] = A_OLR + B_OLR * T;
  }
  // steady states of the EBM
  const frozenAlb = planetaryAlbedo(-60, m.iceAlbedo, m.oceanAlbedo);
  const Tsnow = equilibriumTemperatureC(frozenAlb, m.co2Forcing);
  const escapeForcing = A_OLR + B_OLR * -5 - (S0 / 4) * (1 - frozenAlb) - m.co2Forcing;
  const final = temp[F - 1];
  const stuck = final < 268;
  const series: Series[] = [
    { key: "T", label: "Temperatura media global", unit: "K", values: temp },
    { key: "albedo", label: "Albedo planetario", unit: "", values: alb },
    { key: "ice", label: "Fracción de superficie con hielo", unit: "", values: ice },
    { key: "asr", label: "Radiación solar absorbida", unit: "W/m²", values: asr },
    { key: "olr", label: "Radiación infrarroja emitida", unit: "W/m²", values: olr },
  ];
  const results: ResultItem[] = [];
  const c = (r: Omit<ResultItem, "origin">) => results.push({ origin: "computed", ...r });
  c({ key: "E", label: "Energía a extraer para congelar el océano", value: E, unit: "J", display: fmtEnergy(E) });
  c({ key: "Elat", label: "… de la cual es calor latente de fusión", value: eLatent, unit: "J", display: `${fmtNum((100 * eLatent) / E, 3)} %` });
  c({ key: "years", label: "Equivale a la energía solar que absorbe la Tierra en", value: yearsOfSun, unit: "años", display: `${fmtNum(yearsOfSun, 3)} años` });
  c({ key: "vol", label: "Expansión de volumen al congelarse", value: volumeFactor - 1, unit: "", display: `+${fmtNum((volumeFactor - 1) * 100, 3)} %` });
  c({ key: "rise", label: "La superficie del hielo quedaría por encima del nivel del mar actual", value: thicknessRise, unit: "m", display: `${fmtDistance(thicknessRise)} (en promedio)` });
  c({ key: "Tsnow", label: "Temperatura de equilibrio de la Tierra congelada", value: Tsnow + 273.15, unit: "K", display: `${fmtNum(Tsnow, 3)} °C` });
  c({ key: "Tfinal", label: `Temperatura media tras ${fmtNum(years)} años`, value: final, unit: "K", display: `${fmtNum(final - 273.15, 3)} °C (hoy: ${tempTodayK - 273} °C)` });
  results.push({ origin: "derived", key: "escape", label: "Forzamiento necesario para salir del estado congelado", value: escapeForcing, unit: "W/m²", display: `${fmtNum(escapeForcing, 3)} W/m² (hoy, duplicar el CO₂ aporta ≈ 3,7 W/m²)`, uncertainty: "modelo 0D con emisión lineal: los modelos de circulación general dan umbrales menores; solo orden de magnitud" });
  results.push({ origin: "derived", key: "Teff", label: "Temperatura de emisión de un cuerpo negro con ese albedo", value: Math.pow(((S0 / 4) * (1 - frozenAlb)) / SIGMA_SB, 0.25), unit: "K", display: `${fmtNum(Math.pow(((S0 / 4) * (1 - frozenAlb)) / SIGMA_SB, 0.25), 3)} K` });
  const events: SimEvent[] = [
    { t: 0, kind: "phase", importance: 3, title: "Océanos congelados", detail: `Se extrajeron ${fmtEnergy(E)}. El albedo sube de 0,30 a ${fmtNum(alb[0], 2)}: la Tierra refleja mucha más luz solar.`, narration: `Los océanos se congelan. La Tierra blanca refleja la luz del Sol y empieza a enfriarse todavía más.` },
    {
      t: frameTimes[Math.floor(F / 3)], kind: "milestone", importance: 2,
      title: stuck ? "Retroalimentación hielo-albedo" : "Recuperación",
      detail: stuck ? `El hielo refleja tanta luz que el planeta se estabiliza cerca de ${fmtNum(Tsnow, 3)} °C: una Tierra "bola de nieve".` : "La energía absorbida supera la emitida y el hielo retrocede.",
      narration: stuck ? `El hielo se sostiene a sí mismo: la Tierra queda atrapada como una bola de nieve.` : `El planeta logra recuperarse y el hielo retrocede.`,
    },
    { t: frameTimes[F - 1], kind: "end", importance: 1, title: "Fin", detail: `Temperatura media final ${fmtNum(final - 273.15, 3)} °C.` },
  ];
  return {
    scenarioId: spec.id, engine: "thermo", validation: spec.validation, frameTimes, frameCenter: "earth", bodies: [], events, series, results,
    diagnostics: { steps: Math.ceil((years * YEAR) / dt), rejectedSteps: 0, wallTimeMs: performance.now() - t0, conservationChecked: false, warnings: [] },
    capabilities: thermoEngine.capabilities, assumptions: spec.assumptions,
    extra: { freezeFraction: m.freezeFraction, stuck },
    nominalPlaybackSeconds: 40,
  };
}

export const thermoEngine: Engine = {
  id: "thermo",
  name: "Motor de balance energético y clima",
  description: "Calor sensible y latente, cambio de volumen y modelo climático de balance de energía con retroalimentación hielo-albedo.",
  capabilities: {
    computes: ["Energía para enfriar y congelar el océano", "Cambio de volumen agua-hielo", "Evolución de la temperatura global (EDO de balance energético)"],
    approximates: ["Clima como una sola capa (0D)", "Albedo como función de la temperatura", "Emisión infrarroja lineal (Budyko)"],
    notModeled: ["Circulación oceánica y atmosférica", "Nubes y vapor de agua dinámicos", "Ciclo del carbono y vulcanismo", "Ecosistemas"],
  },
  run: (spec) => runThermo(spec as ScenarioSpec & { model: ThermoModel }),
};

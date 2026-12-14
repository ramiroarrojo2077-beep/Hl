/**
 * Impact physics — explicit, citable approximations (no visual hand-waving).
 *
 * 1. Giant impacts (comparable bodies): Leinhardt & Stewart (2012), ApJ 745:79,
 *    "Collisions between gravity-dominated bodies. I. Outcome regimes and scaling laws".
 *    Gives the regime and the mass of the largest remnant from the reduced specific impact
 *    energy Q_R and the catastrophic disruption threshold Q*_RD (with mass-ratio and
 *    obliquity corrections).
 * 2. Ejecta velocity distribution: Housen & Holsapple (2011), Icarus 211:856 — point-source
 *    scaling M(>v) = C4 m_p (v/U)^(-3μ), μ = 0.55 (competent rock). Extrapolated to planet-scale
 *    impacts it is only an order-of-magnitude estimate, and the result says so.
 * 3. Cratering (small impactor on a large target): Collins, Melosh & Marcus (2005),
 *    Meteoritics & Planetary Science 40:817 — "Earth Impact Effects Program".
 */
import { G, MEGATON, ROCK_CP, ROCK_LATENT_MELT, ROCK_MELT_DT, OCEAN_MASS, WATER_CP, WATER_LATENT_VAPOR } from "../../core/constants";

export type ImpactRegime =
  | "cratering"
  | "merge"
  | "partial-accretion"
  | "hit-and-run"
  | "erosion"
  | "super-catastrophic";

export const REGIME_LABELS: Record<ImpactRegime, string> = {
  cratering: "Cratérización (impactor mucho menor que el blanco)",
  merge: "Fusión (velocidad menor que la de escape mutua)",
  "partial-accretion": "Acreción parcial",
  "hit-and-run": "Impacto rasante (hit-and-run)",
  erosion: "Erosión del blanco",
  "super-catastrophic": "Disrupción supercatastrófica",
};

export interface ImpactInput {
  mTarget: number;
  mProj: number;
  rTarget: number;
  rProj: number;
  /** Relative speed at contact (m/s). */
  vImp: number;
  /** sin(impact angle measured from the surface normal) = impact parameter b in [0,1]. */
  b: number;
  /** Bulk densities (kg/m^3). */
  rhoTarget: number;
  rhoProj: number;
  /** Target surface gravity (m/s^2) — for cratering. */
  gTarget: number;
  /** Target has a water ocean (Earth). */
  targetHasOcean?: boolean;
}

export interface ImpactOutcome {
  regime: ImpactRegime;
  mTotal: number;
  reducedMass: number;
  /** Kinetic energy in the centre-of-mass frame at contact (J). */
  kineticEnergy: number;
  qR: number; // J/kg
  qRDstar: number; // J/kg (corrected threshold), NaN in cratering regime
  vEscMutual: number;
  /** Mass of the largest remnant. */
  mLargest: number;
  /** Mass leaving faster than the mutual escape speed (unbound). */
  mEscaping: number;
  /** Mass launched on bound ballistic trajectories (falls back or orbits). */
  mBoundEjecta: number;
  /** Mass of the projectile that survives as a separate body (hit-and-run). */
  mProjSurvivor: number;
  /** Fraction of the relative speed the survivor keeps (hit-and-run). */
  survivorSpeedFactor: number;
  impactAngleDeg: number; // from the surface normal
  // thermal consequences (fraction eta of KE thermalised)
  thermalEfficiency: number;
  globalTemperatureRise: number; // K, if spread through the remnant
  meltMass: number;
  magmaOceanDepth: number; // m (global-equivalent shell)
  oceansVaporised: boolean | null; // null if target has no ocean
  oceanVaporisationEnergyRatio: number | null;
  // cratering-only
  crater?: CraterResult;
  bindingEnergyTarget: number;
  tntMegatons: number;
  notes: string[];
}

export interface CraterResult {
  transientDiameter: number; // m
  finalDiameter: number; // m
  finalDepth: number; // m
  complex: boolean;
  seismicMagnitude: number;
  fireballRadius: number | null; // m (only with atmosphere)
}

const MU_HH = 0.55; // Housen & Holsapple velocity exponent parameter, competent rock
const C4_HH = 0.14; // (3k/4π) C1^(3μ) with k=0.3, C1=1.5
const CSTAR = 1.9; // L&S 2012, gravity regime, "strengthless" bodies
const MUBAR = 0.36; // L&S 2012

/** Catastrophic disruption threshold for equal-mass head-on impacts, L&S eq. 28. */
export function qRDstarEqualMass(mTotal: number): number {
  const rho1 = 1000;
  const RC1 = Math.cbrt((3 * mTotal) / (4 * Math.PI * rho1));
  return CSTAR * 0.8 * Math.PI * rho1 * G * RC1 * RC1;
}

/** Interacting mass fraction of the projectile for an oblique impact (L&S eq. 11). */
export function interactingFraction(rTarget: number, rProj: number, b: number): number {
  const l = (rTarget + rProj) * (1 - b);
  if (l >= 2 * rProj) return 1;
  return Math.max(0, (3 * rProj * l * l - l * l * l) / (4 * rProj * rProj * rProj));
}

export function giantImpactThreshold(inp: ImpactInput): { qRDstar: number; alpha: number } {
  const mTot = inp.mTarget + inp.mProj;
  const gamma = inp.mProj / inp.mTarget;
  const q1 = qRDstarEqualMass(mTot);
  // mass-ratio correction (L&S eq. 23)
  const qHeadOn = q1 * Math.pow(((gamma + 1) ** 2) / (4 * gamma), 2 / (3 * MUBAR) - 1);
  // obliquity correction (L&S eq. 15)
  const alpha = interactingFraction(inp.rTarget, inp.rProj, inp.b);
  const mu = (inp.mProj * inp.mTarget) / mTot;
  const muAlpha = (alpha * inp.mProj * inp.mTarget) / (alpha * inp.mProj + inp.mTarget);
  const qRDstar = muAlpha > 0 ? qHeadOn * Math.pow(mu / muAlpha, 2 - 1.5 * MUBAR) : Infinity;
  return { qRDstar, alpha };
}

/** Housen & Holsapple ejecta mass faster than v (as a fraction of projectile mass), v ≤ U. */
export function ejectaMassFasterThan(v: number, U: number): number {
  if (v >= U) return 0;
  return C4_HH * Math.pow(v / U, -3 * MU_HH);
}

/** Collins et al. (2005) crater scaling. Inputs SI. angleFromHorizontalDeg: 90 = vertical. */
export function craterScaling(p: {
  projDiameter: number;
  projDensity: number;
  targetDensity: number;
  v: number;
  angleFromHorizontalDeg: number;
  g: number;
  energy: number;
  hasAtmosphere: boolean;
}): CraterResult {
  const theta = (Math.max(5, Math.min(90, p.angleFromHorizontalDeg)) * Math.PI) / 180;
  const Dtc =
    1.161 *
    Math.cbrt(p.projDensity / p.targetDensity) *
    Math.pow(p.projDiameter, 0.78) *
    Math.pow(p.v, 0.44) *
    Math.pow(p.g, -0.22) *
    Math.cbrt(Math.sin(theta));
  // simple-to-complex transition: 3.2 km on Earth, scales ~ 1/g
  const Dc = 3200 * (9.81 / p.g);
  let Dfr: number;
  let depth: number;
  let complex = false;
  if (1.25 * Dtc < Dc) {
    Dfr = 1.25 * Dtc;
    // simple crater: final depth ≈ 0.2 Dfr (Collins eq. 25 with breccia lens)
    depth = 0.2 * Dfr;
  } else {
    complex = true;
    const DtcKm = Dtc / 1000;
    const DcKm = Dc / 1000;
    const DfrKm = (1.17 * Math.pow(DtcKm, 1.13)) / Math.pow(DcKm, 0.13);
    Dfr = DfrKm * 1000;
    depth = 0.4 * Math.pow(DfrKm, 0.3) * 1000;
  }
  const seismicMagnitude = 0.67 * Math.log10(p.energy) - 5.87;
  const fireballRadius = p.hasAtmosphere ? 0.002 * Math.cbrt(p.energy) : null;
  return { transientDiameter: Dtc, finalDiameter: Dfr, finalDepth: depth, complex, seismicMagnitude, fireballRadius };
}

export function computeImpact(inp: ImpactInput, thermalEfficiency = 0.5): ImpactOutcome {
  const notes: string[] = [];
  const mTot = inp.mTarget + inp.mProj;
  const mu = (inp.mTarget * inp.mProj) / mTot;
  const KE = 0.5 * mu * inp.vImp * inp.vImp;
  const qR = KE / mTot;
  const vEsc = Math.sqrt((2 * G * mTot) / (inp.rTarget + inp.rProj));
  const b = Math.min(Math.max(inp.b, 0), 1);
  const impactAngleDeg = (Math.asin(b) * 180) / Math.PI;
  const bindingEnergyTarget = (3 * G * inp.mTarget * inp.mTarget) / (5 * inp.rTarget);
  const ratio = inp.mProj / inp.mTarget;

  let regime: ImpactRegime;
  let mLargest = mTot;
  let mEscaping = 0;
  let mBound = 0;
  let mProjSurvivor = 0;
  let survivorSpeedFactor = 0;
  let qRDstar = NaN;
  let crater: CraterResult | undefined;

  if (ratio < 1e-4) {
    regime = "cratering";
    crater = craterScaling({
      projDiameter: 2 * inp.rProj,
      projDensity: inp.rhoProj,
      targetDensity: Math.min(inp.rhoTarget, 3000), // crust density, not bulk
      v: inp.vImp,
      angleFromHorizontalDeg: 90 - impactAngleDeg,
      g: inp.gTarget,
      energy: KE,
      hasAtmosphere: false,
    });
    // Ejecta: material launched faster than v_min reaching ~crater-radius distances.
    const vEscT = Math.sqrt((2 * G * inp.mTarget) / inp.rTarget);
    const vMin = Math.min(0.05 * vEscT, 0.5 * inp.vImp);
    const fracMin = ejectaMassFasterThan(vMin, inp.vImp);
    const fracEsc = ejectaMassFasterThan(Math.min(vEscT, inp.vImp), inp.vImp);
    mEscaping = Math.min(fracEsc, 1) * inp.mProj;
    mBound = Math.max(0, Math.min(fracMin, 50) - fracEsc) * inp.mProj;
    mLargest = mTot - mEscaping - mBound;
    notes.push("Escalado de cráter de Collins et al. (2005); válido para impactores de metros a decenas de km.");
  } else {
    const thr = giantImpactThreshold({ ...inp, b });
    qRDstar = thr.qRDstar;
    const bCrit = inp.rTarget / (inp.rTarget + inp.rProj);
    if (inp.vImp <= vEsc) {
      regime = "merge";
      mLargest = mTot;
    } else if (b > bCrit && qR < qRDstar) {
      regime = "hit-and-run";
      mLargest = inp.mTarget * (1 - Math.min(0.5, 0.5 * (qR / qRDstar)));
      mProjSurvivor = inp.mProj * (1 - Math.min(0.9, thr.alpha));
      mEscaping = mTot - mLargest - mProjSurvivor;
      survivorSpeedFactor = Math.sqrt(Math.max(0, 1 - thr.alpha));
    } else {
      const x = qR / qRDstar;
      if (x < 1.8) {
        mLargest = mTot * (1 - 0.5 * x); // universal law, L&S eq. 5
      } else {
        mLargest = mTot * (0.1 / Math.pow(1.8, -1.5)) * Math.pow(x, -1.5); // L&S eq. 44
      }
      mLargest = Math.min(mTot, Math.max(0, mLargest));
      regime = mLargest > inp.mTarget ? "partial-accretion" : x < 1.8 ? "erosion" : "super-catastrophic";
      mEscaping = mTot - mLargest;
    }
    // Bound ejecta (falls back / may orbit): Housen & Holsapple between v_min and min(U, v_esc)
    const vMin = 0.5 * vEsc;
    if (inp.vImp > vMin && regime !== "super-catastrophic") {
      const f = ejectaMassFasterThan(vMin, inp.vImp) - ejectaMassFasterThan(Math.min(vEsc, inp.vImp), inp.vImp);
      mBound = Math.max(0, Math.min(f, 0.5)) * inp.mProj;
    }
    mLargest = Math.max(0, mLargest - mBound);
    notes.push(
      "Régimen y masa remanente: Leinhardt & Stewart (2012). Eyecta ligada: escalado de Housen & Holsapple (2011) extrapolado; incertidumbre de ~1 orden de magnitud.",
    );
    notes.push("Una simulación hidrodinámica (SPH) resolvería la deformación y el disco de escombros; aquí no se modela.");
  }

  const heat = thermalEfficiency * KE;
  const remnantMass = Math.max(mLargest, inp.mTarget * 0.5);
  const globalTemperatureRise = heat / (remnantMass * ROCK_CP);
  const meltMass = Math.min(remnantMass, heat / (ROCK_CP * ROCK_MELT_DT + ROCK_LATENT_MELT));
  // global-equivalent magma shell thickness
  const R = inp.rTarget * Math.cbrt(remnantMass / inp.mTarget);
  const rhoShell = Math.min(inp.rhoTarget, 3300);
  const innerR3 = Math.max(0, R ** 3 - (3 * meltMass) / (4 * Math.PI * rhoShell));
  const magmaOceanDepth = R - Math.cbrt(innerR3);
  let oceansVaporised: boolean | null = null;
  let oceanRatio: number | null = null;
  if (inp.targetHasOcean) {
    const eVap = OCEAN_MASS * (WATER_CP * (373 - 288) + WATER_LATENT_VAPOR);
    oceanRatio = heat / eVap;
    oceansVaporised = oceanRatio > 1;
  }
  return {
    regime,
    mTotal: mTot,
    reducedMass: mu,
    kineticEnergy: KE,
    qR,
    qRDstar,
    vEscMutual: vEsc,
    mLargest,
    mEscaping,
    mBoundEjecta: mBound,
    mProjSurvivor,
    survivorSpeedFactor,
    impactAngleDeg,
    thermalEfficiency,
    globalTemperatureRise,
    meltMass,
    magmaOceanDepth,
    oceansVaporised,
    oceanVaporisationEnergyRatio: oceanRatio,
    crater,
    bindingEnergyTarget,
    tntMegatons: KE / MEGATON,
    notes,
  };
}

/** Roche limits (m) for a satellite of density rhoS around a primary of radius R and density rhoP. */
export function rocheLimits(rPrimary: number, rhoPrimary: number, rhoSatellite: number) {
  const k = Math.cbrt(rhoPrimary / rhoSatellite);
  return { fluid: 2.44 * rPrimary * k, rigid: 1.26 * rPrimary * k };
}

/** Self-gravitational dynamical time ~ 1/sqrt(G rho): time scale for tidal disruption to act. */
export const dynamicalTime = (rho: number) => 1 / Math.sqrt(G * rho);

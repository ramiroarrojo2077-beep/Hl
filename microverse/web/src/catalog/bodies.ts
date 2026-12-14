/**
 * Body catalog with reference physical data.
 * Main source: NASA GSFC Planetary Fact Sheets (nssdc.gsfc.nasa.gov/planetary/factsheet),
 * JPL Solar System Dynamics physical parameters, IAU 2015 nominal solar values.
 * Orbital elements are mean J2000 values (ecliptic) — good for initial conditions, not ephemerides.
 */
import { AU, DAY, HOUR, M_SUN, L_SUN } from "../core/constants";

export type Composition = "stellar" | "gas" | "ice-giant" | "rocky" | "icy" | "iron" | "rubble" | "cometary";
export type BodyKind = "star" | "planet" | "dwarf" | "moon" | "asteroid" | "comet" | "fragment" | "spacecraft";

export interface Atmosphere {
  surfacePressure: number; // Pa
  surfaceDensity: number; // kg/m^3
  meanTemperature: number; // K
  molarMass: number; // kg/mol
  composition: string;
}

export interface CatalogBody {
  id: string;
  names: string[]; // es/en aliases (normalised, without accents) used by the interpreter
  label: string; // display name (es)
  kind: BodyKind;
  composition: Composition;
  mass: number; // kg
  radius: number; // m (volumetric mean)
  rotationPeriod: number; // s, sidereal (negative = retrograde)
  axialTilt: number; // degrees
  luminosity?: number; // W (stars)
  temperature?: number; // K effective (stars)
  albedo?: number; // Bond albedo
  atmosphere?: Atmosphere;
  /** Mean orbit around `primary` (J2000, ecliptic). */
  orbit?: { primary: string; a: number; e: number; i: number; node?: number; peri?: number; meanAnomaly?: number };
  appearance: string; // texture/model recipe id in the render library
  /** Measured or estimated surface radiation dose (Sv/year), when known. */
  surfaceDose?: { value: number; source: string };
  solarDay?: number; // s
  notes?: string;
}

const atm = (p: number, rho: number, T: number, M: number, comp: string): Atmosphere => ({
  surfacePressure: p,
  surfaceDensity: rho,
  meanTemperature: T,
  molarMass: M,
  composition: comp,
});

export const CATALOG: CatalogBody[] = [
  {
    id: "sun", names: ["sol", "sun", "estrella"], label: "Sol", kind: "star", composition: "stellar",
    mass: M_SUN, radius: 6.957e8, rotationPeriod: 25.38 * DAY, axialTilt: 7.25,
    luminosity: L_SUN, temperature: 5772, appearance: "star-g",
  },
  {
    id: "mercury", names: ["mercurio", "mercury"], label: "Mercurio", kind: "planet", composition: "rocky",
    mass: 3.3011e23, radius: 2.4397e6, rotationPeriod: 58.646 * DAY, axialTilt: 0.034, albedo: 0.088,
    orbit: { primary: "sun", a: 0.387098 * AU, e: 0.205630, i: 7.005, node: 48.331, peri: 29.124, meanAnomaly: 174.796 },
    appearance: "mercury", solarDay: 175.94 * DAY,
  },
  {
    id: "venus", names: ["venus"], label: "Venus", kind: "planet", composition: "rocky",
    mass: 4.8675e24, radius: 6.0518e6, rotationPeriod: -243.025 * DAY, axialTilt: 177.36, albedo: 0.76,
    atmosphere: atm(9.2e6, 65, 737, 0.04345, "96,5 % CO₂, 3,5 % N₂"),
    orbit: { primary: "sun", a: 0.723332 * AU, e: 0.006772, i: 3.39458, node: 76.680, peri: 54.884, meanAnomaly: 50.115 },
    appearance: "venus", solarDay: 116.75 * DAY,
  },
  {
    id: "earth", names: ["tierra", "earth", "planeta tierra", "nuestro planeta", "mundo"], label: "Tierra", kind: "planet",
    composition: "rocky", mass: 5.97217e24, radius: 6.371e6, rotationPeriod: 86_164.0905, axialTilt: 23.44, albedo: 0.306,
    atmosphere: atm(101_325, 1.225, 288, 0.02897, "78 % N₂, 21 % O₂"),
    orbit: { primary: "sun", a: 1.000001 * AU, e: 0.016709, i: 0.00005, node: -11.26, peri: 114.208, meanAnomaly: 358.617 },
    appearance: "earth", solarDay: DAY,
    surfaceDose: { value: 0.0024, source: "UNSCEAR 2008 (dosis natural media total)" },
  },
  {
    id: "moon", names: ["luna", "moon", "satelite natural"], label: "Luna", kind: "moon", composition: "rocky",
    mass: 7.342e22, radius: 1.7374e6, rotationPeriod: 27.321661 * DAY, axialTilt: 6.68, albedo: 0.11,
    orbit: { primary: "earth", a: 3.844e8, e: 0.0549, i: 5.145, node: 125.08, peri: 318.15, meanAnomaly: 135.27 },
    appearance: "moon", solarDay: 29.530589 * DAY,
    surfaceDose: { value: 0.5, source: "Chang'e-4 LND, Zhang et al. 2020 (1,37 mSv/día)" },
  },
  {
    id: "mars", names: ["marte", "mars", "planeta rojo"], label: "Marte", kind: "planet", composition: "rocky",
    mass: 6.4171e23, radius: 3.3895e6, rotationPeriod: 1.025957 * DAY, axialTilt: 25.19, albedo: 0.25,
    atmosphere: atm(610, 0.020, 210, 0.04334, "95 % CO₂, 2,8 % N₂, 2 % Ar"),
    orbit: { primary: "sun", a: 1.523679 * AU, e: 0.0934, i: 1.850, node: 49.558, peri: 286.502, meanAnomaly: 19.373 },
    appearance: "mars", solarDay: 88_775.244,
    surfaceDose: { value: 0.245, source: "MSL/RAD, Hassler et al. 2014 (0,67 mSv/día)" },
  },
  {
    id: "phobos", names: ["fobos", "phobos"], label: "Fobos", kind: "moon", composition: "rubble",
    mass: 1.0659e16, radius: 11_266, rotationPeriod: 0.31891 * DAY, axialTilt: 0, albedo: 0.07,
    orbit: { primary: "mars", a: 9.376e6, e: 0.0151, i: 1.08 }, appearance: "asteroid-dark",
  },
  {
    id: "deimos", names: ["deimos"], label: "Deimos", kind: "moon", composition: "rubble",
    mass: 1.4762e15, radius: 6_200, rotationPeriod: 1.263 * DAY, axialTilt: 0, albedo: 0.07,
    orbit: { primary: "mars", a: 2.3463e7, e: 0.00033, i: 1.79 }, appearance: "asteroid-dark",
  },
  {
    id: "ceres", names: ["ceres"], label: "Ceres", kind: "dwarf", composition: "icy",
    mass: 9.3835e20, radius: 4.697e5, rotationPeriod: 9.074 * HOUR, axialTilt: 4, albedo: 0.09,
    orbit: { primary: "sun", a: 2.7675 * AU, e: 0.0758, i: 10.59, node: 80.3, peri: 73.6, meanAnomaly: 95.99 },
    appearance: "ceres",
  },
  {
    id: "jupiter", names: ["jupiter", "jupyter"], label: "Júpiter", kind: "planet", composition: "gas",
    mass: 1.89813e27, radius: 6.9911e7, rotationPeriod: 9.925 * HOUR, axialTilt: 3.13, albedo: 0.343,
    orbit: { primary: "sun", a: 5.2026 * AU, e: 0.048498, i: 1.303, node: 100.464, peri: 273.867, meanAnomaly: 20.020 },
    appearance: "jupiter",
  },
  {
    id: "io", names: ["io"], label: "Ío", kind: "moon", composition: "rocky",
    mass: 8.9319e22, radius: 1.8216e6, rotationPeriod: 1.769 * DAY, axialTilt: 0, albedo: 0.63,
    orbit: { primary: "jupiter", a: 4.217e8, e: 0.0041, i: 0.05, meanAnomaly: 0 }, appearance: "io",
  },
  {
    id: "europa", names: ["europa"], label: "Europa", kind: "moon", composition: "icy",
    mass: 4.7998e22, radius: 1.5608e6, rotationPeriod: 3.551 * DAY, axialTilt: 0.1, albedo: 0.67,
    orbit: { primary: "jupiter", a: 6.709e8, e: 0.009, i: 0.47, meanAnomaly: 90 }, appearance: "europa",
  },
  {
    id: "ganymede", names: ["ganimedes", "ganymede"], label: "Ganímedes", kind: "moon", composition: "icy",
    mass: 1.4819e23, radius: 2.6341e6, rotationPeriod: 7.155 * DAY, axialTilt: 0.33, albedo: 0.43,
    orbit: { primary: "jupiter", a: 1.0704e9, e: 0.0013, i: 0.2, meanAnomaly: 200 }, appearance: "ganymede",
  },
  {
    id: "callisto", names: ["calisto", "callisto"], label: "Calisto", kind: "moon", composition: "icy",
    mass: 1.0759e23, radius: 2.4103e6, rotationPeriod: 16.689 * DAY, axialTilt: 0, albedo: 0.22,
    orbit: { primary: "jupiter", a: 1.8827e9, e: 0.0074, i: 0.2, meanAnomaly: 300 }, appearance: "callisto",
  },
  {
    id: "saturn", names: ["saturno", "saturn"], label: "Saturno", kind: "planet", composition: "gas",
    mass: 5.6834e26, radius: 5.8232e7, rotationPeriod: 10.656 * HOUR, axialTilt: 26.73, albedo: 0.342,
    orbit: { primary: "sun", a: 9.5549 * AU, e: 0.05555, i: 2.485, node: 113.665, peri: 339.392, meanAnomaly: 317.020 },
    appearance: "saturn",
  },
  {
    id: "titan", names: ["titan"], label: "Titán", kind: "moon", composition: "icy",
    mass: 1.3452e23, radius: 2.5747e6, rotationPeriod: 15.945 * DAY, axialTilt: 0.3, albedo: 0.22,
    atmosphere: atm(146_700, 5.4, 94, 0.0280, "95 % N₂, 5 % CH₄"),
    orbit: { primary: "saturn", a: 1.22187e9, e: 0.0288, i: 0.35 }, appearance: "titan", solarDay: 15.945 * DAY,
  },
  {
    id: "uranus", names: ["urano", "uranus"], label: "Urano", kind: "planet", composition: "ice-giant",
    mass: 8.681e25, radius: 2.5362e7, rotationPeriod: -17.24 * HOUR, axialTilt: 97.77, albedo: 0.3,
    orbit: { primary: "sun", a: 19.2184 * AU, e: 0.046381, i: 0.773, node: 74.006, peri: 96.998857, meanAnomaly: 142.2386 },
    appearance: "uranus",
  },
  {
    id: "neptune", names: ["neptuno", "neptune"], label: "Neptuno", kind: "planet", composition: "ice-giant",
    mass: 1.02413e26, radius: 2.4622e7, rotationPeriod: 16.11 * HOUR, axialTilt: 28.32, albedo: 0.29,
    orbit: { primary: "sun", a: 30.110387 * AU, e: 0.009456, i: 1.77, node: 131.784, peri: 276.336, meanAnomaly: 256.228 },
    appearance: "neptune",
  },
  {
    id: "pluto", names: ["pluton", "pluto"], label: "Plutón", kind: "dwarf", composition: "icy",
    mass: 1.303e22, radius: 1.1883e6, rotationPeriod: -6.387 * DAY, axialTilt: 122.53, albedo: 0.72,
    orbit: { primary: "sun", a: 39.482 * AU, e: 0.2488, i: 17.16, node: 110.299, peri: 113.834, meanAnomaly: 14.53 },
    appearance: "pluto",
  },
  // ---- small bodies (representative, values from mission data where available) ----
  {
    id: "chicxulub-impactor", names: ["asteroide de los dinosaurios", "chicxulub", "asteroide que extinguio a los dinosaurios"],
    label: "Impactor de Chicxulub (estimado)", kind: "asteroid", composition: "rocky",
    mass: 4 / 3 * Math.PI * Math.pow(5_000, 3) * 2_630, radius: 5_000, rotationPeriod: 6 * HOUR, axialTilt: 0,
    appearance: "asteroid", notes: "Diámetro ~10 km (Alvarez et al. 1980; Collins et al. 2020), densidad ~2630 kg/m³ supuesta.",
  },
  {
    id: "apophis", names: ["apophis", "apofis"], label: "Apophis", kind: "asteroid", composition: "rocky",
    mass: 6.1e10, radius: 170, rotationPeriod: 30.4 * HOUR, axialTilt: 0, appearance: "asteroid",
    orbit: { primary: "sun", a: 0.9224 * AU, e: 0.1914, i: 3.34 },
  },
  {
    id: "bennu", names: ["bennu"], label: "Bennu", kind: "asteroid", composition: "rubble",
    mass: 7.329e10, radius: 245, rotationPeriod: 4.296 * HOUR, axialTilt: 178, appearance: "asteroid-dark",
    orbit: { primary: "sun", a: 1.126 * AU, e: 0.2037, i: 6.03 },
  },
  {
    id: "halley", names: ["halley", "cometa halley"], label: "Cometa Halley", kind: "comet", composition: "cometary",
    mass: 2.2e14, radius: 5_500, rotationPeriod: 2.2 * DAY, axialTilt: 0, appearance: "comet",
    orbit: { primary: "sun", a: 17.834 * AU, e: 0.96714, i: 162.26, node: 58.42, peri: 111.33 },
  },
];

const BY_ID = new Map(CATALOG.map((b) => [b.id, b]));

export function getCatalogBody(id: string): CatalogBody | undefined {
  return BY_ID.get(id);
}

export function requireCatalogBody(id: string): CatalogBody {
  const b = BY_ID.get(id);
  if (!b) throw new Error(`Cuerpo desconocido en el catálogo: ${id}`);
  return b;
}

export const meanDensity = (mass: number, radius: number) => mass / ((4 / 3) * Math.PI * radius ** 3);

/** Generic bodies the interpreter can instantiate when no specific catalog entry is named. */
export const GENERIC_ASTEROID = { radius: 500, density: 2_600, appearance: "asteroid" } as const;
export const GENERIC_COMET = { radius: 2_000, density: 600, appearance: "comet" } as const;

/**
 * Physical constants (SI). Sources: CODATA 2018, IAU 2015 nominal values.
 * Everything inside the scientific engines is SI: metres, kilograms, seconds, kelvin, joules.
 */
export const G = 6.6743e-11; // m^3 kg^-1 s^-2
export const C = 299_792_458; // m/s
export const AU = 1.495978707e11; // m
export const LIGHT_YEAR = 9.4607304725808e15; // m
export const DAY = 86_400; // s
export const HOUR = 3_600; // s
export const YEAR = 365.25 * DAY; // Julian year, s
export const SIGMA_SB = 5.670374419e-8; // W m^-2 K^-4
export const K_BOLTZMANN = 1.380649e-23; // J/K
export const AMU = 1.66053906660e-27; // kg
export const L_SUN = 3.828e26; // W (IAU nominal)
export const M_SUN = 1.98847e30; // kg
export const TNT_TON = 4.184e9; // J
export const MEGATON = 4.184e15; // J
export const DEG = Math.PI / 180;

/** Specific heat / latent heat values used by the thermal estimates. */
export const ROCK_CP = 1200; // J kg^-1 K^-1 (silicate, high-T average)
export const ROCK_LATENT_MELT = 4.0e5; // J/kg (silicate fusion)
export const ROCK_MELT_DT = 1500; // K, heating from ~300 K to ~1800 K solidus/liquidus range
export const WATER_CP = 3990; // J kg^-1 K^-1 (seawater)
export const WATER_LATENT_FUSION = 3.34e5; // J/kg
export const WATER_LATENT_VAPOR = 2.26e6; // J/kg
export const OCEAN_MASS = 1.335e21; // kg (NOAA estimate, 1.335e9 km^3 * ~1000 kg/m^3)

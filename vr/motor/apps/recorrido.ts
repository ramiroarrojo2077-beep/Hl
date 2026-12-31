import { CatmullRomCurve3, Vector3 } from "three";

/** Vías de la montaña rusa: circuito cerrado sobre el lago. */
export const VIAS = new CatmullRomCurve3(
  ([
    [0, 1, 0], [0, 1, -14], [0, 3, -30], [2, 13, -50], [8, 26, -72], [20, 30, -86], [36, 20, -86], [48, 5, -72], [52, 3, -52],
    [44, 14, -34], [30, 20, -26], [18, 13, -38], [22, 5, -54], [36, 4, -62], [58, 9, -44], [70, 20, -18], [64, 24, 8], [44, 10, 20],
    [26, 3, 14], [22, 7, -4], [10, 11, 10], [6, 5, 28], [-12, 3, 34], [-28, 9, 22], [-26, 13, 2], [-14, 6, -6], [-12, 3, 12], [-5, 1.4, 22], [0, 1, 13],
  ] as const).map((p) => new Vector3(...p)),
  true,
  "centripetal",
);
export const LARGO = VIAS.getLength();
VIAS.arcLengthDivisions = 1600;
VIAS.updateArcLengths();

const CADENA_HASTA = 0.24; // tramo de subida en que tira la cadena
const FRENO_DESDE = 0.955;

/** Nueva velocidad (m/s) según la pendiente. */
export function acelerar(v: number, u: number, pendiente: number, dt: number): number {
  let nueva = v - 9.8 * pendiente * dt - v * v * 0.0022 * dt - 0.12 * dt;
  if (u < CADENA_HASTA && pendiente > -0.05) nueva = v + (6.5 - v) * Math.min(1, dt * 1.5);
  if (u > FRENO_DESDE) nueva = v + (Math.max(0.8, (1 - u) * 60) - v) * Math.min(1, dt * 2.2);
  return Math.min(25, Math.max(u > FRENO_DESDE ? 0.8 : 5, nueva));
}

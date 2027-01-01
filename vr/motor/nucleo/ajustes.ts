import { DE_FABRICA, validarCalibracion, type Calibracion } from "../manos/calibracion.ts";

export interface Ajustes {
  separacion: number; // mm entre lentes
  distancia: number; // mm lente-pantalla
  curvatura: number; // 0 a 2
  calidad: "auto" | "alta" | "media" | "baja";
  puntero: "auto" | "manos" | "mirada";
  espera: number; // segundos de mirada fija para hacer clic
  sensibilidad: number; // pellizco: 0,7 a 1,5
  campoCamara: number; // grados del lado largo de la cámara
  retrasoCamara: number; // ms
  camara: string;
  luz: boolean; // la luz del teléfono, para ver las manos a oscuras
  calibracion: Calibracion;
  volumen: number; // 0 a 1
  recientes: string[];
  records: Record<string, number>;
}

export const POR_DEFECTO: Ajustes = {
  separacion: 62,
  distancia: 42,
  curvatura: 1,
  calidad: "auto",
  puntero: "auto",
  espera: 1.1,
  sensibilidad: 1,
  campoCamara: 66,
  retrasoCamara: 70,
  camara: "",
  luz: false,
  calibracion: DE_FABRICA,
  volumen: 0.8,
  recientes: [],
  records: {},
};

const LIMITES = { separacion: [54, 74], distancia: [32, 60], curvatura: [0, 2], espera: [0.5, 2.5], sensibilidad: [0.7, 1.6], campoCamara: [45, 120], retrasoCamara: [0, 220], volumen: [0, 1] } as const;
export type Deslizable = keyof typeof LIMITES;

export const acotar = (clave: Deslizable, v: number): number => Math.round(Math.min(LIMITES[clave][1], Math.max(LIMITES[clave][0], v)) * 100) / 100;

/** Combina lo guardado con los valores por defecto, descartando lo que no tenga sentido. */
export function combinar(guardado: unknown): Ajustes {
  const a = structuredClone(POR_DEFECTO);
  if (!guardado || typeof guardado !== "object") return a;
  const g = guardado as Record<string, unknown>;
  for (const clave of Object.keys(LIMITES) as Deslizable[]) if (typeof g[clave] === "number" && Number.isFinite(g[clave])) a[clave] = acotar(clave, g[clave]);
  if (["auto", "alta", "media", "baja"].includes(g.calidad as string)) a.calidad = g.calidad as Ajustes["calidad"];
  if (["auto", "manos", "mirada"].includes(g.puntero as string)) a.puntero = g.puntero as Ajustes["puntero"];
  if (typeof g.luz === "boolean") a.luz = g.luz;
  a.calibracion = validarCalibracion(g.calibracion);
  if (typeof g.camara === "string") a.camara = g.camara;
  if (Array.isArray(g.recientes)) a.recientes = g.recientes.filter((x): x is string => typeof x === "string").slice(0, 6);
  if (g.records && typeof g.records === "object") for (const [k, v] of Object.entries(g.records)) if (typeof v === "number") a.records[k] = v;
  return a;
}

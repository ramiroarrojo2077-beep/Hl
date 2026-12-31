// Geometría del visor: qué parte de la escena tiene que mostrar cada punto de la pantalla
// para que, mirado a través del lente, se vea derecho y a escala real.

export interface Visor {
  anchoMm: number;
  altoMm: number;
  /** Distancia entre los centros de los dos lentes. */
  separacionMm: number;
  /** Distancia óptica lente-pantalla: menos = imagen más grande. */
  distanciaMm: number;
  /** Fuerza de la corrección de curvatura (0 = sin corregir). */
  curvatura: number;
}

export const K1 = 0.22;
export const K2 = 0.12;
const TAN_MAXIMA = 1.25; // ~51° por lado; más no entra en ningún lente de este tipo

/** Los lentes agrandan más los bordes que el centro; se compensa achicando la imagen en la misma proporción. */
export const distorsionar = (r: number, curvatura: number): number => r * (1 + curvatura * (K1 * r * r + K2 * r ** 4));

/** Tangentes del campo visual que hay que dibujar para cubrir la parte visible de la pantalla. */
export function campoVisual(v: Visor): { tanX: number; tanY: number } {
  const adentro = v.separacionMm / 2;
  const afuera = v.anchoMm / 2 - adentro;
  const x = Math.max(adentro, afuera) / v.distanciaMm;
  const y = v.altoMm / 2 / v.distanciaMm;
  return {
    tanX: Math.min(TAN_MAXIMA, distorsionar(x, v.curvatura)),
    tanY: Math.min(TAN_MAXIMA, distorsionar(y, v.curvatura)),
  };
}

/** Medidas de pantalla en mm; si las que informa el teléfono no tienen sentido, se estiman por píxeles CSS (~160 por pulgada). */
export function medidasPantalla(informadas: { anchoMm?: number; altoMm?: number }, cssAncho: number, cssAlto: number): { anchoMm: number; altoMm: number } {
  const porCss = { anchoMm: (Math.max(cssAncho, cssAlto) * 25.4) / 160, altoMm: (Math.min(cssAncho, cssAlto) * 25.4) / 160 };
  const a = Math.max(informadas.anchoMm ?? 0, informadas.altoMm ?? 0);
  const b = Math.min(informadas.anchoMm ?? 0, informadas.altoMm ?? 0);
  const proporcion = porCss.anchoMm / porCss.altoMm;
  const creible = a >= 95 && a <= 190 && b >= 45 && Math.abs(a / b / proporcion - 1) < 0.12;
  return creible ? { anchoMm: a, altoMm: b } : porCss;
}

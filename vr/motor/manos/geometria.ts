// Cuentas puras del seguimiento de manos, separadas para poder probarlas.

export interface Punto {
  x: number;
  y: number;
  z: number;
}

export const MUNECA = 0, PULGAR = 4, INDICE_BASE = 5, INDICE = 8, MEDIO_BASE = 9, MENIQUE_BASE = 17;

/** Huesos a dibujar: [desde, hasta, radio en metros]. */
export const HUESOS: readonly (readonly [number, number, number])[] = [
  [0, 1, 0.0125], [1, 2, 0.0115], [2, 3, 0.0095], [3, 4, 0.0085],
  [5, 6, 0.0088], [6, 7, 0.0078], [7, 8, 0.007],
  [9, 10, 0.0088], [10, 11, 0.0078], [11, 12, 0.007],
  [13, 14, 0.0084], [14, 15, 0.0074], [15, 16, 0.0068],
  [17, 18, 0.0074], [18, 19, 0.0066], [19, 20, 0.006],
  [0, 5, 0.0125], [0, 9, 0.013], [0, 13, 0.013], [0, 17, 0.0125],
  [5, 9, 0.0115], [9, 13, 0.0115], [13, 17, 0.0105],
];

export const distancia = (a: Punto, b: Punto): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * Ubica la mano en metros delante de la cámara.
 *
 * MediaPipe da la forma de la mano en metros (`mundo`, centrada en la mano) y dónde cae cada punto en la foto
 * (`imagen`, de 0 a 1). Se busca la posición que, proyectada con la cámara, mejor explica esa foto
 * (mínimos cuadrados, solución directa). Devuelve null si la cuenta no tiene sentido.
 *
 * @param campo ángulo de visión del lado largo de la foto, en radianes
 */
export function ubicarMano(imagen: readonly Punto[], mundo: readonly Punto[], ancho: number, alto: number, campo: number): Punto | null {
  const foco = (0.5 * Math.max(ancho, alto)) / Math.tan(campo / 2);
  const n = imagen.length;
  let sA = 0, sB = 0, sAB = 0, p = 0, q = 0, r = 0;
  for (let i = 0; i < n; i++) {
    const a = ((imagen[i].x - 0.5) * ancho) / foco;
    const b = ((imagen[i].y - 0.5) * alto) / foco;
    const m = mundo[i];
    const ex = a * m.z - m.x;
    const ey = b * m.z - m.y;
    sA += a;
    sB += b;
    sAB += a * a + b * b;
    p += ex;
    q += ey;
    r += a * ex + b * ey;
  }
  const divisor = sAB - (sA * sA + sB * sB) / n;
  if (divisor < 1e-9) return null;
  const z = ((sA * p + sB * q) / n - r) / divisor;
  if (!(z > 0.08 && z < 3)) return null;
  return { x: (p + sA * z) / n, y: (q + sB * z) / n, z };
}

const PALMA = [0, 5, 9, 13, 17] as const;

export function centroPalma(mundo: readonly Punto[]): Punto {
  const c = { x: 0, y: 0, z: 0 };
  for (const i of PALMA) {
    c.x += mundo[i].x / 5;
    c.y += mundo[i].y / 5;
    c.z += mundo[i].z / 5;
  }
  return c;
}

/** Tamaño de la palma en metros: es hueso, así que en una misma persona no cambia nunca. */
export const medirPalma = (m: readonly Punto[]): number =>
  (distancia(m[MUNECA], m[INDICE_BASE]) + distancia(m[MUNECA], m[MEDIO_BASE]) + distancia(m[MUNECA], m[MENIQUE_BASE]) + distancia(m[INDICE_BASE], m[MENIQUE_BASE])) / 4;

/** Lo que se mira para saber si hay un pellizco, en proporción al tamaño de la mano. */
export interface Rasgos {
  /** Separación de las yemas en 3D. La profundidad es ruidosa. */
  espacio: number;
  /** Separación de las yemas tal como se ve en la foto: más firme, pero engaña si un dedo tapa al otro. */
  foto: number;
  /** Qué tan estirado está el índice: en un puño es muy chico. */
  indice: number;
}

export function rasgos(imagen: readonly Punto[], mundo: readonly Punto[], ancho: number, alto: number, campo: number, z: number): Rasgos {
  const foco = (0.5 * Math.max(ancho, alto)) / Math.tan(campo / 2);
  const escala = Math.max(medirPalma(mundo), 0.02);
  return {
    espacio: distancia(mundo[PULGAR], mundo[INDICE]) / escala,
    foto: (Math.hypot((imagen[PULGAR].x - imagen[INDICE].x) * ancho, (imagen[PULGAR].y - imagen[INDICE].y) * alto) * z) / foco / escala,
    indice: distancia(mundo[INDICE], mundo[INDICE_BASE]) / escala,
  };
}

/** ¿Los puntos forman una mano posible? El detector a veces "ve" manos en una tela o una lámpara. */
export function esMano(mundo: readonly Punto[]): boolean {
  const palma = medirPalma(mundo);
  if (!(palma > 0.035 && palma < 0.16)) return false;
  return HUESOS.every(([a, b]) => distancia(mundo[a], mundo[b]) < palma * 2);
}

/** El detector a veces devuelve dos veces la misma mano. Deja la más segura. */
export function sinRepetidas<T extends { imagen: readonly Punto[]; confianza: number }>(manos: readonly T[]): T[] {
  const tam = (m: T) => Math.hypot(m.imagen[MUNECA].x - m.imagen[MEDIO_BASE].x, m.imagen[MUNECA].y - m.imagen[MEDIO_BASE].y);
  return [...manos].sort((a, b) => b.confianza - a.confianza).filter((m, i, todas) =>
    !todas.slice(0, i).some((o) => {
      const separacion = PALMA.reduce<number>((s, k) => s + Math.hypot(m.imagen[k].x - o.imagen[k].x, m.imagen[k].y - o.imagen[k].y), 0) / 5;
      return separacion < 0.35 * Math.max(tam(m), tam(o));
    }));
}

export interface Vista {
  lado: "izquierda" | "derecha";
  x: number;
  y: number;
}

/**
 * Decide qué mano detectada va en cada lugar (0 izquierda, 1 derecha). Si había manos en la foto anterior manda
 * la cercanía; la etiqueta de MediaPipe a veces se equivoca por un cuadro y eso no tiene que cruzarlas.
 */
export function asignarManos(vistas: readonly Vista[], previas: readonly (Pick<Vista, "x" | "y"> | null)[]): [number, number] {
  const costo = (i: number, lugar: number): number => {
    const v = vistas[i];
    const previa = previas[lugar];
    const etiqueta = (v.lado === "izquierda" ? 0 : 1) === lugar ? 0 : 0.22;
    return etiqueta + (previa ? Math.min(0.6, Math.hypot(v.x - previa.x, v.y - previa.y)) : 0.3);
  };
  if (!vistas.length) return [-1, -1];
  if (vistas.length === 1) return costo(0, 0) <= costo(0, 1) ? [0, -1] : [-1, 0];
  return costo(0, 0) + costo(1, 1) <= costo(0, 1) + costo(1, 0) ? [0, 1] : [1, 0];
}

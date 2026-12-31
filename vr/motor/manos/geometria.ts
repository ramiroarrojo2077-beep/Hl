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

/** Cuánto están separados el pulgar y el índice, en proporción al tamaño de la mano (tocándose ≈ 0,2 · abierta > 0,8). */
export function apertura(mundo: readonly Punto[]): number {
  const escala = (distancia(mundo[MUNECA], mundo[MEDIO_BASE]) + distancia(mundo[INDICE_BASE], mundo[MENIQUE_BASE]) * 1.4) / 2;
  return distancia(mundo[PULGAR], mundo[INDICE]) / Math.max(escala, 0.02);
}

/** Pellizco con histéresis: cuesta un poco más soltarlo que empezarlo, así no se corta en el medio de un arrastre. */
export function pellizca(apertura: number, estaba: boolean, sensibilidad: number): boolean {
  return apertura < (estaba ? 0.5 : 0.34) * sensibilidad;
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

import { INDICE_BASE, MENIQUE_BASE, MUNECA, type Punto } from "./geometria.ts";

// El detector a veces confunde la palma con el dorso. Puede equivocarse de dos maneras: dice que es la otra mano,
// o pone los puntos dados vuelta (el índice donde está el meñique). Acá se junta todo lo que se sabe
// y se decide cuál de las explicaciones cierra mejor. Son cuentas puras, para poder probarlas.

/** Lo que opina la red propia, mirando la piel. Positivo = sí, negativo = no; cuanto más lejos de 0, más segura. */
export interface Juicio {
  palma: number;
  derecha: number;
  mano: number;
}

/**
 * Hacia qué lado giran índice y meñique vistos desde la muñeca, de -1 a 1. Cerca de 0 la mano está de canto.
 * Negativo: palma de la derecha o dorso de la izquierda.
 */
export function giroPalma(imagen: readonly Punto[], ancho: number, alto: number): number {
  const ax = (imagen[INDICE_BASE].x - imagen[MUNECA].x) * ancho, ay = (imagen[INDICE_BASE].y - imagen[MUNECA].y) * alto;
  const bx = (imagen[MENIQUE_BASE].x - imagen[MUNECA].x) * ancho, by = (imagen[MENIQUE_BASE].y - imagen[MUNECA].y) * alto;
  return (ax * by - ay * bx) / (Math.hypot(ax, ay) * Math.hypot(bx, by) + 1e-6);
}

export interface Veredicto {
  derecha: boolean;
  /** Los puntos salieron espejados: índice y meñique cambiados de lugar. */
  volteada: boolean;
  /** Cuánto mejor es esta explicación que la que sigue. */
  ventaja: number;
}

/** Cuánto pesa cada cosa. Salen de medir con fotos etiquetadas a mano: en palma o dorso la red acierta más que el detector. */
export const PESOS = { palma: 2.5, lado: 0.5, etiqueta: 1, puntos: 1 };

/**
 * @param etiqueta lo que dijo el detector: ¿es la derecha?
 * @param giro resultado de giroPalma
 * @param previa lo que se sabe de esta mano por las fotos anteriores (positivo = derecha): una mano no cambia de lado
 * @param costumbre cuánto se viene decidiendo lo mismo sobre los dedos (ver acostumbrar). El detector los sigue
 * sin saltos, aunque la mano gire, así que cuanto más tiempo pasó, mejor motivo hace falta para cambiar de idea
 */
export function decidir(etiqueta: boolean, giro: number, j: Juicio, previa: number, costumbre = 0): Veredicto {
  // De canto casi no se ve ni palma ni dorso: la red pesa menos.
  const claridad = Math.min(1, Math.max(0, (Math.abs(giro) - 0.04) / 0.2));
  let mejor: Veredicto = { derecha: etiqueta, volteada: false, ventaja: 0 };
  let primero = -Infinity, segundo = -Infinity;
  for (const derecha of [etiqueta, !etiqueta])
    for (const volteada of [false, true]) {
      const palma = giro < 0 !== volteada === derecha;
      const nota =
        (palma ? 1 : -1) * j.palma * claridad * PESOS.palma + (derecha ? 1 : -1) * (j.derecha * PESOS.lado + previa) + (derecha === etiqueta ? 1 : -1) * PESOS.etiqueta + (volteada ? -1 : 1) * PESOS.puntos + (volteada ? 1 : -1) * costumbre;
      if (nota > primero) {
        segundo = primero;
        primero = nota;
        mejor = { derecha, volteada, ventaja: 0 };
      } else if (nota > segundo) segundo = nota;
    }
  mejor.ventaja = (primero - segundo) / 2;
  return mejor;
}

/** Suma una foto a la costumbre: positivo si los puntos vienen volteados, negativo si vienen bien. Cambiar de idea la reinicia. */
export function acostumbrar(costumbre: number, volteada: boolean): number {
  const s = volteada ? 1 : -1;
  return s * Math.min(3.5, costumbre * s > 0 ? Math.abs(costumbre) + 0.35 : 0.35);
}

/** Si el detector creyó que era la otra mano también entendió al revés la profundidad: se la da vuelta. */
export function darVueltaProfundidad(mundo: readonly Punto[]): Punto[] {
  return mundo.map((p) => ({ x: p.x, y: p.y, z: -p.z }));
}

const CAMBIO = [0, 1, 2, 3, 4, 17, 18, 19, 20, 13, 14, 15, 16, 9, 10, 11, 12, 5, 6, 7, 8] as const;
/** Arreglo de emergencia para puntos volteados: cada dedo pasa al lugar de su par y el pulgar al otro lado de la mano. */
export function desvoltear(puntos: readonly Punto[], ancho = 1, alto = 1): Punto[] {
  const o = puntos[MUNECA];
  // Eje de la mano: de la muñeca al medio de los cuatro nudillos.
  let ux = 0, uy = 0;
  for (const k of [5, 9, 13, 17]) {
    ux += (puntos[k].x - o.x) * ancho;
    uy += (puntos[k].y - o.y) * alto;
  }
  const n = Math.hypot(ux, uy) || 1;
  ux /= n;
  uy /= n;
  return CAMBIO.map((de, i) => {
    const p = puntos[de];
    if (i === 0 || i > 4) return { x: p.x, y: p.y, z: p.z };
    const x = (p.x - o.x) * ancho, y = (p.y - o.y) * alto, largo = x * ux + y * uy;
    return { x: o.x + (2 * largo * ux - x) / ancho, y: o.y + (2 * largo * uy - y) / alto, z: p.z };
  });
}

// ---- Recorte que mira la red ----

/** Lado del recorte, en puntos. Tiene que ser el mismo con el que se entrenó. */
export const LADO = 96;

/**
 * Transformación que lleva la mano al recorte: la muñeca abajo, los nudillos arriba y siempre del mismo tamaño.
 * Es la misma cuenta con la que se prepararon las fotos de entrenamiento. Devuelve [a, b, c, d, e, f] de canvas.
 */
export function encuadre(imagen: readonly Punto[], ancho: number, alto: number): [number, number, number, number, number, number] {
  const p = imagen.map((q) => [q.x * ancho, q.y * alto] as const);
  let cx = 0, cy = 0;
  for (const i of [0, 5, 9, 13, 17]) {
    cx += p[i][0] / 5;
    cy += p[i][1] / 5;
  }
  let ex = p[9][0] - p[0][0], ey = p[9][1] - p[0][1];
  const n = Math.hypot(ex, ey);
  [ex, ey] = n > 1e-3 ? [ex / n, ey / n] : [0, -1];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of p) {
    const u = -ey * (x - cx) + ex * (y - cy), v = -ex * (x - cx) - ey * (y - cy);
    x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v);
  }
  const s = (LADO * 1.06) / (1.9 * 0.75 * Math.max(x1 - x0, y1 - y0, 1));
  const tx = -ey * cx + ex * cy + (x0 + x1) / 2, ty = -ex * cx - ey * cy + (y0 + y1) / 2;
  return [-ey * s, -ex * s, ex * s, -ey * s, LADO / 2 - tx * s, LADO / 2 - ty * s];
}

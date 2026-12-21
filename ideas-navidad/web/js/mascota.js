// El muñequito naranja de Claude Code tipeando en su notebook (mira a la izquierda).
import { crearEtiquetas, rectangulo, sombrear, lienzo, detalle } from "./dibujo.js";

export const ANCHO_MASCOTA = 32;
export const ALTO_MASCOTA = 22;

const MATERIALES = [
  { colores: ["#6a2612", "#c45a3a", "#e07a56", "#f6a585"] }, // cuerpo
  { colores: ["#55200f", "#a24a30", "#c4603f", "#d87a5a"], sinBrillo: true }, // patas de atrás
];

/** `golpe` (0/1) alterna el bracito que tipea; `ojos` false = parpadeo. */
export function dibujarMascota({ golpe = 0, ojos = true } = {}) {
  const L = crearEtiquetas(ANCHO_MASCOTA, ALTO_MASCOTA);
  const g = golpe ? 1 : 0;
  // patas de atrás (más oscuras)
  rectangulo(L, 1, 12, 16, 3, 6, 4);
  rectangulo(L, 1, 23, 16, 3, 6, 4);
  // cuerpo cuadrado
  rectangulo(L, 0, 7, 3 + g, 20, 14 - g, 1);
  // bracitos: el de adelante tipea sobre el teclado
  rectangulo(L, 0, 1, 9 + g, 7, 4, 2);
  rectangulo(L, 0, 26, 10, 4, 4, 3);
  // patas de adelante
  rectangulo(L, 0, 8, 16, 3, 6, 5);
  rectangulo(L, 0, 19, 16, 3, 6, 6);
  const c = sombrear(L, MATERIALES, lienzo(ANCHO_MASCOTA, ALTO_MASCOTA));
  const ojo = ojos ? ["E", "E", "E"] : [".", ".", "E"];
  detalle(c, 11, 7 + g, ojo, { E: "#1a0f0a" });
  detalle(c, 18, 7 + g, ojo, { E: "#1a0f0a" });
  return c;
}

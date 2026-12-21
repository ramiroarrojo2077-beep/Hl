// El personaje de perfil (mirando a la derecha), sentado y tipeando.
import { crearEtiquetas, elipse, rectangulo, poligono, trazo, sombrear, lienzo, detalle } from "./dibujo.js";

export const ANCHO_PJ = 96;
export const ALTO_PJ = 108;

const M = { pelo: 0, piel: 1, remera: 2, jean: 3, zapa: 4, suela: 5, pielLejos: 6, remeraLejos: 7, jeanLejos: 8 };
const MATERIALES = [
  { colores: ["#1a0f0a", "#2b1a11", "#45291a", "#6a442c"] }, // pelo castaño oscuro
  { colores: ["#7a4733", "#e3a585", "#f7d0b3", "#fde6d3"] }, // piel clara
  { colores: ["#4f1210", "#a3261e", "#d3372b", "#ee6553"] }, // remera roja
  { colores: ["#121833", "#27325f", "#3a4884", "#5262a3"], sinBrillo: true }, // jean
  { colores: ["#33343f", "#bfc3d1", "#eceef5", "#ffffff"] }, // zapatilla blanca
  { colores: ["#33343f", "#8d4b3f", "#b8574a", "#d06a5b"], sinBrillo: true }, // suela roja
  { colores: ["#6a3d2b", "#c78d70", "#dcae93", "#e9c3aa"], sinBrillo: true }, // brazo del otro lado
  { colores: ["#3f0e0c", "#82201a", "#a92d24", "#c4453a"], sinBrillo: true }, // manga del otro lado
  { colores: ["#0d1128", "#1c2447", "#2a3563", "#3a4780"], sinBrillo: true }, // pierna del otro lado
];

const PALETA_CARA = {
  E: "#1f120c", // ojo
  W: "#ffffff",
  b: "#2b1a11", // ceja
  m: "#8a3f35", // boca
  w: "#e9e4ee", // blanco del ojo
  c: "#f2a690", // cachete
  n: "#d99577", // sombra de la nariz
};

const PALETA_DETALLE = {
  l: "#7a5236", // brillo del pelo
  r: "#8c211a", // costuras de la remera
  o: "#c98b45", // costura del jean
  j: "#5262a3", // ruedo del jean
  J: "#27325f",
  g: "#7d8191", // cordones
};

/** Dibuja al personaje. `golpe` (0/1) alterna las manos; `ojos` false = parpadeo. */
export function dibujarPersonaje({ golpe = 0, ojos = true } = {}) {
  const L = crearEtiquetas(ANCHO_PJ, ALTO_PJ);
  const g = golpe ? 1 : 0;

  // --- lado lejano (más oscuro, detrás de todo)
  trazo(L, M.jeanLejos, 38, 74, 66, 72, 11);
  trazo(L, M.jeanLejos, 66, 73, 70, 98, 9);
  poligono(L, M.zapa, [[64, 96], [74, 96], [82, 101], [82, 105], [64, 105]]);
  trazo(L, M.remeraLejos, 46, 46, 50, 58, 9);
  trazo(L, M.pielLejos, 50, 58, 52, 64, 6);
  trazo(L, M.pielLejos, 52, 63, 77, 57 - (1 - g), 6);
  elipse(L, M.pielLejos, 79, 57 - (1 - g), 4, 3);

  // --- cuello y cuerpo
  rectangulo(L, M.piel, 37, 31, 9, 9);
  poligono(L, M.remera, [[29, 44], [33, 38], [44, 36], [52, 40], [55, 50], [54, 76], [28, 76], [27, 58]]);

  // --- piernas (lado cercano)
  trazo(L, M.jean, 30, 74, 62, 75, 12);
  elipse(L, M.jean, 62, 75, 6, 6, 50);
  trazo(L, M.jean, 61, 76, 63, 99, 10, 50);
  poligono(L, M.zapa, [[56, 97], [66, 96], [76, 101], [77, 105], [56, 105]]);
  rectangulo(L, M.suela, 56, 104, 22, 3);

  // --- brazo cercano
  elipse(L, M.remera, 43, 50, 6.5, 9, 60);
  trazo(L, M.piel, 45, 56, 47, 64, 7);
  trazo(L, M.piel, 47, 63, 72, 59 - g, 7, 61);
  elipse(L, M.piel, 74, 59 - g, 5, 3.5, 61);
  rectangulo(L, M.piel, 76, 58 - g, 4, 2, 61);

  // --- cabeza
  elipse(L, M.pelo, 36, 21, 15, 15, 10); // nuca y volumen
  elipse(L, M.piel, 45, 25, 11, 12, 20); // cara
  elipse(L, M.piel, 47, 31, 8, 6, 20); // mandíbula
  poligono(L, M.piel, [[54, 20], [59, 26], [57, 28], [54, 28]], 20); // nariz
  elipse(L, M.piel, 37, 26, 3.5, 5, 21); // oreja

  // mechones: el pelo es tupido y el flequillo cae recto hasta las cejas
  poligono(L, M.pelo, [[23, 18], [28, 8], [38, 4], [48, 6], [44, 12], [34, 13]], 11);
  poligono(L, M.pelo, [[34, 9], [46, 5], [55, 10], [57, 18], [52, 15], [50, 19], [46, 14], [43, 17], [40, 12]], 12);
  poligono(L, M.pelo, [[44, 11], [53, 12], [58, 19], [55, 21], [52, 18], [49, 21], [46, 17]], 13);
  poligono(L, M.pelo, [[38, 13], [46, 13], [48, 20], [44, 18], [41, 21], [39, 17]], 14);
  poligono(L, M.pelo, [[22, 20], [30, 16], [36, 20], [38, 30], [34, 27], [33, 33], [29, 29], [25, 33], [23, 27]], 15); // costado sobre la oreja
  poligono(L, M.pelo, [[21, 22], [26, 26], [27, 36], [23, 34], [21, 37], [20, 29]], 16); // nuca

  const c = sombrear(L, MATERIALES, lienzo(ANCHO_PJ, ALTO_PJ));

  // detalles de la cara
  if (ojos) {
    detalle(c, 49, 20, [
      "bbbb.",
      ".EEE.",
      ".wWE.",
      ".wEE.",
      "..EE.",
    ], PALETA_CARA);
  } else {
    detalle(c, 49, 20, [
      "bbbb.",
      ".....",
      ".....",
      ".EEE.",
    ], PALETA_CARA);
  }
  detalle(c, 47, 27, ["cc", "cc"], PALETA_CARA);
  detalle(c, 52, 31, ["mm"], PALETA_CARA);
  detalle(c, 55, 26, ["n"], PALETA_CARA);
  // mechones con brillo
  detalle(c, 29, 5, [
    "...lll",
    ".ll...",
    "l.....",
  ], PALETA_DETALLE);
  detalle(c, 40, 9, ["llll.", "....l"], PALETA_DETALLE);
  detalle(c, 24, 18, ["l", "l", ".l"], PALETA_DETALLE);
  // remera: cuello y ruedo
  detalle(c, 36, 37, ["rrrrrrrrrr"], PALETA_DETALLE);
  detalle(c, 29, 66, ["rrrrrrrrrrrrrrr"], PALETA_DETALLE);
  // jean: costura naranja y ruedo doblado
  detalle(c, 33, 70, ["o.o.o.o.o.o.o.o.o.o.o.o.o"], PALETA_DETALLE);
  detalle(c, 57, 92, ["jjjjjjjjjjj", "JJJJJJJJJJJ"], PALETA_DETALLE);
  // zapatilla: cordones y raya roja
  detalle(c, 62, 97, ["g.g.g", ".g.g."], PALETA_DETALLE);
  detalle(c, 59, 101, ["..rrrrrrrr", "rrrrrrrr.."], PALETA_DETALLE);
  return c;
}

// Sprites del personaje. La cara se dibuja como mitad izquierda y se espeja.
import { crearSprite, espejar, parchear } from "./pixel.js";

export const PALETA_PERSONAJE = {
  O: "#170d08", // contorno del pelo
  H: "#24150e", // pelo oscuro
  h: "#3a2417", // pelo
  l: "#5a3a25", // brillo del pelo
  S: "#f3cdb0", // piel
  s: "#e2ab8c", // piel en sombra
  o: "#a8664f", // contorno de la piel
  N: "#d39a7d", // sombra del cuello
  B: "#2b1a12", // cejas
  E: "#24140d", // ojos
  W: "#ffffff", // brillo de los ojos
  w: "#f6efe8", // blanco del ojo
  c: "#ef9f8a", // cachetes
  M: "#b5604f", // boca
  m: "#cf8a78", // comisuras
};

// Cabeza 28×32: pelo castaño tupido con flequillo hasta las cejas, cara redonda.
// El pelo se dibuja entero (no es simétrico); la cara es la mitad izquierda espejada.
const PELO = [
  "..........OOO...OOOO........",
  "......OOOOhhhOOOhhhhOOO.....",
  "....OOhhhhhhhhhhhhhhhhOO....",
  "...OhhhhhlllllhhhhhhhhhhO...",
  "..OhhhllllhhhhhhhllllhhhhO..",
  "..OhhlhhhhhhhhhhhhhhhlhhhO..",
  ".OHhhhhhhhhhhhhhhhhhhhhhhhO.",
  ".OHhhhhhhhhhhhhhhhhhhhhhhhO.",
  "OHhhhhhhhhhhhhhhhhhhhhhhhhHO",
  "OHhhhhhHhhhhhhHhhhhhhhHhhhHO",
  "OHhhhhHhhhhhhHhhhhhhhHhhhhHO",
  "OHhhhHhhhhhHhhhhhHhhHhhhhhHO",
  "OHhhHhhhhHhhhhhHhhhHhhhhhhHO",
  "OHhHShhhHShhhHShhhHShhhShhHO",
  "OHhSSShhSSShhSSShSSSSShSSShO",
];

const MITAD_CARA = [
  "OHhSSSSSSSSSSS",
  "oHSSSSBBBBSSSS",
  "osSSSSSSSSSSSS",
  "osSSSSSwEESSSS",
  "osSSSSSEEESSSS",
  "ooSSSSSSSSSSSS",
  ".oSSScccSSSSSs",
  ".oSSSSSSSSSSSS",
  ".oSSSSSSSSSSmS",
  "..oSSSSSSSSSSM",
  "..osSSSSSSSSSS",
  "...osSSSSSSSSS",
  "....oosSSSSSSS",
  "......oossssss",
  "........oooooo",
  "..........oNNN",
  "..........oSSS",
];

const FILA_CARA = PELO.length;
const CABEZA = [...PELO, ...parchear(espejar(MITAD_CARA), [[20, 3, "E"], [18, 3, "w"], [19, 3, "E"]])];
// Ojos cerrados: una línea donde estaban los ojos.
const OJOS = [7, 8, 9, 18, 19, 20];
const CABEZA_PARPADEO = parchear(CABEZA, [
  ...OJOS.map((x) => [x, FILA_CARA + 3, "S"]),
  ...OJOS.map((x) => [x, FILA_CARA + 4, "E"]),
]);

export function spritesPersonaje() {
  return {
    cabeza: crearSprite(CABEZA, PALETA_PERSONAJE),
    parpadeo: crearSprite(CABEZA_PARPADEO, PALETA_PERSONAJE),
  };
}

// Sobre cerrado 20×14 con sello rojo.
const SOBRE = [
  "oooooooooooooooooooo",
  "owssssssssssssssssso",
  "owwssssssssssssssswo",
  "owwwssssssssssssswwo",
  "owwwwssssssssssswwwo",
  "owwwwwsssssssssswwwo",
  "owwwwwwsssssssswwwwo",
  "owwwwwwwssrRsswwwwwo",
  "owwwwwwwwrrrRwwwwwwo",
  "owwwwwwwwRrrRwwwwwwo",
  "owwwwwwwwwRRwwwwwwwo",
  "owwwwwwwwwwwwwwwwwwo",
  "owwwwwwwwwwwwwwwwwwo",
  "oooooooooooooooooooo",
];
export const PALETA_SOBRE = { o: "#6b4a3a", w: "#f4ead5", s: "#e0d1b2", r: "#d0423a", R: "#8e2a20" };

export function spriteSobre() {
  return crearSprite(SOBRE, PALETA_SOBRE);
}

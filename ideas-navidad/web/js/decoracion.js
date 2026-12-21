// Decoración de la página: guirnalda de luces, cielo con estrellas e íconos pixel art.
import { crearEtiquetas, rectangulo, poligono, elipse, sombrear, lienzo, detalle } from "./dibujo.js";
import { px, rect } from "./pixel.js";

const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Guirnalda de lamparitas de colores que titilan, de lado a lado. */
export function guirnalda(canvas) {
  const ESC = 3;
  const ctx = canvas.getContext("2d");
  const colores = [
    ["#ff5a4e", "#8e2a20"],
    ["#ffd84d", "#8a6a10"],
    ["#5fd38a", "#1f6a3a"],
    ["#6ab8ff", "#1f4a8a"],
    ["#ff8ad8", "#8a2a6a"],
  ];
  let ancho = 0;
  const medir = () => {
    ancho = Math.ceil(innerWidth / ESC);
    canvas.width = ancho;
    canvas.height = 14;
    canvas.style.width = `${ancho * ESC}px`;
    canvas.style.height = `${14 * ESC}px`;
  };
  medir();
  addEventListener("resize", medir);
  const curva = (x) => 3 + Math.round(Math.sin((x / 34) * Math.PI) ** 2 * 4);
  function dibujar(t) {
    ctx.clearRect(0, 0, ancho, 14);
    for (let x = 0; x < ancho; x++) px(ctx, x, curva(x), "#2c4a2a");
    for (let i = 0, x = 8; x < ancho; i++, x += 12) {
      const y = curva(x) + 1;
      const [luz, apagada] = colores[i % colores.length];
      const prendida = quieto() || (Math.floor(t / 700) + i) % 3 !== 0;
      rect(ctx, x - 1, y, 3, 1, "#556");
      rect(ctx, x - 1, y + 1, 3, 3, prendida ? luz : apagada);
      px(ctx, x, y + 4, prendida ? luz : apagada);
      if (prendida) px(ctx, x - 1, y + 1, "#ffffff");
    }
    requestAnimationFrame(dibujar);
  }
  requestAnimationFrame(dibujar);
}

/** Cielo de fondo con estrellas que titilan, detrás de toda la página. */
export function cieloDeFondo(canvas) {
  const ESC = 4;
  const ctx = canvas.getContext("2d");
  let estrellas = [];
  const medir = () => {
    canvas.width = Math.ceil(innerWidth / ESC);
    canvas.height = Math.ceil(innerHeight / ESC);
    estrellas = Array.from({ length: Math.round((canvas.width * canvas.height) / 90) }, () => ({
      x: Math.floor(Math.random() * canvas.width),
      y: Math.floor(Math.random() * canvas.height),
      fase: Math.random() * 6.3,
      vel: 0.3 + Math.random(),
      grande: Math.random() < 0.08,
    }));
  };
  medir();
  addEventListener("resize", medir);
  function dibujar(t) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const e of estrellas) {
      const v = quieto() ? 1 : Math.sin((t / 1000) * e.vel + e.fase);
      if (v < -0.2) continue;
      const color = v > 0.6 ? "#fff3c4" : "#5a5590";
      px(ctx, e.x, e.y, color);
      if (e.grande && v > 0.6) {
        px(ctx, e.x - 1, e.y, "#8a84c0");
        px(ctx, e.x + 1, e.y, "#8a84c0");
        px(ctx, e.x, e.y - 1, "#8a84c0");
        px(ctx, e.x, e.y + 1, "#8a84c0");
      }
    }
    requestAnimationFrame(dibujar);
  }
  requestAnimationFrame(dibujar);
}

const MATS_ICONO = [
  { colores: ["#5a4a3a", "#d8c7a6", "#f4ead5", "#ffffff"] }, // papel
  { colores: ["#3a2a10", "#c9a020", "#ffd84d", "#fff0a0"] }, // lápiz
  { colores: ["#5a1410", "#a3261e", "#d3372b", "#ee6553"] }, // rojo
  { colores: ["#5a3a1c", "#b07a42", "#d49a5a", "#ecc082"] }, // cartón
  { colores: ["#1f4a1f", "#2f8f4e", "#3aa95c", "#7fe0a0"] }, // verde
  { colores: ["#3a2a2a", "#e0a0a0", "#ffc0c0", "#ffe0e0"], sinBrillo: true }, // goma
];

/** Íconos de 24×24 para los pasos: "hoja", "sobre" y "caja". */
export function icono(nombre) {
  const L = crearEtiquetas(24, 24);
  if (nombre === "hoja") {
    rectangulo(L, 0, 3, 2, 15, 20, 1);
    poligono(L, 1, [[13, 16], [20, 4], [23, 6], [16, 18], [13, 19]], 2);
    poligono(L, 5, [[19, 3], [21, 1], [24, 3], [22, 5]], 3);
  } else if (nombre === "sobre") {
    rectangulo(L, 0, 1, 5, 22, 15, 1);
    poligono(L, 0, [[1, 5], [23, 5], [12, 14]], 2);
    elipse(L, 2, 12, 13, 3.2, 3.2, 3);
  } else {
    // regalo: caja roja con cinta dorada y moño
    poligono(L, 2, [[3, 10], [21, 10], [21, 23], [3, 23]], 1);
    rectangulo(L, 1, 10, 10, 4, 13, 2);
    rectangulo(L, 2, 1, 6, 22, 5, 3);
    rectangulo(L, 1, 10, 6, 4, 5, 4);
    elipse(L, 1, 8, 4, 3.5, 2.5, 5);
    elipse(L, 1, 16, 4, 3.5, 2.5, 6);
  }
  const c = sombrear(L, MATS_ICONO, lienzo(24, 24));
  if (nombre === "hoja") detalle(c, 6, 6, ["xxxxxx", "", "xxxx", "", "xxxxx", "", "xxx"], { x: "#5a6aa8" });
  return c;
}

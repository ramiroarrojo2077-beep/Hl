// La escena de costado: habitación de noche, ventana con luna y casas, el personaje sentado
// tipeando en la notebook sobre el escritorio, y atrás la caja de cartón donde caen las ideas.
import { crearEtiquetas, rectangulo, poligono, elipse, sombrear, lienzo, rellenarPoligono } from "./dibujo.js";
import { dibujarPersonaje } from "./personaje.js";
import { dibujarMascota } from "./mascota.js";
import { rect, px, textoMini, anchoMini } from "./pixel.js";
import { spriteSobre } from "./sprites.js";

export const ANCHO = 256;
export const ALTO = 192;

const PISO = 156;
const VENTANA = { x: 92, y: 18, w: 104, h: 76 };
const PJ = { x: 70, y: PISO - 107 };
const MESA = { x: 128, y: 110, w: 120 };
// Boca de la caja (donde entran los sobres) y su frente.
export const CAJA = { x: 12, y: 116, w: 46, h: 40, fondo: 8 };
export const BOCA_CAJA = { x: CAJA.x + 26, y: CAJA.y - 6 };
// Pantalla vista de tres cuartos: cuatro esquinas.
const PANTALLA = [[156, 106], [172, 108], [179, 76], [164, 72]];
// Segunda notebook (la del muñequito de Claude Code), con la pantalla mirando a la derecha.
const PANTALLA2 = [[208, 107], [194, 109], [188, 86], [201, 83]];
const MASCOTA = { x: 209, y: MESA.y - 22 };

const COLOR = {
  pared: "#262245",
  paredRaya: "#2a264c",
  paredPunto: "#353060",
  paredMoldura: "#2f2a55",
  zocalo: "#18142f",
  zocaloLuz: "#221d40",
  piso: ["#3f2b27", "#372522", "#47302b"],
  pisoJunta: "#271a17",
  pisoLuz: "#523831",
  pisoVeta: "#33231f",
  cielo: ["#0b1033", "#0e153c", "#121b46", "#172251", "#1c2a5c", "#223267", "#293b72"],
  estrella: "#fff8d8",
  estrellaTenue: "#9aa6d6",
  luna: ["#fffbe6", "#f4e9b8", "#d9cb92"],
  halo: "#33427a",
  casaPared: ["#1b2350", "#202a5c"],
  casaTecho: ["#3a2a5a", "#2d3566", "#4a2a4a"],
  casaVentana: ["#ffd877", "#ffb85a"],
  arbol: "#14203f",
  pantalla: "#1b2c5a",
  pantallaLuz: "#2c4a8a",
  codigo: ["#7fe0a0", "#ffd877", "#9fd0ff", "#ff9ab0", "#c9b6ff"],
};

const MATS = {
  madera: { colores: ["#3a2116", "#7a4a2c", "#9c6339", "#c4844f"] },
  maderaOscura: { colores: ["#26150e", "#55311f", "#734428", "#935a35"] },
  marco: { colores: ["#2a1810", "#6a4029", "#8a5636", "#b0764a"] },
  carton: { colores: ["#5a3a1c", "#b07a42", "#d49a5a", "#ecc082"] },
  cartonLado: { colores: ["#4a2f16", "#8f6033", "#a97542", "#c08a52"], sinBrillo: true },
  interior: { colores: ["#21140a", "#2e1d0f", "#3a2614", "#4a3119"], sinBrillo: true },
  tapa: { colores: ["#23252f", "#7f8497", "#a9aebf", "#d6dae6"] },
  base: { colores: ["#23252f", "#8a8fa2", "#b4b9c9", "#e1e4ee"] },
  cinta: { colores: ["#7a5a2a", "#c9a466", "#e6c690", "#f6e0b4"], sinBrillo: true },
  candado: { colores: ["#5a3d10", "#b8861c", "#e0b040", "#ffe08a"] },
};

function generador(semilla) {
  let s = semilla;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

/** Dibuja un conjunto de figuras con el motor de sombreado y devuelve el canvas. */
function figuras(ancho, alto, mats, dibujar) {
  const lista = Object.values(mats);
  const idx = Object.fromEntries(Object.keys(mats).map((k, i) => [k, i]));
  const L = crearEtiquetas(ancho, alto);
  dibujar(L, idx);
  return sombrear(L, lista, lienzo(ancho, alto));
}

function cuarto() {
  const c = lienzo(ANCHO, ALTO);
  const ctx = c.getContext("2d");
  // pared con papel rayado
  rect(ctx, 0, 0, ANCHO, PISO, COLOR.pared);
  for (let x = 0; x < ANCHO; x += 12) rect(ctx, x, 0, 6, PISO - 4, COLOR.paredRaya);
  for (let y = 8; y < PISO - 8; y += 16)
    for (let x = (y / 16) % 2 ? 9 : 3; x < ANCHO; x += 12) px(ctx, x, y, COLOR.paredPunto);
  // moldura a media altura
  rect(ctx, 0, 100, ANCHO, 2, COLOR.paredMoldura);
  rect(ctx, 0, 102, ANCHO, 1, COLOR.zocalo);
  // zócalo
  rect(ctx, 0, PISO - 6, ANCHO, 6, COLOR.zocalo);
  rect(ctx, 0, PISO - 6, ANCHO, 1, COLOR.zocaloLuz);
  // piso de tablas
  for (let y = PISO, fila = 0; y < ALTO; y += 7, fila++) {
    rect(ctx, 0, y, ANCHO, 7, COLOR.piso[fila % 3]);
    rect(ctx, 0, y, ANCHO, 1, COLOR.pisoLuz);
    rect(ctx, 0, y + 6, ANCHO, 1, COLOR.pisoJunta);
    for (let x = (fila * 37) % 60; x < ANCHO; x += 60) rect(ctx, x, y, 1, 7, COLOR.pisoJunta);
    for (let x = (fila * 23) % 41 + 8; x < ANCHO; x += 41) rect(ctx, x, y + 3, 9, 1, COLOR.pisoVeta);
  }
  // hueco de la ventana (transparente, atrás se dibuja el cielo)
  ctx.clearRect(VENTANA.x, VENTANA.y, VENTANA.w, VENTANA.h);

  // marco de la ventana, cruz y alféizar
  const marco = figuras(ANCHO, ALTO, { marco: MATS.marco }, (L, m) => {
    const { x, y, w, h } = VENTANA;
    rectangulo(L, m.marco, x - 6, y - 6, w + 12, 6, 1);
    rectangulo(L, m.marco, x - 6, y + h, w + 12, 6, 2);
    rectangulo(L, m.marco, x - 6, y, 6, h, 3);
    rectangulo(L, m.marco, x + w, y, 6, h, 4);
    rectangulo(L, m.marco, x + w / 2 - 2, y, 4, h, 5);
    rectangulo(L, m.marco, x, y + 34, w, 4, 6);
    rectangulo(L, m.marco, x - 12, y + h + 6, w + 24, 5, 7);
  });
  ctx.drawImage(marco, 0, 0);
  // tirador y bisagras del marco
  rect(ctx, VENTANA.x + VENTANA.w / 2 - 1, VENTANA.y + 30, 2, 2, "#d8b04a");
  // sombra suave bajo el alféizar
  rect(ctx, VENTANA.x - 12, VENTANA.y + VENTANA.h + 11, VENTANA.w + 24, 2, "rgba(0,0,0,0.25)");
  return c;
}

function silla() {
  return figuras(ANCHO, ALTO, { m: MATS.maderaOscura }, (L, k) => {
    rectangulo(L, k.m, 90, 132, 4, PISO - 132, 1); // pata trasera
    rectangulo(L, k.m, 120, 132, 4, PISO - 132, 2); // pata delantera
    rectangulo(L, k.m, 86, 90, 6, 44, 3); // respaldo
    rectangulo(L, k.m, 84, 96, 10, 4, 4);
    rectangulo(L, k.m, 84, 112, 10, 4, 5);
    rectangulo(L, k.m, 86, 128, 40, 5, 6); // asiento
  });
}

function escritorio() {
  return figuras(ANCHO, ALTO, { madera: MATS.madera, mOsc: MATS.maderaOscura }, (L, k) => {
    rectangulo(L, k.mOsc, MESA.x + 4, MESA.y + 6, 5, PISO - MESA.y - 6, 1);
    rectangulo(L, k.mOsc, MESA.x + MESA.w - 10, MESA.y + 6, 5, PISO - MESA.y - 6, 2);
    rectangulo(L, k.madera, MESA.x, MESA.y, MESA.w, 6, 3);
    // cajonera del lado de la pared
    rectangulo(L, k.madera, MESA.x + 70, MESA.y + 6, 38, 15, 5);
    rectangulo(L, k.madera, MESA.x + 70, MESA.y + 21, 38, 15, 6);
  });
}

function detallesEscritorio(c) {
  const ctx = c.getContext("2d");
  for (const [x, w] of [[MESA.x + 8, 18], [MESA.x + 40, 12], [MESA.x + 86, 22]]) rect(ctx, x, MESA.y + 3, w, 1, "#86532f");
  for (const y of [MESA.y + 13, MESA.y + 28]) {
    rect(ctx, MESA.x + 85, y, 8, 2, "#d8b04a");
    rect(ctx, MESA.x + 85, y + 1, 8, 1, "#8a6420");
  }
  return c;
}

function notebookClaude() {
  return figuras(ANCHO, ALTO, { base: MATS.base, tapa: MATS.tapa }, (L, k) => {
    poligono(L, k.tapa, [[187, 85], [184, 86], [190, 110], [194, 110]], 1); // dorso de la tapa
    poligono(L, k.base, [[192, 106], [214, 106], [216, 110], [190, 110]], 2);
  });
}

function notebook() {
  return figuras(ANCHO, ALTO, { base: MATS.base, tapa: MATS.tapa }, (L, k) => {
    poligono(L, k.tapa, [[178, 74], [182, 75], [176, 109], [171, 109]], 1); // dorso de la tapa
    poligono(L, k.base, [[134, 105], [174, 105], [176, 110], [132, 110]], 2);
  });
}

function cajaAtras() {
  const { x, y, w, h, fondo } = CAJA;
  return figuras(ANCHO, ALTO, { carton: MATS.carton, lado: MATS.cartonLado, interior: MATS.interior }, (L, k) => {
    poligono(L, k.carton, [[x + 4, y - fondo], [x + w + fondo, y - fondo], [x + w + fondo + 4, y - fondo - 9], [x + 8, y - fondo - 9]], 1); // solapa de atrás
    poligono(L, k.interior, [[x, y], [x + fondo, y - fondo], [x + w + fondo, y - fondo], [x + w, y]], 2);
  });
}

function cajaAdelante(cerrada) {
  const { x, y, w, h, fondo } = CAJA;
  return figuras(ANCHO, ALTO, { carton: MATS.carton, lado: MATS.cartonLado, cinta: MATS.cinta, candado: MATS.candado }, (L, k) => {
    poligono(L, k.lado, [[x + w, y], [x + w + fondo, y - fondo], [x + w + fondo, y + h - fondo], [x + w, y + h]], 1);
    rectangulo(L, k.carton, x, y, w, h, 2);
    if (cerrada) {
      poligono(L, k.carton, [[x, y], [x + fondo, y - fondo], [x + w + fondo, y - fondo], [x + w, y]], 3);
      rectangulo(L, k.cinta, x + w / 2 - 3, y - 4, 6, 10, 4);
      rectangulo(L, k.candado, x + w / 2 - 4, y + 1, 8, 7, 5);
    } else {
      poligono(L, k.carton, [[x, y], [x + fondo, y - fondo], [x - 4, y - 14], [x - 10, y - 4]], 3); // solapa izquierda
      poligono(L, k.lado, [[x, y], [x + w, y], [x + w - 4, y + 7], [x + 3, y + 7]], 4); // solapa de adelante doblada
    }
  });
}

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
/** Bandas planas de luz con un borde de tablero de ajedrez entre banda y banda. */
function banda(valor, paso, x, y) {
  const f = valor / paso;
  const base = Math.floor(f);
  const resto = f - base;
  if (resto > 0.7) return (base + 1) * paso;
  if (resto > 0.45 && (x + y) % 2 === 0) return (base + 1) * paso;
  return base * paso;
}
const dentroPoligono = (x, y, puntos) => {
  let dentro = false;
  for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
    const [xi, yi] = puntos[i], [xj, yj] = puntos[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
};
const RAYO_LUNA = [[112, 94], [188, 94], [150, ALTO], [52, ALTO]];

/** Cuánta luz llega a cada píxel (0 = oscuro, 1 = iluminado). */
function luzEn(x, y) {
  const fuente = (cx, cy, r, k) => Math.max(0, k * (1 - Math.hypot((x - cx) * 0.9, y - cy) / r));
  let l = Math.max(
    fuente(160, 90, 80, 1),
    fuente(116, 76, 30, 1.25), // cara iluminada por la pantalla
    fuente(208, 100, 40, 0.85),
    fuente(30, 136, 30, 0.3),
  );
  const { x: vx, y: vy, w, h } = VENTANA;
  if (x >= vx && x < vx + w && y >= vy && y < vy + h) l = Math.max(l, 0.8);
  if (dentroPoligono(x + 0.5, y + 0.5, RAYO_LUNA)) l = Math.max(l, 0.38);
  return Math.min(1, l);
}

/** Capa de oscuridad con tramado de píxeles (como en los juegos de bolsillo). */
function mapaOscuridad() {
  const c = lienzo(ANCHO, ALTO);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(ANCHO, ALTO);
  for (let y = 0; y < ALTO; y++) {
    for (let x = 0; x < ANCHO; x++) {
      const a = 0.66 * (1 - luzEn(x, y));
      const nivel = banda(a, 0.13, x, y);
      const k = (y * ANCHO + x) * 4;
      img.data[k] = 6;
      img.data[k + 1] = 4;
      img.data[k + 2] = 22;
      img.data[k + 3] = Math.round(Math.min(0.66, nivel) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Resplandor de color de las pantallas, para sumar con modo "screen". */
function mapaResplandor() {
  const c = lienzo(ANCHO, ALTO);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(ANCHO, ALTO);
  const fuentes = [
    { x: 150, y: 86, r: 48, color: [90, 150, 255], k: 0.32 },
    { x: 206, y: 98, r: 24, color: [255, 160, 110], k: 0.22 },
  ];
  for (let y = 0; y < ALTO; y++) {
    for (let x = 0; x < ANCHO; x++) {
      let mejor = null, a = 0;
      for (const f of fuentes) {
        const v = f.k * (1 - Math.hypot(x - f.x, y - f.y) / f.r);
        if (v > a) (a = v), (mejor = f);
      }
      if (!mejor) continue;
      const nivel = banda(a, 0.08, x, y);
      if (nivel <= 0) continue;
      const k = (y * ANCHO + x) * 4;
      img.data[k] = mejor.color[0];
      img.data[k + 1] = mejor.color[1];
      img.data[k + 2] = mejor.color[2];
      img.data[k + 3] = Math.round(nivel * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export function crearEscena(canvas, opciones = {}) {
  canvas.width = ANCHO;
  canvas.height = ALTO;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;

  const fondoCuarto = cuarto();
  const capaSilla = silla();
  const capaMesa = detallesEscritorio(escritorio());
  const capaNotebook = notebook();
  const capaNotebook2 = notebookClaude();
  const mascota = [
    [dibujarMascota({ golpe: 0 }), dibujarMascota({ golpe: 1 })],
    [dibujarMascota({ golpe: 0, ojos: false }), dibujarMascota({ golpe: 1, ojos: false })],
  ];
  const oscuridad = mapaOscuridad();
  const resplandor = mapaResplandor();
  const capaCajaAtras = cajaAtras();
  const capaCajaAbierta = cajaAdelante(false);
  const capaCajaCerrada = cajaAdelante(true);
  const pj = [
    [dibujarPersonaje({ golpe: 0 }), dibujarPersonaje({ golpe: 1 })],
    [dibujarPersonaje({ golpe: 0, ojos: false }), dibujarPersonaje({ golpe: 1, ojos: false })],
  ];
  const sobre = spriteSobre();

  const azar = generador(11);
  const estrellas = Array.from({ length: 30 }, () => ({
    x: VENTANA.x + 1 + Math.floor(azar() * (VENTANA.w - 2)),
    y: VENTANA.y + 1 + Math.floor(azar() * 40),
    fase: azar() * Math.PI * 2,
    vel: 0.5 + azar() * 1.5,
    grande: azar() < 0.15,
  }));
  const lineasCodigo = Array.from({ length: 40 }, () => ({
    sangria: Math.floor(azar() * 3),
    largo: 2 + Math.floor(azar() * 4),
    color: COLOR.codigo[Math.floor(azar() * COLOR.codigo.length)],
  }));
  const glifos = ["{", "}", "<", ">", "/", ";", "(", ")", "=", "+"];
  const particulas = [];
  let proximaParticula = 0;
  let proximoParpadeo = 2200;
  let finParpadeo = 0;
  let sacudidaHasta = 0;

  const estado = {
    cantidad: 0,
    candado: Boolean(opciones.candado),
    cajaAbierta: false,
    tipeando: true,
    capas: [],
  };

  function cielo(t) {
    const { x, y, w, h } = VENTANA;
    const franja = Math.ceil(h / COLOR.cielo.length);
    COLOR.cielo.forEach((c, i) => rect(ctx, x, y + i * franja, w, Math.min(franja, h - i * franja), c));
    for (const e of estrellas) {
      const v = Math.sin((t / 1000) * e.vel + e.fase);
      if (v < -0.4) continue;
      const color = v > 0.5 ? COLOR.estrella : COLOR.estrellaTenue;
      px(ctx, e.x, e.y, color);
      if (e.grande && v > 0.5) {
        px(ctx, e.x - 1, e.y, COLOR.estrellaTenue);
        px(ctx, e.x + 1, e.y, COLOR.estrellaTenue);
        px(ctx, e.x, e.y - 1, COLOR.estrellaTenue);
        px(ctx, e.x, e.y + 1, COLOR.estrellaTenue);
      }
    }
    // luna llena con halo y cráteres
    const lx = 172, ly = 34;
    for (let dy = -16; dy <= 16; dy++) {
      for (let dx = -16; dx <= 16; dx++) {
        const d = Math.hypot(dx + 0.5, dy + 0.5);
        if (d <= 10) {
          const borde = dx + dy > 7 ? 1 : 0;
          px(ctx, lx + dx, ly + dy, COLOR.luna[borde]);
        } else if (d <= 14 && (dx + dy) % 2 === 0) px(ctx, lx + dx, ly + dy, COLOR.halo);
      }
    }
    for (const [cx, cy, r] of [[-4, -3, 2.2], [3, 2, 3], [4, -5, 1.4], [-3, 5, 1.6], [-6, 1, 1]]) {
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -4; dx <= 4; dx++)
          if (Math.hypot(dx, dy) <= r) px(ctx, lx + cx + dx, ly + cy + dy, COLOR.luna[2]);
    }
    // barrio: casas con techos y ventanas encendidas
    const base = y + h;
    const casas = [
      [x - 4, 26, 24, 0], [x + 20, 34, 18, 1], [x + 38, 22, 26, 2],
      [x + 64, 30, 20, 0], [x + 84, 24, 24, 1],
    ];
    casas.forEach(([cx, alto, ancho, tipo], i) => {
      const top = base - alto;
      rect(ctx, cx, top, ancho, alto, COLOR.casaPared[i % 2]);
      const mitad = ancho / 2;
      for (let k = 0; k <= mitad + 2; k++) {
        const yy = top - Math.round((mitad + 2 - k) * 0.6);
        rect(ctx, cx - 2 + k, yy, 1, top - yy + 2, COLOR.casaTecho[tipo]);
        rect(ctx, cx + ancho + 1 - k, yy, 1, top - yy + 2, COLOR.casaTecho[tipo]);
      }
      if (i === 2) rect(ctx, cx + ancho - 7, top - 13, 4, 8, COLOR.casaTecho[tipo]);
      for (let vy = top + 5; vy < base - 6; vy += 9) {
        for (let vx = cx + 4; vx < cx + ancho - 5; vx += 8) {
          const prendida = Math.sin(t / 5000 + vx * 0.37 + vy) > -0.6;
          if (prendida) {
            rect(ctx, vx, vy, 4, 4, COLOR.casaVentana[(vx + vy) % 2]);
            rect(ctx, vx + 2, vy, 1, 4, "#c98a3a");
          }
        }
      }
    });
    // un árbol oscuro
    elipseLlena(x + 60, base - 22, 7, 9, COLOR.arbol);
  }

  function elipseLlena(cx, cy, rx, ry, color) {
    for (let dy = -ry; dy <= ry; dy++)
      for (let dx = -rx; dx <= rx; dx++)
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) px(ctx, cx + dx, cy + dy, color);
  }

  function pantalla(t, enRafaga) {
    // bisel y pantalla iluminada con código que va bajando
    rellenarPoligono(ctx, PANTALLA, "#121422");
    const adentro = [[158.5, 103.5], [170.5, 105], [176.5, 77], [165.5, 74.5]];
    rellenarPoligono(ctx, adentro, COLOR.pantalla);
    const desplaz = enRafaga ? Math.floor(t / 240) : Math.floor(t / 2000);
    for (let fila = 0; fila < 13; fila++) {
      const l = lineasCodigo[(fila + desplaz) % lineasCodigo.length];
      const yy = 78 + fila * 2;
      // el borde izquierdo de la pantalla va de (166,75) a (159,103)
      const xBase = Math.round(166 - ((yy - 75) * 7) / 28) + 1;
      for (let k = 0; k < l.largo; k++) px(ctx, xBase + l.sangria + k, yy, l.color);
    }
    // cursor que titila
    if (Math.floor(t / 400) % 2) rect(ctx, 161, 101, 2, 1, "#ffffff");
    // teclas de la base
    for (let k = 0; k < 7; k++) rect(ctx, 138 + k * 5, 106, 3, 1, "#8a8fa2");
  }

  function pantallaClaude(t) {
    rellenarPoligono(ctx, PANTALLA2, "#121422");
    rellenarPoligono(ctx, [[206.5, 105], [195.5, 107], [190, 87.5], [199.5, 85]], "#1f1a17");
    // logo ✻ arriba y líneas de la terminal que van apareciendo
    const lx = 193, ly = 89;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]) px(ctx, lx + dx, ly + dy, "#d97757");
    const visibles = Math.floor(t / 350) % 9;
    for (let fila = 0; fila < 7; fila++) {
      const yy = 93 + fila * 2;
      const xl = Math.round(190 + ((yy - 87.5) * 5.5) / 19.5) + 1;
      const xr = Math.round(199.5 + ((yy - 85) * 7) / 20) - 1;
      if (fila > visibles) break;
      const largo = Math.max(2, Math.min(xr - xl, 3 + ((fila * 5) % 7)));
      rect(ctx, xl, yy, largo, 1, fila % 3 === 0 ? "#d97757" : "#e8e2d9");
    }
    if (Math.floor(t / 450) % 2) rect(ctx, Math.round(190 + ((107 - 2 - 87.5) * 5.5) / 19.5) + 1, 105, 2, 1, "#e8e2d9");
  }

  function codigoFlotante(t, enRafaga) {
    if (enRafaga && t > proximaParticula) {
      proximaParticula = t + 300 + Math.random() * 350;
      particulas.push({ g: glifos[Math.floor(Math.random() * glifos.length)], x: 166 + Math.random() * 10, y: 68, nace: t });
    }
    for (let i = particulas.length - 1; i >= 0; i--) {
      const p = particulas[i];
      const vida = (t - p.nace) / 1600;
      if (vida >= 1) {
        particulas.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = 1 - vida;
      textoMini(ctx, p.g, p.x + vida * 14, Math.round(p.y - vida * 22), "#9fe8ff");
      ctx.globalAlpha = 1;
    }
  }

  function caja(t) {
    const dx = t < sacudidaHasta ? Math.round(Math.sin(t / 25) * 1.5) : 0;
    ctx.save();
    ctx.translate(dx, 0);
    // sombra en el piso
    rect(ctx, CAJA.x - 2, CAJA.y + CAJA.h - 1, CAJA.w + CAJA.fondo + 4, 3, "rgba(0,0,0,0.3)");
    const cerrada = estado.candado && !estado.cajaAbierta;
    if (!cerrada) {
      ctx.drawImage(capaCajaAtras, 0, 0);
      const visibles = Math.min(estado.cantidad, 7);
      for (let i = 0; i < visibles; i++) {
        const sx = CAJA.x + 4 + ((i * 9) % (CAJA.w - 14));
        const sy = CAJA.y - CAJA.fondo - 2 - (i % 3) * 2;
        ctx.drawImage(sobre, 0, 0, 20, 9, sx, sy, 20, 9);
      }
    }
    ctx.drawImage(cerrada ? capaCajaCerrada : capaCajaAbierta, 0, 0);
    // cinta de embalar y flechas de "este lado arriba"
    rect(ctx, CAJA.x + CAJA.w - 9, CAJA.y + 4, 1, 6, "#6f4a2a");
    rect(ctx, CAJA.x + CAJA.w - 11, CAJA.y + 6, 5, 1, "#6f4a2a");
    px(ctx, CAJA.x + CAJA.w - 10, CAJA.y + 5, "#6f4a2a");
    px(ctx, CAJA.x + CAJA.w - 8, CAJA.y + 5, "#6f4a2a");
    if (cerrada) {
      px(ctx, CAJA.x + CAJA.w / 2, CAJA.y + 3, "#5a3d10");
      px(ctx, CAJA.x + CAJA.w / 2, CAJA.y + 4, "#5a3d10");
      rect(ctx, CAJA.x + CAJA.w / 2 - 2, CAJA.y - 3, 1, 4, "#8a8fa2");
      rect(ctx, CAJA.x + CAJA.w / 2 + 2, CAJA.y - 3, 1, 4, "#8a8fa2");
      rect(ctx, CAJA.x + CAJA.w / 2 - 2, CAJA.y - 4, 5, 1, "#8a8fa2");
    }
    ctx.restore();
  }

  function etiquetaCaja(t) {
    const dx = t < sacudidaHasta ? Math.round(Math.sin(t / 25) * 1.5) : 0;
    const x = CAJA.x + dx;
    textoMini(ctx, "IDEAS", x + 5, CAJA.y + 12, "#8a6a48");
    const n = String(estado.cantidad);
    rect(ctx, x + 5, CAJA.y + 21, anchoMini(n) + 6, 10, "#b9ab8c");
    rect(ctx, x + 5, CAJA.y + 30, anchoMini(n) + 6, 1, "#8a7e64");
    textoMini(ctx, n, x + 8, CAJA.y + 23, "#2a1d12");
  }

  function dibujar(t) {
    if (t > proximoParpadeo) {
      finParpadeo = t + 150;
      proximoParpadeo = t + 2500 + Math.random() * 3000;
    }
    const enRafaga = estado.tipeando && t % 3400 < 2500;
    const golpe = enRafaga ? Math.floor(t / 120) % 2 : 0;

    cielo(t);
    ctx.drawImage(fondoCuarto, 0, 0);
    caja(t);
    ctx.drawImage(capaMesa, 0, 0);
    ctx.drawImage(capaSilla, 0, 0);
    ctx.drawImage(pj[t < finParpadeo ? 1 : 0][golpe], PJ.x, PJ.y);
    ctx.drawImage(capaNotebook, 0, 0);
    ctx.drawImage(capaNotebook2, 0, 0);
    const golpeMascota = Math.floor((t + 60) / 150) % 2;
    const parpadeoMascota = t % 4100 < 140;
    ctx.drawImage(mascota[parpadeoMascota ? 1 : 0][golpeMascota], MASCOTA.x, MASCOTA.y);
    // la habitación queda a oscuras: solo iluminan las pantallas y la luna
    ctx.drawImage(oscuridad, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = enRafaga ? 0.9 + 0.1 * Math.sin(t / 90) : 0.85;
    ctx.drawImage(resplandor, 0, 0);
    ctx.restore();
    pantalla(t, enRafaga);
    pantallaClaude(t);
    etiquetaCaja(t);
    codigoFlotante(t, enRafaga);
    for (const capa of estado.capas) capa(ctx, t);
  }

  return {
    ctx,
    estado,
    dibujar,
    sacudirCaja(t) {
      sacudidaHasta = t + 450;
    },
  };
}

/** Escala entera si entra al menos ×2; si no, ocupa el ancho disponible. */
export function ajustarEscala(canvas, calcularDisponible) {
  const ajustar = () => {
    const { ancho, alto } = calcularDisponible();
    const ajuste = Math.min(ancho / ANCHO, alto / ALTO);
    const escala = ajuste >= 2 ? Math.floor(ajuste) : Math.max(1, ancho / ANCHO);
    canvas.style.width = `${Math.round(ANCHO * escala)}px`;
    canvas.style.height = `${Math.round(ALTO * escala)}px`;
    return escala;
  };
  window.addEventListener("resize", ajustar);
  return ajustar();
}

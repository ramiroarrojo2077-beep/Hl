// Utilidades de pixel art: sprites desde mapas de texto y una fuente mínima de 3×5.

/** Crea un canvas a partir de filas de texto; cada carácter es un color de la paleta ('.' = transparente). */
export function crearSprite(mapa, paleta) {
  const ancho = Math.max(...mapa.map((f) => f.length));
  const c = document.createElement("canvas");
  c.width = ancho;
  c.height = mapa.length;
  const ctx = c.getContext("2d");
  mapa.forEach((fila, y) => {
    [...fila].forEach((ch, x) => {
      const color = paleta[ch];
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return c;
}

/** Completa una mitad izquierda espejándola (ancho final = 2 × mitad). */
export function espejar(mitad) {
  return mitad.map((f) => f + [...f].reverse().join(""));
}

/** Reemplaza píxeles puntuales: [[x, y, ch], ...]. */
export function parchear(mapa, cambios) {
  const filas = mapa.map((f) => [...f]);
  for (const [x, y, ch] of cambios) filas[y][x] = ch;
  return filas.map((f) => f.join(""));
}

export function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

export function px(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

// Fuente 3×5 para números y algunos símbolos de "código".
const GLIFOS = {
  0: ["111", "101", "101", "101", "111"],
  1: ["010", "110", "010", "010", "111"],
  2: ["111", "001", "111", "100", "111"],
  3: ["111", "001", "011", "001", "111"],
  4: ["101", "101", "111", "001", "001"],
  5: ["111", "100", "111", "001", "111"],
  6: ["111", "100", "111", "101", "111"],
  7: ["111", "001", "010", "010", "010"],
  8: ["111", "101", "111", "101", "111"],
  9: ["111", "101", "111", "001", "111"],
  "{": ["011", "010", "110", "010", "011"],
  "}": ["110", "010", "011", "010", "110"],
  "<": ["001", "010", "100", "010", "001"],
  ">": ["100", "010", "001", "010", "100"],
  "/": ["001", "001", "010", "100", "100"],
  ";": ["000", "010", "000", "010", "100"],
  "(": ["010", "100", "100", "100", "010"],
  ")": ["010", "001", "001", "001", "010"],
  "+": ["000", "010", "111", "010", "000"],
  "=": ["000", "111", "000", "111", "000"],
  ":": ["000", "010", "000", "010", "000"],
  " ": ["000", "000", "000", "000", "000"],
  A: ["010", "101", "111", "101", "101"],
  D: ["110", "101", "101", "101", "110"],
  E: ["111", "100", "110", "100", "111"],
  I: ["111", "010", "010", "010", "111"],
  S: ["011", "100", "010", "001", "110"],
};

export function textoMini(ctx, texto, x, y, color) {
  let cx = Math.round(x);
  for (const ch of String(texto)) {
    const g = GLIFOS[ch];
    if (g) {
      g.forEach((fila, gy) => {
        [...fila].forEach((b, gx) => {
          if (b === "1") px(ctx, cx + gx, y + gy, color);
        });
      });
    }
    cx += 4;
  }
}

export function anchoMini(texto) {
  return String(texto).length * 4 - 1;
}

/** Escala entera más grande que entra en el espacio disponible. */
export function escalaEntera(anchoBase, altoBase, anchoDisp, altoDisp) {
  return Math.max(1, Math.floor(Math.min(anchoDisp / anchoBase, altoDisp / altoBase)));
}

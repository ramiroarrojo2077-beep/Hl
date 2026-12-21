// Motor de dibujo estilo "pixel art de juego de bolsillo": se dibujan formas por material
// en un lienzo de etiquetas y después se colorea con contorno, sombra y brillo automáticos.

/**
 * Un material es una rampa de 4 colores: [contorno, sombra, base, brillo].
 * `sinBrillo` evita el brillo (telas mate); `contornoExterior` permite otro color de borde.
 */
export function crearEtiquetas(ancho, alto) {
  return {
    ancho,
    alto,
    mat: new Int16Array(ancho * alto).fill(-1),
    grupo: new Int16Array(ancho * alto).fill(-1),
    orden: new Int32Array(ancho * alto).fill(-1),
    siguiente: 0,
  };
}

function pintar(L, x, y, mat, grupo, orden) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= L.ancho || y >= L.alto) return;
  const i = y * L.ancho + x;
  L.mat[i] = mat;
  L.grupo[i] = grupo;
  L.orden[i] = orden;
}

function nuevoOrden(L, grupo) {
  const orden = L.siguiente++;
  return { orden, grupo: grupo ?? orden };
}

export function elipse(L, mat, cx, cy, rx, ry, grupo) {
  const { orden, grupo: g } = nuevoOrden(L, grupo);
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) pintar(L, x, y, mat, g, orden);
    }
  }
}

export function rectangulo(L, mat, x, y, w, h, grupo) {
  const { orden, grupo: g } = nuevoOrden(L, grupo);
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) pintar(L, xx, yy, mat, g, orden);
}

/** Polígono por centros de píxel (regla par-impar). */
export function poligono(L, mat, puntos, grupo) {
  const { orden, grupo: g } = nuevoOrden(L, grupo);
  const ys = puntos.map((p) => p[1]);
  const xs = puntos.map((p) => p[0]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      const px = x + 0.5, py = y + 0.5;
      let dentro = false;
      for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
        const [xi, yi] = puntos[i], [xj, yj] = puntos[j];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) dentro = !dentro;
      }
      if (dentro) pintar(L, x, y, mat, g, orden);
    }
  }
}

/** Trazo grueso entre dos puntos (para brazos, piernas, patas). */
export function trazo(L, mat, x0, y0, x1, y1, grosor, grupo) {
  const dx = x1 - x0, dy = y1 - y0;
  const largo = Math.hypot(dx, dy) || 1;
  const nx = (-dy / largo) * (grosor / 2), ny = (dx / largo) * (grosor / 2);
  poligono(L, mat, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], grupo);
}

/**
 * Colorea las etiquetas. Reglas, en orden:
 * 1. borde con el vacío → contorno
 * 2. borde con otro material que está detrás → contorno (lo pone el de adelante)
 * 3. borde con otro grupo del mismo material que está detrás → línea interior (sombra)
 * 4. debajo de algo que está adelante (pelo sobre la frente, mesa sobre la pierna) → sombra proyectada
 * 5. cerca del borde inferior derecho → sombra; cerca del superior izquierdo → brillo
 */
export function sombrear(L, materiales, destino) {
  const { ancho, alto, mat, grupo, orden } = L;
  const ctx = destino.getContext("2d");
  const img = ctx.createImageData(ancho, alto);
  const rgb = materiales.map((m) => m.colores.map(hexARgb));

  const en = (x, y) => (x < 0 || y < 0 || x >= ancho || y >= alto ? -1 : y * ancho + x);
  const mismaRegion = (i, j) => j >= 0 && mat[j] === mat[i] && grupo[j] === grupo[i];

  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = y * ancho + x;
      const m = mat[i];
      if (m < 0) continue;
      const def = materiales[m];
      let tono = 2;

      const vecinos = [en(x - 1, y), en(x + 1, y), en(x, y - 1), en(x, y + 1)];
      const tocaVacio = vecinos.some((j) => j < 0 || mat[j] < 0);
      const tocaDetras = vecinos.some((j) => j >= 0 && mat[j] >= 0 && mat[j] !== m && orden[j] < orden[i]);
      const tocaGrupoDetras = vecinos.some(
        (j) => j >= 0 && mat[j] === m && grupo[j] !== grupo[i] && orden[j] < orden[i],
      );

      if (tocaVacio && !def.sinContorno) tono = 0;
      else if (tocaDetras && !def.sinContorno) tono = def.contornoInterior ?? 0;
      else if (tocaGrupoDetras) tono = 1;
      else {
        const arriba = [en(x, y - 1), en(x, y - 2), en(x - 1, y - 1)];
        const proyectada = arriba.some((j) => j >= 0 && mat[j] >= 0 && mat[j] !== m && orden[j] > orden[i]);
        const afueraSombra = [en(x + 1, y + 2), en(x + 2, y + 1), en(x, y + 2)].some((j) => !mismaRegion(i, j));
        const afueraBrillo = [en(x - 2, y - 1), en(x - 1, y - 2)].some((j) => !mismaRegion(i, j));
        if (proyectada || afueraSombra) tono = 1;
        else if (afueraBrillo && !def.sinBrillo) tono = 3;
      }

      const [r, g, b] = rgb[m][tono];
      const k = i * 4;
      img.data[k] = r;
      img.data[k + 1] = g;
      img.data[k + 2] = b;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return destino;
}

export function hexARgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function lienzo(ancho, alto) {
  const c = document.createElement("canvas");
  c.width = ancho;
  c.height = alto;
  return c;
}

/** Píxeles sueltos encima de un canvas ya sombreado: mapa de texto + paleta. */
export function detalle(canvas, x0, y0, mapa, paleta) {
  const ctx = canvas.getContext("2d");
  mapa.forEach((fila, y) => {
    [...fila].forEach((ch, x) => {
      const color = paleta[ch];
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(x0 + x, y0 + y, 1, 1);
    });
  });
}

/** Rellena un polígono directo en un contexto, con bordes de píxel exactos (sin suavizado). */
export function rellenarPoligono(ctx, puntos, color) {
  const ys = puntos.map((p) => p[1]);
  const xs = puntos.map((p) => p[0]);
  ctx.fillStyle = color;
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    let inicio = null;
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)) + 1; x++) {
      const px = x + 0.5, py = y + 0.5;
      let dentro = false;
      for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
        const [xi, yi] = puntos[i], [xj, yj] = puntos[j];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) dentro = !dentro;
      }
      if (dentro && inicio === null) inicio = x;
      if (!dentro && inicio !== null) {
        ctx.fillRect(inicio, y, x - inicio, 1);
        inicio = null;
      }
    }
  }
}

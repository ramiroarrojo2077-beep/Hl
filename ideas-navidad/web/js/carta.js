// Animación de la idea: la hoja se dobla en tres, entra al sobre, se sella, vuela a la caja y cae.
import { rect, px } from "./pixel.js";
import { ANCHO, BOCA_CAJA } from "./escena.js";

const PAPEL = "#f4ead5";
const PAPEL_SOMBRA = "#ddd0b0";
const DORSO = "#e6d8b8";
const BORDE = "#6b4a3a";
const RENGLON = "#c9b48a";
const TINTA = "#5a6aa8";
const SELLO = "#d0423a";
const SELLO_OSC = "#8e2a20";

const CENTRO = { x: Math.round(ANCHO / 2), y: 92 };

function caja(ctx, x, y, w, h, relleno, borde = BORDE) {
  rect(ctx, x, y, w, h, borde);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, relleno);
}

/** Hoja de 36 px de ancho con renglones "escritos" según el largo de la idea. */
function hoja(ctx, x, y, alto, renglones) {
  caja(ctx, x, y, 36, alto, PAPEL);
  rect(ctx, x + 1, y + alto - 2, 34, 1, PAPEL_SOMBRA);
  for (let i = 0; i < renglones && 5 + i * 4 < alto - 4; i++) {
    const largo = i === renglones - 1 ? 12 : 26 - ((i * 7) % 9);
    rect(ctx, x + 4, y + 5 + i * 4, largo, 1, TINTA);
    rect(ctx, x + 4, y + 6 + i * 4, 28, 1, RENGLON);
  }
}

function sobreAbierto(ctx, x, y, solapa) {
  // solapa: 1 = abierta hacia arriba, 0 = cerrada
  const w = 42, h = 26;
  if (solapa > 0) {
    const alto = Math.round(12 * solapa);
    for (let i = 0; i <= w / 2; i++) {
      const hh = Math.round(alto * (1 - i / (w / 2)));
      rect(ctx, x + i, y - hh, 1, hh, i === 0 ? BORDE : DORSO);
      rect(ctx, x + w - 1 - i, y - hh, 1, hh, i === 0 ? BORDE : DORSO);
      px(ctx, x + i, y - hh, BORDE);
      px(ctx, x + w - 1 - i, y - hh, BORDE);
    }
  }
  caja(ctx, x, y, w, h, PAPEL_SOMBRA);
}

function bolsilloSobre(ctx, x, y) {
  const w = 42, h = 26;
  // parte de adelante: dos triángulos laterales y el de abajo
  for (let i = 0; i < 14; i++) {
    rect(ctx, x + 1, y + 1 + i, Math.round(i * 1.4), 1, PAPEL);
    rect(ctx, x + w - 1 - Math.round(i * 1.4), y + 1 + i, Math.round(i * 1.4), 1, PAPEL);
  }
  for (let i = 0; i < 12; i++) {
    const ancho = Math.round((w - 2) * (i / 12));
    rect(ctx, x + Math.round((w - ancho) / 2), y + h - 13 + i, ancho, 1, PAPEL);
  }
  rect(ctx, x, y + h - 1, w, 1, BORDE);
  rect(ctx, x, y, 1, h, BORDE);
  rect(ctx, x + w - 1, y, 1, h, BORDE);
}

function solapaCerrada(ctx, x, y, cierre) {
  // cierre: 0 = recién empieza a bajar, 1 = cerrada
  const w = 42;
  const alto = Math.round(14 * cierre);
  for (let i = 0; i <= w / 2; i++) {
    const hh = Math.max(0, Math.round(alto * (1 - i / (w / 2))));
    rect(ctx, x + i, y, 1, hh, PAPEL);
    rect(ctx, x + w - 1 - i, y, 1, hh, PAPEL);
    if (hh > 0) {
      px(ctx, x + i, y + hh, BORDE);
      px(ctx, x + w - 1 - i, y + hh, BORDE);
    }
  }
  rect(ctx, x, y, w, 1, BORDE);
}

function sello(ctx, cx, cy, r = 4) {
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const d = Math.hypot(dx, dy);
      if (d <= r) px(ctx, cx + dx, cy + dy, d > r - 1 ? SELLO_OSC : SELLO);
    }
  // corazón chiquito
  px(ctx, cx - 1, cy - 1, "#ffb3a8");
  px(ctx, cx + 1, cy - 1, "#ffb3a8");
  rect(ctx, cx - 1, cy, 3, 1, "#ffb3a8");
  px(ctx, cx, cy + 1, "#ffb3a8");
}

function sobreChico(ctx, x, y) {
  caja(ctx, x, y, 20, 13, PAPEL);
  for (let i = 0; i < 7; i++) {
    px(ctx, x + 1 + i, y + 1 + i, PAPEL_SOMBRA);
    px(ctx, x + 18 - i, y + 1 + i, PAPEL_SOMBRA);
  }
  rect(ctx, x + 9, y + 6, 2, 2, SELLO);
}

function brillitos(ctx, x, y, avance) {
  const r = Math.round(4 + avance * 12);
  const colores = ["#fff3c4", "#ffd877", "#ffffff"];
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * Math.PI * 2 + 0.4;
    const sx = Math.round(x + Math.cos(ang) * r), sy = Math.round(y + Math.sin(ang) * r * 0.7);
    const c = colores[k % 3];
    px(ctx, sx, sy, c);
    if (avance < 0.6) {
      px(ctx, sx - 1, sy, c);
      px(ctx, sx + 1, sy, c);
      px(ctx, sx, sy - 1, c);
      px(ctx, sx, sy + 1, c);
    }
  }
}

const escalones = (v, n) => Math.min(1, Math.floor(v * n) / (n - 1));

/**
 * Corre la animación sobre la escena. `esperarEnvio` es una promesa que se resuelve cuando
 * el servidor guardó la idea: el sobre sellado espera flotando hasta que llegue.
 * Si el envío falla, el sobre se desvanece y la promesa devuelta se rechaza con ese error.
 */
export function animarEnvio(escena, { largoTexto, esperarEnvio, alCaer }) {
  const renglones = Math.max(2, Math.min(8, Math.ceil(largoTexto / 40)));
  const T = { aparece: 250, doblez1: 350, doblez2: 350, entra: 550, cierra: 300, sella: 250 };
  const fases = Object.entries(T);
  const VUELO = 750, CAIDA = 550;

  let inicio = null;
  let listo = false;
  let error = null;
  let inicioVuelo = null;
  esperarEnvio.then(
    () => (listo = true),
    (e) => (error = e),
  );

  return new Promise((resolver, rechazar) => {
    const capa = (ctx, t) => {
      if (inicio === null) inicio = t;
      const e = t - inicio;
      const x = CENTRO.x - 18, y = CENTRO.y - 23;
      const sx = CENTRO.x - 21, sy = CENTRO.y - 2;

      // velo suave para que se lea la animación
      ctx.fillStyle = "rgba(10, 8, 30, 0.25)";
      ctx.fillRect(0, 0, ANCHO, 192);

      let acumulado = 0;
      const fase = fases.find(([, d]) => (acumulado += d) > e);
      const local = fase ? 1 - (acumulado - e) / fase[1] : 1;
      const nombre = fase ? fase[0] : "listo";

      if (nombre === "aparece") {
        const alto = Math.max(4, Math.round(46 * escalones(local, 4)));
        hoja(ctx, x, y + 46 - alto, alto, renglones);
      } else if (nombre === "doblez1") {
        // el tercio de arriba baja: se ve el dorso
        const f = escalones(local, 3);
        const doblado = Math.round(15 * f);
        hoja(ctx, x, y + doblado, 46 - doblado, renglones);
        if (f > 0) caja(ctx, x, y + doblado, 36, Math.round(15 * f), DORSO);
      } else if (nombre === "doblez2") {
        // el tercio de abajo sube y tapa todo
        const sube = Math.round(16 * escalones(local, 3));
        caja(ctx, x, y + 15, 36, 31 - sube, PAPEL);
        caja(ctx, x, y + 15, 36, 16, DORSO);
        if (sube > 0) caja(ctx, x, y + 31 - sube, 36, sube, PAPEL_SOMBRA);
      } else if (nombre === "entra") {
        // aparece el sobre abierto y la carta doblada baja adentro
        const f = escalones(local, 6);
        sobreAbierto(ctx, sx, sy, 1);
        caja(ctx, x + 1, y + 15 + Math.round(f * 10), 34, 16, DORSO);
        bolsilloSobre(ctx, sx, sy);
      } else if (nombre === "cierra") {
        const f = escalones(local, 4);
        sobreAbierto(ctx, sx, sy, 1 - f);
        bolsilloSobre(ctx, sx, sy);
        solapaCerrada(ctx, sx, sy, f);
      } else if (nombre === "sella" || (nombre === "listo" && inicioVuelo === null)) {
        // sobre cerrado esperando que el servidor confirme
        const flota = nombre === "listo" ? Math.round(Math.sin(t / 180) * 1.5) : 0;
        sobreAbierto(ctx, sx, sy + flota, 0);
        bolsilloSobre(ctx, sx, sy + flota);
        solapaCerrada(ctx, sx, sy + flota, 1);
        const r = nombre === "sella" ? Math.max(1, Math.round(6 - escalones(local, 3) * 2)) : 4;
        sello(ctx, sx + 21, sy + 14 + flota, r);
        if (nombre === "listo") {
          if (error) {
            quitar();
            rechazar(error);
            return;
          }
          if (listo) inicioVuelo = t;
        }
      } else if (inicioVuelo !== null) {
        const v = t - inicioVuelo;
        if (v < VUELO) {
          // vuelo en arco hasta la boca de la caja
          const f = v / VUELO;
          const desde = { x: sx + 11, y: sy + 6 };
          const hasta = { x: BOCA_CAJA.x - 10, y: BOCA_CAJA.y - 24 };
          const bx = desde.x + (hasta.x - desde.x) * f;
          const by = desde.y + (hasta.y - desde.y) * f - Math.sin(f * Math.PI) * 30;
          sobreChico(ctx, Math.round(bx), Math.round(by));
        } else if (v < VUELO + CAIDA) {
          const f = (v - VUELO) / CAIDA;
          if (f < 0.45) {
            const yy = BOCA_CAJA.y - 24 + Math.round((f / 0.45) * 18);
            sobreChico(ctx, BOCA_CAJA.x - 10, yy);
          } else {
            if (!capa.cayo) {
              capa.cayo = true;
              escena.sacudirCaja(t);
              alCaer?.();
            }
            brillitos(ctx, BOCA_CAJA.x, BOCA_CAJA.y - 2, (f - 0.45) / 0.55);
          }
        } else {
          quitar();
          resolver();
        }
      }
    };
    const quitar = () => {
      const i = escena.estado.capas.indexOf(capa);
      if (i >= 0) escena.estado.capas.splice(i, 1);
    };
    escena.estado.capas.push(capa);
  });
}

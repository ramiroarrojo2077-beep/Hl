// Kairo: personaje original. Rig 2D en SVG con IK de dos huesos.
// Mira hacia la derecha (hacia BF). Lienzo de FRAME_W x FRAME_H, pies en GROUND_Y.
//
// Estilo "dibujado a mano": línea de grosor variable (más gruesa abajo/derecha,
// como un trazo de pincel), formas con músculos y pliegues, sombreado cel con luz
// desde arriba a la derecha y un leve temblor en los contornos.

const PAD = 100; // margen lateral para que los golpes exagerados no se corten
const PAD_TOP = 70; // margen arriba para el aura
const FRAME_W = 640 + PAD * 2;
const FRAME_H = 820 + PAD_TOP;
const GROUND_Y = 780;

const INK = '#1a1320';
const PAL = {
  skin: '#f4c9a1', skinShade: '#d69a72', skinDeep: '#b97a58', skinLight: '#ffe3c6',
  hair: '#f4f6fb', hairShade: '#b8c1d8', hairDeep: '#8a95b3',
  scarf: '#e3303f', scarfShade: '#9a1527', scarfLight: '#ff6a72',
  jacket: '#26335f', jacketShade: '#161f40', jacketLight: '#3d4f8a', gold: '#f2b950', goldShade: '#b37a22',
  pants: '#2e2c38', pantsShade: '#1c1b24', pantsLight: '#484656',
  wrap: '#f1ebe0', wrapShade: '#c9bca9',
  obi: '#1b1e30', obiShade: '#0f111c',
  shoe: '#4a3328', shoeShade: '#2f2019', eye: '#35c4d8', ki: '#ff3d5a',
};
// Forma "demonio" (Límite Roto gigante): piel de ceniza, pelo negro con puntas
// carmesí, ropa casi negra con ribetes rojos y vendas quemadas.
const PAL_DEMON = {
  skin: '#a395a8', skinShade: '#74657f', skinDeep: '#54465e', skinLight: '#cbbdd0',
  hair: '#2b2230', hairShade: '#170f1a', hairDeep: '#0c070e',
  scarf: '#2a0a14', scarfShade: '#12040a', scarfLight: '#6a1024',
  jacket: '#1a1424', jacketShade: '#0d0a14', jacketLight: '#3b2440', gold: '#d21f3f', goldShade: '#6e0a1e',
  pants: '#17141c', pantsShade: '#0c0a10', pantsLight: '#2c2734',
  wrap: '#6b5a60', wrapShade: '#40333a',
  obi: '#0b0910', obiShade: '#050408',
  shoe: '#231a1e', shoeShade: '#120c0f', eye: '#ff1a3a', ki: '#ff2448',
};
const PAL_BASE = { ...PAL };
let FORM = 'normal';
const demon = () => FORM === 'demon';

// Largo de los huesos: piernas y brazos con proporción real respecto del torso.
const LEG_A = 134, LEG_B = 132, ARM_A = 104, ARM_B = 98;
const LIGHT = [0.55, -0.83]; // dirección hacia la luz (arriba a la derecha)

const deg = (a) => (a * Math.PI) / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const perp = (a) => [-a[1], a[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const lerp = (a, b, t) => a + (b - a) * t;
const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const P = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;

function upVec(lean) { return [Math.sin(deg(lean)), -Math.cos(deg(lean))]; }
function rightVec(lean) { return [Math.cos(deg(lean)), Math.sin(deg(lean))]; }

// Ruido determinista para el temblor de línea. BOIL cambia por frame (línea "viva").
let BOIL = 0;
const REACH_WARN = []; // golpes cuyo puño no alcanza (para detectarlos al renderizar)
function hash(a, b) { const h = Math.sin(a * 127.1 + b * 311.7 + BOIL * 74.7) * 43758.5453; return h - Math.floor(h); }
function wob(pts, amp = 1.1, seed = 0) {
  return pts.map((p, i) => [p[0] + (hash(i + seed * 13, 1) - 0.5) * 2 * amp, p[1] + (hash(i + seed * 13, 2) - 0.5) * 2 * amp]);
}

// IK de dos huesos con vector polar: de las dos soluciones posibles se queda con
// la que deja la articulación del lado de `pole` (dirección en el mundo hacia donde
// apunta el codo/rodilla). Así el codo nunca se dobla al revés.
// `minFrac` limita cuánto se puede plegar (el antebrazo no atraviesa el bíceps).
function ik(root, target, l1, l2, pole, minFrac = 0) {
  let d = sub(target, root);
  let dist = len(d);
  const maxD = (l1 + l2) * 0.995;
  if (dist > maxD) { if (dist > maxD + 2) REACH_WARN.push(Math.round(dist - maxD)); d = mul(d, maxD / dist); dist = maxD; target = add(root, d); }
  const minD = Math.max(Math.abs(l1 - l2) + 1, (l1 + l2) * minFrac);
  if (dist < minD) { d = mul(norm(d), minD); dist = minD; target = add(root, d); }
  const base = Math.atan2(d[1], d[0]);
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const cand = [1, -1].map((b) => add(root, [Math.cos(base + b * a) * l1, Math.sin(base + b * a) * l1]));
  let joint;
  if (typeof pole === 'number') joint = cand[pole > 0 ? 0 : 1];
  else {
    const mid = lerp2(root, target, 0.5);
    joint = dot(sub(cand[0], mid), pole) >= dot(sub(cand[1], mid), pole) ? cand[0] : cand[1];
  }
  return { joint, end: target };
}

// Curva suave cerrada (Catmull-Rom -> Bézier).
function smoothClosed(pts) {
  const n = pts.length;
  let d = `M${P(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = add(p1, mul(sub(p2, p0), 1 / 6));
    const c2 = sub(p2, mul(sub(p3, p1), 1 / 6));
    d += ` C${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return d + ' Z';
}

// Una "pieza" entintada: sombra de tinta desplazada (línea más gruesa abajo/derecha),
// relleno, detalles internos (sombras) y contorno fino encima.
function part(pts, fill, inner = '', opt = {}) {
  const w = opt.w ?? 3.6;
  const d = smoothClosed(opt.noWob ? pts : wob(pts, opt.wob ?? 1.0, opt.seed ?? pts.length));
  const id = `c${Math.floor(hash(pts.length, pts[0][0]) * 1e9)}${Math.floor(pts[0][1] * 10)}`;
  let s = `<path d="${d}" fill="${INK}" transform="translate(${opt.dx ?? 1.8},${opt.dy ?? 2.6})"/>`;
  s += `<path d="${d}" fill="${fill}"/>`;
  if (inner) s += `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
  s += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
  return s;
}

function fillPath(pts, color, extra = '') {
  return `<path d="${smoothClosed(pts)}" fill="${color}" ${extra}/>`;
}

// Trazo con punta afilada (pincel): ancho según perfil w(t).
function taper(pts, wfn, color = INK, extra = '') {
  const n = pts.length;
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const nrm = perp(norm(sub(b, a)));
    const w = wfn(i / (n - 1)) / 2;
    left.push(add(pts[i], mul(nrm, w)));
    right.push(sub(pts[i], mul(nrm, w)));
  }
  return `<path d="${smoothClosed(left.concat(right.reverse()))}" fill="${color}" ${extra}/>`;
}
const belly = (w0, wm, w1) => (t) => (t < 0.5 ? lerp(w0, wm, t * 2) : lerp(wm, w1, (t - 0.5) * 2));
const spike = (w) => (t) => w * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.3;

function quad(a, c, b, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push([(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]);
  }
  return out;
}

// Silueta de un segmento (brazo, pierna) a partir de un perfil de anchos.
// prof: [[t, ancho_izq, ancho_der], ...]. Devuelve puntos del contorno y la cara en sombra.
function segment(a, b, prof, capA = true, capB = true) {
  const dir = norm(sub(b, a)), nrm = perp(dir);
  const L = len(sub(b, a));
  const left = [], right = [];
  for (const [t, wl, wr] of prof) {
    const c = add(a, mul(dir, t * L));
    left.push(add(c, mul(nrm, wl)));
    right.push(sub(c, mul(nrm, wr)));
  }
  const pts = [];
  if (capA) pts.push(sub(a, mul(dir, prof[0][1] * 0.55)));
  pts.push(...left);
  if (capB) pts.push(add(b, mul(dir, prof[prof.length - 1][1] * 0.5)));
  pts.push(...right.reverse());
  // Lado en sombra: el que mira en contra de la luz.
  const shadeLeft = dot(nrm, LIGHT) < 0;
  const side = shadeLeft ? left : right.slice().reverse();
  const inner = prof.map(([t, wl, wr], i) => {
    const c = add(a, mul(dir, t * L));
    const w = shadeLeft ? wl : wr;
    return add(c, mul(nrm, (shadeLeft ? 1 : -1) * w * 0.15));
  });
  const shade = side.concat(inner.reverse());
  return { pts, shade, dir, nrm, left, right: right.slice().reverse() };
}

// ---------------------------------------------------------------------------
// Partes del cuerpo
// ---------------------------------------------------------------------------

function leg(hip, foot, back, seed) {
  const { joint: knee } = ik(hip, foot, LEG_A, LEG_B, back ? 1 : -1);
  const ankle = lerp2(knee, foot, 0.8);
  const pc = back ? PAL.pantsShade : PAL.pants;
  let s = '';
  // Pie (sandalia) primero: queda detrás del bajo del pantalón.
  const f = [foot[0], GROUND_Y - 13];
  s += part([add(f, [-28, -12]), add(f, [6, -20]), add(f, [36, -10]), add(f, [46, 4]), add(f, [30, 11]), add(f, [-26, 10])],
    back ? PAL.shoeShade : PAL.shoe,
    fillPath([add(f, [-30, 2]), add(f, [46, 2]), add(f, [46, 14]), add(f, [-30, 14])], PAL.shoeShade), { seed: seed + 1 });
  // Vendas del tobillo
  const wr = segment(lerp2(knee, foot, 0.68), add(foot, [0, -18]), [[0, 17, 17], [0.5, 15, 15], [1, 14, 14]], false, false);
  let stripes = '';
  for (let i = 0; i < 4; i++) {
    const t = 0.15 + i * 0.24 + (hash(i, seed) - 0.5) * 0.06;
    const c = lerp2(lerp2(knee, foot, 0.68), add(foot, [0, -18]), t);
    stripes += taper([add(c, mul(wr.nrm, 20)), add(add(c, mul(wr.dir, 5)), [0, 0]), add(add(c, mul(wr.nrm, -20)), mul(wr.dir, 9))], spike(2.6), INK, 'opacity="0.55"');
  }
  s += part(wr.pts, back ? PAL.wrapShade : PAL.wrap, fillPath(wr.shade, PAL.wrapShade) + stripes, { seed: seed + 2 });
  // Pantalón: muslo ancho, rodilla, pierna holgada que se recoge en el tobillo.
  const th = segment(hip, knee, [[0, 34, 32], [0.35, 38, 35], [0.75, 33, 31], [1, 29, 28]], true, false);
  const sh = segment(knee, ankle, [[0, 30, 29], [0.4, 33, 32], [0.8, 28, 27], [1, 21, 20]], false, true);
  const pants = th.left.concat([add(knee, mul(th.nrm, 30))], sh.left, [add(ankle, mul(sh.dir, 8))], sh.right.slice().reverse(), [sub(knee, mul(th.nrm, 29))], th.right.slice().reverse(), [sub(hip, mul(th.dir, 16))]);
  let folds = '';
  // Pliegues: curvas de pincel cerca de la rodilla y del tobillo.
  const fk = lerp2(hip, knee, 0.82), fa = lerp2(knee, ankle, 0.82);
  folds += taper(quad(add(fk, mul(th.nrm, 24)), add(fk, mul(th.dir, 12)), add(fk, mul(th.nrm, -8))), spike(3.5), INK, 'opacity="0.7"');
  folds += taper(quad(add(fa, mul(sh.nrm, -22)), add(fa, mul(sh.dir, 8)), add(fa, mul(sh.nrm, 6))), spike(3), INK, 'opacity="0.6"');
  folds += taper(quad(lerp2(hip, knee, 0.3), add(lerp2(hip, knee, 0.5), mul(th.nrm, 10)), lerp2(hip, knee, 0.62)), spike(2.6), INK, 'opacity="0.45"');
  const light = back ? '' : taper(th.left.slice(1, 4).map((p) => add(p, mul(th.nrm, -9))), spike(6), PAL.pantsLight, 'opacity="0.8"');
  const hemA = lerp2(knee, ankle, 0.86), hemB = add(ankle, mul(sh.dir, 6));
  const hem = taper([add(hemA, mul(sh.nrm, 34)), lerp2(hemA, hemB, 0.5), add(hemB, mul(sh.nrm, -34))], (t) => 9, back ? PAL.goldShade : PAL.gold, `stroke="${INK}" stroke-width="2"`);
  s += part(pants, pc, fillPath(th.shade, PAL.pantsShade) + fillPath(sh.shade, PAL.pantsShade) + light + folds + hem, { seed: seed + 3, wob: 1.3 });
  return s;
}

function fist(at, dir, back, flip) {
  // Puño en coordenadas locales: x hacia adelante (dirección del golpe), y lateral.
  const u = dir, v = mul(perp(dir), flip ? -1 : 1);
  const L = (x, y) => add(at, add(mul(u, x), mul(v, y)));
  const skin = back ? PAL.skinShade : PAL.skin;
  const outline = [L(-10, -18), L(6, -23), L(24, -23), L(36, -17), L(41, -6), L(41, 7), L(36, 17), L(24, 22), L(6, 22), L(-10, 17)];
  let inner = fillPath([L(-12, 6), L(44, 6), L(44, 26), L(-12, 26)], PAL.skinShade);
  // Separación de dedos (nudillos)
  for (const y of [-11, -1, 9]) inner += taper([L(25, y), L(33, y + 0.5), L(40, y + 1)], spike(2.8), INK, 'opacity="0.8"');
  // Pulgar cruzando los dedos
  inner += taper([L(4, 19), L(14, 14), L(26, 10), L(31, 7)], (t) => 9 * (1 - t) + 3, PAL.skinShade);
  inner += taper([L(4, 21), L(16, 16), L(28, 12), L(32, 8)], spike(2.6), INK);
  inner += taper([L(18, -18), L(30, -17)], spike(3.5), PAL.skinLight, 'opacity="0.8"');
  return part(outline, skin, inner, { seed: 41 });
}

function arm(shoulder, fistTarget, back, awakened, pole, motion) {
  // El codo no se pliega más allá de ~40° (minFrac) y apunta hacia `pole`.
  const reach = ik(shoulder, fistTarget, ARM_A, ARM_B, pole, 0.36);
  const elbow = reach.joint;
  fistTarget = reach.end; // el puño siempre queda pegado al antebrazo
  const wrist = lerp2(elbow, fistTarget, 0.86);
  let s = '';
  // Brazo superior: deltoides y bíceps.
  const up = segment(shoulder, elbow, [[0, 27, 25], [0.3, 28, 27], [0.55, 26, 24], [1, 19, 18]]);
  let inner = fillPath(up.shade, PAL.skinShade);
  inner += taper(quad(lerp2(shoulder, elbow, 0.25), add(lerp2(shoulder, elbow, 0.38), mul(up.nrm, -10)), lerp2(shoulder, elbow, 0.55)), spike(2.6), INK, 'opacity="0.45"');
  if (!back) inner += taper(up.left.slice(1, 3).map((p) => add(p, mul(up.nrm, -8))), spike(5), PAL.skinLight, 'opacity="0.7"');
  if (awakened) {
    inner += `<g filter="url(#glow)">` + taper([lerp2(shoulder, elbow, 0.15), add(lerp2(shoulder, elbow, 0.45), mul(up.nrm, 6)), lerp2(shoulder, elbow, 0.75)], spike(5), '#ff3d5a') + `</g>`;
  }
  s += part(up.pts, back ? PAL.skinShade : PAL.skin, inner, { seed: back ? 5 : 6 });
  // Antebrazo vendado, más ancho cerca del codo.
  const fo = segment(elbow, wrist, [[0, 21, 20], [0.3, 23, 22], [0.75, 18, 17], [1, 16, 15]]);
  let wraps = fillPath(fo.shade, PAL.wrapShade);
  for (let i = 0; i < 5; i++) {
    const t = 0.1 + i * 0.2 + (hash(i, back ? 3 : 4) - 0.5) * 0.07;
    const c = lerp2(elbow, wrist, t);
    wraps += taper([add(c, mul(fo.nrm, 26)), add(c, mul(fo.dir, 4)), add(add(c, mul(fo.nrm, -26)), mul(fo.dir, 10))], spike(2.6), INK, 'opacity="0.5"');
  }
  wraps += taper([lerp2(elbow, wrist, 0.92), add(lerp2(elbow, wrist, 1.08), mul(fo.nrm, -16))], spike(5), PAL.wrapShade);
  if (demon()) wraps += `<g filter="url(#glow)">` + taper([lerp2(elbow, wrist, 0.1), add(lerp2(elbow, wrist, 0.35), mul(fo.nrm, 8)), add(lerp2(elbow, wrist, 0.6), mul(fo.nrm, -6)), lerp2(elbow, wrist, 0.85)], spike(3.4), PAL.ki) + `</g>`;
  s += part(fo.pts, back ? PAL.wrapShade : PAL.wrap, wraps, { seed: back ? 7 : 8 });
  const dir = norm(sub(fistTarget, elbow));
  // Las líneas de velocidad van detrás de todo el cuerpo para no tapar la cara.
  const lines = motion ? speedLines(fistTarget, dir) : '';
  s += fist(sub(fistTarget, mul(dir, 6)), dir, back, dot(perp(dir), [0, 1]) < 0);
  return { svg: s, elbow, lines };
}

function speedLines(tip, dir) {
  // Líneas de velocidad detrás del puño en el primer frame del golpe.
  let s = '';
  const n = perp(dir);
  [-30, -8, 16, 34].forEach((o, i) => {
    const a = add(sub(tip, mul(dir, 70 + i * 18)), mul(n, o));
    const b = add(sub(tip, mul(dir, 200 + (i % 2) * 50)), mul(n, o * 1.25));
    s += taper([a, lerp2(a, b, 0.5), b], (t) => 9 * (1 - t) + 0.5, '#ffffff', `stroke="${INK}" stroke-width="2.5"`);
  });
  return s;
}

function torso(hip, lean, breathe = 0) {
  const up = upVec(lean), rt = rightVec(lean);
  const T = (x, y) => add(add(hip, mul(rt, x)), mul(up, y)); // y hacia arriba desde la cadera
  const sh = T(-2, 168 + breathe);
  const B = breathe;
  // Piel (solo se ve en el escote cruzado y en los hombros)
  const body = [T(-44, -4), T(42, -4), T(44, 60), T(56, 118), T(66, 158 + B), T(36, 176 + B), T(-30, 176 + B), T(-70, 156 + B), T(-58, 114), T(-44, 58)];
  let inner = fillPath([T(-80, -10), T(-12, -10), T(-20, 80), T(-30, 190), T(-80, 190)], PAL.skinShade);
  inner += taper(quad(T(-4, 150), T(8, 140), T(20, 148)), spike(3), INK, 'opacity="0.6"');
  inner += taper([T(10, 166), T(16, 156)], spike(4), PAL.skinLight, 'opacity="0.8"');
  let s = part(body, PAL.skin, inner, { seed: 11 });

  // Chaqueta cruzada: la solapa derecha cruza en diagonal hasta la cadera izquierda.
  const jacket = [T(-48, -8), T(46, -8), T(48, 58), T(60, 116), T(70, 156 + B), T(48, 176 + B), T(24, 178 + B),
    T(10, 120), T(-2, 96), T(-16, 128), T(-26, 176 + B), T(-40, 178 + B), T(-76, 156 + B), T(-62, 112), T(-48, 56)];
  let j = fillPath([T(-90, -12), T(-24, -12), T(-30, 100), T(-40, 190), T(-90, 190)], PAL.jacketShade);
  j += taper(quad(T(50, 30), T(58, 90), T(64, 140)), spike(7), PAL.jacketLight, 'opacity="0.8"');
  // Borde de la solapa cruzada y su ribete dorado
  j += taper([T(24, 178 + B), T(12, 130), T(0, 92), T(-18, 40), T(-40, -6)], belly(7, 10, 7), PAL.gold, `stroke="${INK}" stroke-width="2.4"`);
  j += taper([T(-26, 176 + B), T(-16, 130), T(-4, 98)], belly(5, 7, 3), PAL.goldShade, `stroke="${INK}" stroke-width="2"`);
  // Pliegues de tela
  j += taper(quad(T(30, 20), T(24, 50), T(34, 80)), spike(3), INK, 'opacity="0.55"');
  j += taper(quad(T(-44, 70), T(-34, 100), T(-48, 140)), spike(3), INK, 'opacity="0.5"');
  // Costura acolchada en el panel de atrás
  for (let k = 0; k < 3; k++) j += taper([T(-60 + k * 4, 60 + k * 30), T(-34 + k * 4, 70 + k * 30)], spike(2.2), PAL.jacketLight, 'opacity="0.6"');
  s += part(jacket, PAL.jacket, j, { seed: 12 });

  // Obi (cinturón ancho) con nudo dorado
  const obi = [T(-52, 4), T(-12, -2), T(50, 4), T(52, 38), T(10, 34), T(-52, 38)];
  let o = fillPath([T(-60, 0), T(-14, 0), T(-18, 44), T(-60, 44)], PAL.obiShade);
  o += taper(quad(T(-44, 22), T(0, 14), T(44, 20)), spike(4), PAL.gold, 'opacity="0.9"');
  s += part(obi, PAL.obi, o, { seed: 14 });
  return { svg: s, shoulderC: sh, up, rt, sashKnot: T(-38, 18), T };
}

function sashTails(knot, sway) {
  const t1 = [add(knot, [-8, 4]), add(knot, [-30 + sway * 6, 50]), add(knot, [-22 + sway * 8, 62]), add(knot, [-12 + sway * 5, 46]), add(knot, [2, 10])];
  const t2 = [add(knot, [-2, 8]), add(knot, [-4 + sway * 4, 66]), add(knot, [8 + sway * 5, 72]), add(knot, [6 + sway * 3, 44]), add(knot, [12, 8])];
  return part(t1, PAL.obiShade, '', { seed: 15 }) + part(t2, PAL.obi, taper([add(knot, [2, 20]), add(knot, [2 + sway * 4, 58])], spike(2.6), PAL.gold, 'opacity="0.7"'), { seed: 16 }) +
    part([add(knot, [-13, -9]), add(knot, [11, -11]), add(knot, [15, 9]), add(knot, [-11, 13])], PAL.gold, fillPath([add(knot, [-16, 2]), add(knot, [16, 2]), add(knot, [16, 16]), add(knot, [-16, 16])], PAL.goldShade), { seed: 17 });
}

// Cinta de tela (bufanda) que ondea: centro con onda y extremo con corte en V.
function ribbon(pts, w0, w1, fill, shade, seed, awakened) {
  const n = pts.length, left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const nr = perp(norm(sub(b, a)));
    const w = lerp(w0, w1, i / (n - 1)) / 2;
    left.push(add(pts[i], mul(nr, w)));
    right.push(sub(pts[i], mul(nr, w)));
  }
  const endDir = norm(sub(pts[n - 1], pts[n - 2]));
  const notch = sub(pts[n - 1], mul(endDir, w1 * 0.8));
  const outline = left.concat([notch], right.slice().reverse());
  let inner = taper(right.slice(1).map((p, i) => add(p, mul(perp(norm(sub(pts[Math.min(n - 1, i + 2)], pts[i]))), w1 * 0.22))), spike(w1 * 0.55), shade, 'opacity="0.95"');
  inner += taper(left.slice(1, -2).map((p, i) => sub(p, mul(perp(norm(sub(pts[Math.min(n - 1, i + 2)], pts[i]))), w1 * 0.18))), spike(w1 * 0.2), demon() ? '#ff2448' : awakened ? '#ffd27a' : PAL.scarfLight, 'opacity="0.8"');
  return part(outline, fill, inner, { seed, wob: 1.2 });
}

function scarfTails(root, sway, awakened, frame) {
  // Dos colas largas hacia atrás (izquierda), con onda que viaja por la tela.
  let s = '';
  const tails = [[-1, 300, 40, 30], [1, 240, 34, 26]];
  tails.forEach(([side, length, w0, w1], k) => {
    const pts = [];
    // Acortar la cola si se saldría del lienzo (cuando el cuerpo se inclina a la izquierda).
    const len = Math.min(length, root[0] + PAD - (awakened ? 70 : 24));
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = root[0] - t * len;
      const y = root[1] + t * (60 + k * 50) + Math.sin(t * 5.5 + frame * 0.9 + k) * 22 * t + sway * 10 * t + side * 10 * t;
      pts.push([x, y]);
    }
    const fill = demon() ? (k ? PAL.scarfShade : PAL.scarf) : awakened ? '#ff4a5c' : (k ? PAL.scarfShade : PAL.scarf);
    s += ribbon(pts, w0, w1, fill, PAL.scarfShade, 300 + k, awakened);
    if (awakened) {
      // Fuego en la punta de la bufanda
      const tip = pts[pts.length - 1];
      const base = pts[pts.length - 3];
      const flame = [add(base, [10, -14]), add(tip, [-6, -40]), add(tip, [-34, -70]), add(tip, [-22, -30]), add(tip, [-40, -8]), add(tip, [-4, 8]), add(base, [8, 16])];
      if (demon()) {
        // Jirones: la punta de la bufanda está rota en tiras, con brasas rojas.
        const rag = [add(base, [6, -16]), add(tip, [-18, -22]), add(tip, [-46, -30]), add(tip, [-26, -8]), add(tip, [-58, 4]), add(tip, [-22, 12]), add(tip, [-40, 30]), add(base, [4, 18])];
        s += part(rag, PAL.scarf, taper([add(tip, [-6, -8]), add(tip, [-30, -14]), add(tip, [-48, -22])], spike(3), '#ff2448', 'filter="url(#glow)"'), { seed: 330 + k });
      } else {
        s += part(flame, '#ff7a45', fillPath([add(tip, [-4, -20]), add(tip, [-22, -48]), add(tip, [-14, -10])], '#ffd27a'), { seed: 330 + k });
      }
    }
  });
  return s;
}

function scarfWrap(T, B, awakened) {
  // Rollo de bufanda alrededor del cuello.
  const w = [T(-48, 160 + B), T(-20, 150 + B), T(20, 152 + B), T(50, 164 + B), T(46, 186 + B), T(12, 194 + B), T(-28, 192 + B), T(-52, 180 + B)];
  let inner = fillPath([T(-60, 150), T(-10, 150), T(-14, 200), T(-60, 200)], PAL.scarfShade);
  inner += taper(quad(T(-40, 176 + B), T(0, 166 + B), T(40, 174 + B)), spike(4), INK, 'opacity="0.6"');
  inner += taper(quad(T(-20, 186 + B), T(10, 182 + B), T(36, 186 + B)), spike(3), INK, 'opacity="0.45"');
  inner += taper(quad(T(-10, 162 + B), T(16, 160 + B), T(38, 166 + B)), spike(5), demon() ? '#ff2448' : awakened ? '#ffd27a' : PAL.scarfLight, 'opacity="0.85"');
  return part(w, demon() ? PAL.scarf : awakened ? '#ff4a5c' : PAL.scarf, inner, { seed: 310 });
}

function pauldron(at, rt, up) {
  // Hombrera dorada de tres placas sobre el hombro de atrás.
  const L = (x, y) => add(add(at, mul(rt, x)), mul(up, y));
  let s = '';
  [[0, 30, 34], [-14, 26, 30], [-28, 22, 24]].forEach(([dy, rx, ry], i) => {
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * (k / 10);
      pts.push(L(Math.cos(a) * rx * 1.25 - 4, dy + Math.sin(a) * ry * 0.55));
    }
    pts.push(L(-rx * 1.1, dy - 10), L(rx * 1.1, dy - 10));
    const inner = fillPath([L(-40, dy - 20), L(-6, dy - 20), L(-6, dy + 30), L(-40, dy + 30)], PAL.goldShade) +
      taper([L(-4, dy + ry * 0.45), L(14, dy + ry * 0.4)], spike(4), '#fff1c4', 'opacity="0.9"');
    s += part(pts, PAL.gold, inner, { seed: 320 + i });
  });
  s += `<circle cx="${L(-14, 22)[0].toFixed(1)}" cy="${L(-14, 22)[1].toFixed(1)}" r="3.2" fill="${INK}"/><circle cx="${L(14, 22)[0].toFixed(1)}" cy="${L(14, 22)[1].toFixed(1)}" r="3.2" fill="${INK}"/>`;
  return s;
}

// Mechón de pelo: hoja curva con punta afilada.
function tuft(root, ctrl, tip, w, fill, shade, seed) {
  const pts = quad(root, ctrl, tip, 8);
  const n = pts.length;
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const nr = perp(norm(sub(b, a)));
    const t = i / (n - 1);
    const ww = w * (0.16 + 0.84 * Math.pow(1 - t, 1.15)) * (0.78 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 2)));
    left.push(add(pts[i], mul(nr, ww / 2)));
    right.push(sub(pts[i], mul(nr, ww / 2)));
  }
  const outline = left.concat(right.reverse());
  const inner = shade ? taper(pts.slice(1, -2).map((p, i) => add(p, mul(perp(norm(sub(pts[i + 2], pts[i]))), -w * 0.18))), spike(w * 0.28), shade, 'opacity="0.9"') : '';
  return part(outline, fill, inner, { seed, wob: 0.7, w: 3.2 });
}

function head(neckTop, tilt, lean, face, sway, awakened) {
  const ang = lean + tilt;
  const up = upVec(ang), rt = rightVec(ang);
  const HS = 1.34;
  const c = add(neckTop, mul(up, 52 * HS));
  const at = (x, y) => add(add(c, mul(rt, x * HS)), mul(up, -y * HS)); // x a la derecha, y hacia abajo
  let back = '', front = '';
  const tipCol = awakened ? '#ff3d5a' : null;

  // Coleta: varios mechones que salen del lazo de la nuca.
  const tie = at(-50, -14);
  const hairShadeCol = awakened ? '#ff5470' : PAL.hairDeep;
  const pony = [
    [at(-104, -34 + sway * 4), at(-150, 70 + sway * 9), 44],
    [at(-88, 0 + sway * 3), at(-120, 112 + sway * 7), 30],
  ];
  pony.forEach(([ctrl, tip, w], i) => { back += tuft(tie, ctrl, tip, w * HS, i ? PAL.hairShade : PAL.hair, hairShadeCol, 60 + i); });
  const tieAt = lerp2(tie, at(-104, -34 + sway * 4), 0.22);
  back += part([add(tieAt, mul(rt, -14)), add(add(tieAt, mul(up, 16)), mul(rt, -6)), add(add(tieAt, mul(up, 18)), mul(rt, 10)), add(tieAt, mul(rt, 16)), add(add(tieAt, mul(up, -16)), mul(rt, 8)), add(add(tieAt, mul(up, -16)), mul(rt, -8))],
    PAL.gold, taper([add(add(tieAt, mul(up, 10)), mul(rt, -4)), add(add(tieAt, mul(up, -10)), mul(rt, -2))], spike(4), PAL.goldShade), { seed: 69 });
  // Melena trasera
  back += part([at(-60, -60), at(-22, -84), at(28, -80), at(56, -50), at(58, -12), at(30, 0), at(-28, 36), at(-70, 34 + sway * 3), at(-98, 8 + sway * 4), at(-86, -30)],
    PAL.hairShade, fillPath([at(-110, 0), at(-20, 0), at(-20, 60), at(-110, 60)], PAL.hairDeep), { seed: 72 });
  // Cuello (sobre la melena, debajo de la cara)
  const neckBase = add(neckTop, mul(up, -26));
  const ns = segment(neckBase, at(-4, 30), [[0, 22, 22], [1, 20, 20]], false, false);
  back += part(ns.pts, PAL.skin, fillPath(ns.shade, PAL.skinShade) + fillPath([at(-40, 20), at(30, 20), at(30, 44), at(-40, 44)], PAL.skinShade, 'opacity="0.7"'), { seed: 73 });

  // Oreja
  front += part([at(-32, -8), at(-46, -18), at(-58, -2), at(-50, 18), at(-36, 16)], PAL.skin,
    taper(quad(at(-46, -6), at(-52, 4), at(-44, 10)), spike(2.6), INK, 'opacity="0.7"'), { seed: 74 });
  // Cara con mandíbula marcada y mentón
  const faceP = [at(-38, -40), at(10, -54), at(46, -36), at(54, -6), at(52, 16), at(40, 40), at(20, 56), at(2, 58), at(-18, 48), at(-34, 22), at(-40, -6)];
  let fin = fillPath([at(-60, -60), at(-18, -60), at(-12, 20), at(-2, 70), at(-60, 70)], PAL.skinShade);
  fin += fillPath([at(-20, 44), at(30, 44), at(30, 70), at(-20, 70)], PAL.skinShade, 'opacity="0.6"');
  fin += taper([at(44, -22), at(50, -4), at(48, 10)], spike(5), PAL.skinLight, 'opacity="0.75"');
  // Rubor de esfuerzo en la mejilla
  fin += `<ellipse cx="${at(36, 22)[0].toFixed(1)}" cy="${at(36, 22)[1].toFixed(1)}" rx="10" ry="5" fill="#e88a7a" opacity="0.45"/>`;
  front += part(faceP, PAL.skin, fin, { seed: 75 });

  // Ojos
  const eyeCol = awakened ? '#ff2d4a' : PAL.eye;
  const glow = awakened ? 'filter="url(#glow)"' : '';
  const eyeY = face.eyes === 'up' ? -12 : -6;
  const look = face.eyes === 'up' ? add(mul(up, 3.5), mul(rt, 2)) : mul(rt, 4);
  const drawEye = (e, w, h, ir) => {
    let s = fillPath([add(e, mul(rt, -w)), add(add(e, mul(up, -h * 0.8)), mul(rt, w * 0.2)), add(e, mul(rt, w)), add(add(e, mul(up, h)), mul(rt, w * 0.1))], demon() ? '#120308' : '#ffffff');
    if (demon()) ir *= 0.85;
    s += `<circle cx="${add(e, look)[0].toFixed(1)}" cy="${add(e, look)[1].toFixed(1)}" r="${ir}" fill="${eyeCol}" ${glow}/>`;
    // Pupila: redonda normalmente, una rendija vertical en la forma demonio.
    s += demon()
      ? `<ellipse cx="${add(e, look)[0].toFixed(1)}" cy="${add(e, look)[1].toFixed(1)}" rx="${(ir * 0.2).toFixed(1)}" ry="${(ir * 0.8).toFixed(1)}" fill="#12000a"/>`
      : `<circle cx="${add(e, look)[0].toFixed(1)}" cy="${add(e, look)[1].toFixed(1)}" r="${ir * 0.5}" fill="${INK}"/>`;
    s += `<circle cx="${add(add(e, look), add(mul(up, 2), mul(rt, -2)))[0].toFixed(1)}" cy="${add(add(e, look), add(mul(up, 2), mul(rt, -2)))[1].toFixed(1)}" r="${ir * 0.32}" fill="#fff"/>`;
    // Línea superior gruesa (pestañas) y párpado inferior fino
    s += taper([add(e, mul(rt, -w - 3)), add(add(e, mul(up, h + 1)), mul(rt, -w * 0.2)), add(add(e, mul(up, h * 0.6)), mul(rt, w + 3))], belly(2, 6, 3.5));
    s += taper([add(add(e, mul(rt, -w * 0.6)), mul(up, -h * 0.85)), add(add(e, mul(rt, w * 0.7)), mul(up, -h * 0.7))], spike(2), INK, 'opacity="0.7"');
    return s;
  };
  // Ojos cerrados (meditando): solo la línea de las pestañas, curvada hacia abajo.
  const closedEye = (e, w) => taper([add(e, mul(rt, -w - 2)), add(add(e, mul(up, -4)), mul(rt, 0)), add(e, mul(rt, w + 2))], belly(2, 5.5, 2.5));
  if (face.eyes === 'closed') {
    front += closedEye(at(0, eyeY + 2), 13 * HS * 0.8);
    front += closedEye(at(37, eyeY + 1), 9 * HS * 0.8);
  } else {
    front += drawEye(at(0, eyeY), 13 * HS * 0.8, 8, 7);
    front += drawEye(at(37, eyeY - 1), 9 * HS * 0.8, 7, 5.5);
  }
  // Cejas gruesas. normal: más bajas hacia la nariz (gesto decidido);
  // angry: fruncidas y bajas; raised: arqueadas (sorpresa o burla).
  // Desplazamiento vertical [exterior, medio, interior] de cada ceja (+ = hacia abajo).
  const bd = { normal: [0, 0, 0], angry: [-3, 1, 7], raised: [-5, -9, -6] }[face.brow || 'normal'];
  front += taper([at(-18, eyeY - 17 + bd[0]), at(0, eyeY - 18 + bd[1]), at(17, eyeY - 10 + bd[2])], belly(3, 9, 6));
  front += taper([at(28, eyeY - 11 + bd[2]), at(40, eyeY - 15 + bd[1]), at(50, eyeY - 14 + bd[0])], belly(6, 7, 2));
  // Nariz
  front += taper([at(25, eyeY + 6), at(34, 13), at(24, 17)], belly(2, 4, 2.5));
  // Marca de ki: dos trazos rojos bajo el ojo cercano (brillan al transformarse)
  const kiMark = taper([at(-14, 6), at(-6, 10), at(4, 12)], spike(4.2), PAL.ki) + taper([at(-12, 14), at(-4, 18), at(4, 19)], spike(3.4), PAL.ki);
  front += awakened ? `<g filter="url(#glow)">${kiMark}</g>` : kiMark;
  front += mouth(face.mouth, at);
  if (demon()) {
    // Colmillos superiores (sobre la boca abierta o los dientes apretados).
    if (['a', 'o', 'e', 'grit'].includes(face.mouth)) {
      front += part([at(6, 29), at(12, 29), at(9, 40)], '#fff6f0', '', { w: 2, seed: 140 });
      front += part([at(22, 29), at(27, 29), at(25, 38)], '#fff6f0', '', { w: 2, seed: 141 });
    }
    // Grietas de ki que le parten la cara.
    front += `<g filter="url(#glow)">` +
      taper([at(-26, -30), at(-18, -20), at(-22, -8), at(-12, 2)], spike(3.4), PAL.ki) +
      taper([at(30, 18), at(40, 28), at(34, 40), at(44, 50)], spike(3), PAL.ki) + `</g>`;
  }
  if (awakened) {
    front += `<g filter="url(#glow)">` + taper([at(40, 4), at(46, 9), at(50, 12)], spike(3.4), PAL.ki) + taper([at(-30, -20), at(-22, -26), at(-12, -28)], spike(3), PAL.ki) + `</g>`;
  }

  // Pelo de arriba: mechones blancos peinados hacia atrás, de distinto largo.
  // Peinado hacia atrás, plano y fluido (las puntas van hacia la nuca, no hacia arriba).
  const tufts = [
    [at(-40, -40), at(-96, -48), at(-152, -18 + sway * 6), 40, PAL.hairShade],
    [at(-20, -70), at(-82, -84), at(-152, -54 + sway * 5), 46, PAL.hair],
    [at(10, -82), at(-60, -98), at(-142, -80 + sway * 4), 48, PAL.hair],
    [at(40, -70), at(-20, -94), at(-112, -90 + sway * 3), 44, PAL.hair],
    [at(58, -48), at(20, -80), at(-72, -84 + sway * 2), 38, PAL.hair],
  ];
  tufts.forEach(([r, c2, tp, w, col], i) => { front += tuft(r, c2, tp, w * HS, col, awakened ? '#ff5470' : PAL.hairShade, 80 + i); });
  // Base del peinado sobre la frente
  front += part([at(-52, -40), at(-30, -74), at(10, -86), at(46, -72), at(64, -44), at(54, -36), at(10, -48), at(-30, -36)], PAL.hair,
    taper(quad(at(-26, -50), at(10, -70), at(46, -54)), spike(5), PAL.hairShade, 'opacity="0.9"'), { seed: 90 });
  // Dos mechones rebeldes que caen sobre la frente
  front += tuft(at(14, -60), at(26, -40), at(16, -14), 15 * HS, PAL.hair, PAL.hairShade, 95);
  front += tuft(at(46, -58), at(58, -40), at(54, -22), 11 * HS, PAL.hair, PAL.hairShade, 96);
  if (demon()) {
    // Cuernos de ki: salen del pelo y se curvan hacia atrás.
    const horn = (b0, b1, ctrl, tip, seed) => {
      const pts = [b0, lerp2(b0, ctrl, 0.6), tip, lerp2(b1, ctrl, 0.55), b1];
      return part(pts, '#1c1220', taper([lerp2(b0, b1, 0.5), lerp2(lerp2(b0, b1, 0.5), ctrl, 0.7), tip], spike(3.2), '#ff2448', 'filter="url(#glow)"'), { seed });
    };
    front += horn(at(-14, -78), at(8, -86), at(-24, -130), at(-66, -150), 150);
    front += horn(at(30, -78), at(48, -70), at(44, -122), at(14, -146), 151);
  }
  return { back, front, center: c };
}

function mouth(kind, at) {
  const lip = (pts, w = belly(2, 5, 2)) => taper(pts, w);
  switch (kind) {
    case 'a': return part([at(0, 30), at(16, 27), at(31, 28), at(30, 42), at(17, 52), at(4, 44)], '#5b1622',
      fillPath([at(3, 29), at(30, 28), at(28, 34), at(4, 34)], '#ffffff') + fillPath([at(8, 44), at(22, 42), at(18, 54)], '#e06a7e'), { w: 3.2, seed: 100 });
    case 'o': return part([at(8, 30), at(24, 29), at(27, 42), at(17, 51), at(6, 43)], '#5b1622', fillPath([at(10, 44), at(22, 43), at(18, 52)], '#e06a7e'), { w: 3.2, seed: 101 });
    case 'e': return part([at(-2, 32), at(16, 28), at(33, 28), at(31, 38), at(14, 41), at(1, 40)], '#5b1622',
      fillPath([at(0, 31), at(32, 28), at(32, 33), at(0, 35)], '#ffffff'), { w: 3.2, seed: 102 });
    case 'grit': return part([at(-2, 31), at(16, 29), at(33, 30), at(32, 40), at(14, 42), at(0, 41)], '#ffffff',
      taper([at(-2, 36), at(16, 35.5), at(33, 35)], spike(2.2)) + taper([at(10, 30), at(10, 41)], spike(1.8)) + taper([at(22, 30), at(22, 41)], spike(1.8)), { w: 3.2, seed: 103 });
    case 'smirk': return lip([at(4, 37), at(18, 39), at(31, 30)], belly(2, 5, 3));
    case 'hurt': return part([at(4, 36), at(18, 32), at(29, 34), at(26, 41), at(6, 43)], '#5b1622', '', { w: 3.2, seed: 104 });
    default: return lip([at(5, 37), at(17, 36), at(29, 33)]);
  }
}

// Aura de ki (detrás del personaje). flameSeed cambia por frame para que "arda".
function aura(center, hipY, flameSeed, color1, color2, scale = 1) {
  let s = '';
  const rnd = mulberry(flameSeed);
  const layers = [
    { r: 215, h: 430, op: 0.55, col: color2 },
    { r: 180, h: 390, op: 0.45, col: color1 },
    { r: 130, h: 330, op: demon() ? 0.3 : 0.22, col: demon() ? '#b3002a' : '#ff9db0' },
  ];
  for (const L of layers) {
    const pts = [];
    const nTongues = 9;
    for (let i = 0; i <= nTongues * 2; i++) {
      const t = i / (nTongues * 2);
      const ang = Math.PI * (1 + t);
      const tongue = i % 2 === 0 ? 1 + rnd() * 0.14 : 0.84 + rnd() * 0.06;
      const x = center[0] + Math.cos(ang) * L.r * scale * (i % 2 === 0 ? 0.92 : 1);
      const y = hipY - 40 + Math.sin(ang) * L.h * scale * tongue;
      pts.push([x, y]);
    }
    pts.push([center[0] + L.r * 0.7 * scale, GROUND_Y - 40]);
    pts.push([center[0] - L.r * 0.7 * scale, GROUND_Y - 40]);
    s += `<path d="${smoothClosed(pts)}" fill="${L.col}" opacity="${L.op}" filter="url(#soft)"/>`;
  }
  // Borde de llama dibujado (sin desenfoque) para que no parezca solo un degradado
  {
    const pts = [];
    const n = 7;
    for (let i = 0; i <= n * 2; i++) {
      const t = i / (n * 2);
      const ang = Math.PI * (1 + t);
      const tongue = i % 2 === 0 ? 1.0 + rnd() * 0.1 : 0.9 + rnd() * 0.04;
      pts.push([center[0] + Math.cos(ang) * 190 * scale, hipY - 40 + Math.sin(ang) * 400 * scale * tongue]);
    }
    pts.push([center[0] + 120, GROUND_Y - 60]);
    pts.push([center[0] - 120, GROUND_Y - 60]);
    s += demon()
      ? `<path d="${smoothClosed(pts)}" fill="#0a0006" fill-opacity="0.35" stroke="#c0102e" stroke-width="6" stroke-opacity="0.9" stroke-linejoin="round"/>`
      : `<path d="${smoothClosed(pts)}" fill="#ff3d5a" fill-opacity="0.18" stroke="#ff8a9c" stroke-width="5" stroke-opacity="0.8" stroke-linejoin="round"/>`;
  }
  for (let i = 0; i < 10; i++) {
    const x = center[0] + (rnd() - 0.5) * 360;
    const y = hipY - 340 + rnd() * 520;
    const r = 4 + rnd() * 6;
    s += `<path d="M${x},${y - r * 2} L${x + r},${y} L${x},${y + r * 2} L${x - r},${y} Z" fill="${demon() ? '#ff3350' : '#fff1f3'}" opacity="0.9" filter="url(#glow)"/>`;
  }
  return s;
}

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Poses
// ---------------------------------------------------------------------------

const BASE = {
  hip: [292, 520], lean: 6, tilt: -2,
  backFoot: [200, GROUND_Y], frontFoot: [390, GROUND_Y],
  backFist: [352, 348], frontFist: [412, 318],
  backPole: [-0.35, 1], frontPole: [-0.35, 1],
  face: { mouth: 'smirk', eyes: 'normal' },
};

const POSES = {
  idle: BASE,
  // Izquierda: golpe de revés con el brazo de atrás, que es el que está de ese lado.
  // El de adelante se recoge a la guardia, frente al pecho.
  left: {
    hip: [262, 528], lean: -10, tilt: -12,
    backFoot: [160, GROUND_Y], frontFoot: [372, GROUND_Y],
    backFist: [4, 404], frontFist: [356, 318],
    backPole: [-0.2, 1], frontPole: [-0.3, 1],
    face: { mouth: 'a', eyes: 'normal' },
  },
  // Abajo: agachado, golpe al piso con el de adelante; el de atrás queda cargado en
  // la cadera con el codo hacia atrás (como un puño en guardia de karate).
  down: {
    hip: [290, 616], lean: 30, tilt: 12,
    backFoot: [150, GROUND_Y], frontFoot: [446, GROUND_Y],
    backFist: [312, 566], frontFist: [474, 652],
    backPole: [-1, 0.25], frontPole: [-0.9, 0.5],
    face: { mouth: 'grit', eyes: 'normal' },
  },
  // Arriba: uppercut casi recto sobre el hombro; el otro puño cargado en la cadera.
  up: {
    hip: [298, 490], lean: -2, tilt: -16,
    backFoot: [218, GROUND_Y], frontFoot: [370, GROUND_Y],
    backFist: [262, 470], frontFist: [372, 156],
    backPole: [-1, 0.25], frontPole: [1, 0.15],
    face: { mouth: 'o', eyes: 'up' },
  },
  // Derecha: directo hacia BF con el brazo casi estirado; el de atrás cuida la cara.
  right: {
    hip: [326, 528], lean: 20, tilt: 6,
    backFoot: [196, GROUND_Y], frontFoot: [450, GROUND_Y],
    backFist: [420, 332], frontFist: [596, 320],
    backPole: [-0.2, 1], frontPole: [0.2, 1],
    face: { mouth: 'e', eyes: 'normal' },
  },
};

// Qué brazo da el golpe en cada pose (para las líneas de velocidad).
const STRIKE = { left: 'back', down: 'front', up: 'front', right: 'front' };

function mixPose(a, b, t) {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!(k in a)) o[k] = b[k];
    else if (!(k in b)) o[k] = a[k];
    else if (Array.isArray(a[k])) o[k] = lerp2(a[k], b[k], t);
    else if (typeof a[k] === 'number') o[k] = lerp(a[k], b[k], t);
    else o[k] = t < 0.5 ? a[k] : b[k];
  }
  return o;
}

// Frames de cada animación: lista de {pose, sway, seed, motion, breathe}.
function animationFrames(name) {
  const frames = [];
  if (name === 'idle') {
    // Rebote con anticipación: baja rápido, sube lento, los hombros respiran.
    const bob = [0, 7, 12, 13, 10, 6, 3, 1];
    bob.forEach((b, i) => {
      const p = JSON.parse(JSON.stringify(BASE));
      p.hip = [p.hip[0], p.hip[1] + b];
      p.backFist = [p.backFist[0] - b * 0.2, p.backFist[1] + b * 0.9];
      p.frontFist = [p.frontFist[0] + b * 0.15, p.frontFist[1] + b * 0.6];
      p.tilt = -2 + b * 0.15;
      frames.push({ pose: p, sway: Math.sin(i / bob.length * Math.PI * 2), seed: 100 + i, motion: false, breathe: -b * 0.25 });
    });
    return frames;
  }
  const target = POSES[name];
  // Golpe: exageración fuerte en el primer frame, llegada y asentamiento.
  const ts = [1.2, 1.06, 1.0, 0.97];
  ts.forEach((t, i) => {
    frames.push({ pose: mixPose(BASE, target, t), sway: [-1, -0.4, 0.2, 0.5][i], seed: 200 + i + name.length * 10, motion: i === 0 ? STRIKE[name] : false, breathe: 0 });
  });
  return frames;
}

// Codo hacia abajo y un poco hacia atrás: como cae un brazo real.
const ELBOW_POLE = [-0.35, 1];

function shoulders(tor) {
  const sh = tor.shoulderC, rt = tor.rt, up = tor.up;
  return { back: add(add(sh, mul(rt, -46)), mul(up, -12)), front: add(add(sh, mul(rt, 44)), mul(up, -14)) };
}

// Para pruebas: ángulo interior del codo y hacia dónde apunta en cada brazo.
function armInfo(pose) {
  const tor = torso(pose.hip, pose.lean, 0);
  const S = shoulders(tor);
  return [['back', S.back, pose.backFist, pose.backPole], ['front', S.front, pose.frontFist, pose.frontPole]].map(([side, sh, f, pole]) => {
    const r = ik(sh, f, ARM_A, ARM_B, pole || ELBOW_POLE, 0.36);
    const u = norm(sub(sh, r.joint)), w = norm(sub(r.end, r.joint));
    const angle = Math.acos(Math.max(-1, Math.min(1, dot(u, w)))) * 180 / Math.PI;
    const ed = norm(sub(r.joint, lerp2(sh, r.end, 0.5)));
    return { side, angle, ed, ud: norm(sub(r.joint, sh)), fist: r.end, sh, elbow: r.joint };
  });
}

// Ejecuta fn con la forma (y su paleta) activa; para dibujar partes sueltas (íconos, retratos).
function withForm(form, fn) {
  FORM = form;
  Object.assign(PAL, form === 'demon' ? PAL_DEMON : PAL_BASE);
  try { return fn(); } finally { FORM = 'normal'; Object.assign(PAL, PAL_BASE); }
}

function kairoSVG(pose, sway, seed, awakened, motion = false, breathe = 0, form = 'normal') {
  FORM = form;
  Object.assign(PAL, form === 'demon' ? PAL_DEMON : PAL_BASE);
  if (form === 'demon') awakened = true;
  try { return kairoBody(pose, sway, seed, awakened, motion, breathe); } finally { FORM = 'normal'; Object.assign(PAL, PAL_BASE); }
}

function kairoBody(pose, sway, seed, awakened, motion, breathe) {
  BOIL = seed % 7; // temblor de línea distinto por frame, como animación a mano
  const p = JSON.parse(JSON.stringify(pose));
  if (demon()) {
    p.face.brow = 'angry';
    if (p.face.mouth === 'smirk') p.face.mouth = 'e'; // sonrisa torcida con colmillos
  }
  // Si un pie no llega al piso, bajar la cadera (nunca estirar la pierna ni despegar el pie).
  {
    const rt0 = rightVec(p.lean), maxLeg = (LEG_A + LEG_B) * 0.97;
    for (const [foot, off] of [[p.backFoot, -24], [p.frontFoot, 22]]) {
      const h = add(p.hip, mul(rt0, off));
      const dx = foot[0] - h[0], dy = foot[1] - h[1];
      if (Math.hypot(dx, dy) > maxLeg) p.hip[1] += dy - Math.sqrt(Math.max(0, maxLeg * maxLeg - dx * dx));
    }
  }
  const tor = torso(p.hip, p.lean, breathe);
  const sh = tor.shoulderC, rt = tor.rt, up = tor.up;
  const { back: backSh, front: frontSh } = shoulders(tor);
  const hipBack = add(p.hip, mul(rt, -24));
  const hipFront = add(p.hip, mul(rt, 22));
  const neckTop = add(sh, mul(up, 16));
  const hd = head(neckTop, p.tilt, p.lean, p.face, sway, awakened);

  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_W}" height="${FRAME_H}" viewBox="0 0 ${FRAME_W} ${FRAME_H}">`;
  s += `<defs>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="rim" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#ff2d4a" flood-opacity="0.9"/></filter>
  </defs>`;
  s += `<g transform="translate(${PAD},${PAD_TOP})">`;
  if (demon()) s += aura([p.hip[0] + 10, p.hip[1]], p.hip[1], seed, '#5c0424', '#12000a');
  else if (awakened) s += aura([p.hip[0] + 10, p.hip[1]], p.hip[1], seed, '#ff2d4a', '#7a0a2a');
  const backArm = arm(backSh, p.backFist, true, awakened, p.backPole || ELBOW_POLE, motion === 'back');
  const frontArm = arm(frontSh, p.frontFist, false, awakened, p.frontPole || ELBOW_POLE, motion === 'front');
  s += backArm.lines + frontArm.lines;
  s += `<g ${awakened ? 'filter="url(#rim)"' : ''}>`;
  s += scarfTails(tor.T(-26, 176 + breathe), sway, awakened, seed % 8);
  s += hd.back;
  s += backArm.svg;
  s += leg(hipBack, p.backFoot, true, 20);
  s += leg(hipFront, p.frontFoot, false, 30);
  s += sashTails(tor.sashKnot, sway);
  s += tor.svg;
  if (demon()) s += `<g filter="url(#glow)">` + taper([tor.T(-8, 170 + breathe), tor.T(-1, 152), tor.T(-10, 136), tor.T(-3, 118)], spike(3.6), PAL.ki) + `</g>`;
  s += pauldron(add(backSh, mul(up, 6)), rt, up);
  s += scarfWrap(tor.T, breathe, awakened);
  s += hd.front;
  s += frontArm.svg;
  s += `</g></g></svg>`;
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = { withForm, armInfo, REACH_WARN, kairoSVG, animationFrames, FRAME_W, FRAME_H, GROUND_Y, POSES, BASE, PAL, head, mulberry };
}

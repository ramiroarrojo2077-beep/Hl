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
  band: '#d92c3f', bandShade: '#98172a',
  vest: '#22808a', vestShade: '#155760', vestLight: '#3aa3ab', vestTrim: '#e8c066',
  pants: '#332d44', pantsShade: '#221d30', pantsLight: '#4a4262',
  wrap: '#f1ebe0', wrapShade: '#c9bca9',
  sash: '#d92c3f', sashShade: '#98172a',
  shoe: '#4a3328', shoeShade: '#2f2019', eye: '#2f7be0',
};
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
function hash(a, b) { const h = Math.sin(a * 127.1 + b * 311.7 + BOIL * 74.7) * 43758.5453; return h - Math.floor(h); }
function wob(pts, amp = 1.1, seed = 0) {
  return pts.map((p, i) => [p[0] + (hash(i + seed * 13, 1) - 0.5) * 2 * amp, p[1] + (hash(i + seed * 13, 2) - 0.5) * 2 * amp]);
}

function ik(root, target, l1, l2, bend) {
  let d = sub(target, root);
  let dist = len(d);
  const maxD = (l1 + l2) * 0.995;
  if (dist > maxD) { d = mul(d, maxD / dist); dist = maxD; target = add(root, d); }
  dist = Math.max(dist, Math.abs(l1 - l2) + 1);
  const base = Math.atan2(d[1], d[0]);
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const joint = add(root, [Math.cos(base + bend * a) * l1, Math.sin(base + bend * a) * l1]);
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
  const { joint: knee } = ik(hip, foot, 118, 118, back ? 1 : -1);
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
  s += part(pants, pc, fillPath(th.shade, PAL.pantsShade) + fillPath(sh.shade, PAL.pantsShade) + light + folds, { seed: seed + 3, wob: 1.3 });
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

function arm(shoulder, fistTarget, back, awakened, bend, motion) {
  const { joint: elbow } = ik(shoulder, fistTarget, 98, 92, bend);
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
  s += part(fo.pts, back ? PAL.wrapShade : PAL.wrap, wraps, { seed: back ? 7 : 8 });
  const dir = norm(sub(fistTarget, elbow));
  if (motion) s = speedLines(fistTarget, dir) + s;
  s += fist(sub(fistTarget, mul(dir, 6)), dir, back, dot(perp(dir), [0, 1]) < 0);
  return { svg: s, elbow };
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
  // Silueta de piel: hombros anchos, pecho, cintura.
  const body = [T(-44, -4), T(42, -4), T(44, 60), T(56, 118), T(66, 158 + breathe), T(36, 176 + breathe), T(-30, 176 + breathe), T(-70, 156 + breathe), T(-58, 114), T(-44, 58)];
  let inner = fillPath([T(-80, -10), T(-12, -10), T(-20, 80), T(-30, 190), T(-80, 190)], PAL.skinShade);
  // Pecho y abdomen marcados (visibles en la abertura del chaleco)
  inner += taper(quad(T(-2, 122), T(12, 106), T(32, 116)), spike(3.2), INK, 'opacity="0.7"');
  inner += taper(quad(T(4, 92), T(10, 86), T(18, 90)), spike(2.6), INK, 'opacity="0.5"');
  inner += taper(quad(T(6, 70), T(11, 66), T(18, 69)), spike(2.4), INK, 'opacity="0.45"');
  inner += taper([T(10, 150), T(18, 138), T(22, 126)], spike(5), PAL.skinLight, 'opacity="0.8"');
  let s = part(body, PAL.skin, inner, { seed: 11 });

  // Chaleco: panel de atrás (izquierda) y panel delantero (derecha) con solapas.
  const backPanel = [T(-46, -6), T(-8, -6), T(-6, 60), T(-12, 120), T(-22, 172 + breathe), T(-34, 178 + breathe), T(-74, 156 + breathe), T(-60, 112), T(-46, 56)];
  let bInner = fillPath([T(-90, -10), T(-30, -10), T(-36, 100), T(-46, 190), T(-90, 190)], PAL.vestShade);
  bInner += taper(quad(T(-40, 30), T(-30, 80), T(-44, 130)), spike(3), INK, 'opacity="0.5"');
  s += part(backPanel, PAL.vest, bInner, { seed: 12 });
  const frontPanel = [T(24, -6), T(44, -6), T(46, 58), T(58, 116), T(68, 158 + breathe), T(42, 178 + breathe), T(30, 170 + breathe), T(40, 130), T(34, 70)];
  let fInner = taper(quad(T(50, 20), T(56, 70), T(62, 130)), spike(6), PAL.vestLight, 'opacity="0.85"');
  fInner += fillPath([T(20, -10), T(30, -10), T(36, 70), T(42, 130), T(36, 190), T(20, 190)], PAL.vestShade);
  s += part(frontPanel, PAL.vest, fInner, { seed: 13 });
  // Ribete dorado en los bordes del chaleco
  s += taper([T(-8, 0), T(-7, 60), T(-13, 120), T(-24, 172 + breathe)], belly(4, 7, 4), PAL.vestTrim, `stroke="${INK}" stroke-width="2"`);
  s += taper([T(26, 0), T(36, 70), T(42, 130), T(32, 170 + breathe)], belly(4, 7, 4), PAL.vestTrim, `stroke="${INK}" stroke-width="2"`);

  // Faja anudada
  const sash = [T(-50, 6), T(-12, 2), T(48, 6), T(50, 34), T(10, 30), T(-50, 34)];
  let sInner = fillPath([T(-60, 0), T(-10, 0), T(-14, 40), T(-60, 40)], PAL.sashShade);
  sInner += taper(quad(T(-40, 24), T(0, 16), T(40, 22)), spike(3), INK, 'opacity="0.55"');
  s += part(sash, PAL.sash, sInner, { seed: 14 });
  return { svg: s, shoulderC: sh, up, rt, sashKnot: T(-38, 18), T };
}

function sashTails(knot, sway) {
  const t1 = [add(knot, [-8, 4]), add(knot, [-34 + sway * 7, 58]), add(knot, [-26 + sway * 9, 72]), add(knot, [-14 + sway * 6, 52]), add(knot, [2, 10])];
  const t2 = [add(knot, [-2, 8]), add(knot, [-6 + sway * 5, 76]), add(knot, [8 + sway * 6, 84]), add(knot, [6 + sway * 3, 50]), add(knot, [12, 8])];
  return part(t1, PAL.sashShade, '', { seed: 15 }) + part(t2, PAL.sash, taper([add(knot, [2, 20]), add(knot, [2 + sway * 4, 66])], spike(2.6), INK, 'opacity="0.5"'), { seed: 16 }) +
    part([add(knot, [-12, -8]), add(knot, [10, -10]), add(knot, [14, 8]), add(knot, [-10, 12])], PAL.sash, '', { seed: 17 });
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
    const ww = w * Math.pow(1 - t, 0.8) * (0.7 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 2)));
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
  // Puntas de la banda flotando
  const knot = at(-52, -40);
  back += part([knot, at(-98, -62 + sway * 7), at(-146, -46 + sway * 12), at(-128, -34 + sway * 9), at(-98, -42 + sway * 6), at(-58, -28)], PAL.bandShade, '', { seed: 70 });
  back += part([knot, at(-90, -34 + sway * 4), at(-132, -2 + sway * 9), at(-114, 4 + sway * 7), at(-86, -18 + sway * 5), at(-56, -24)], PAL.band,
    taper([at(-62, -32), at(-104, -18 + sway * 6)], spike(2.4), INK, 'opacity="0.5"'), { seed: 71 });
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
    let s = fillPath([add(e, mul(rt, -w)), add(add(e, mul(up, -h * 0.8)), mul(rt, w * 0.2)), add(e, mul(rt, w)), add(add(e, mul(up, h)), mul(rt, w * 0.1))], '#ffffff');
    s += `<circle cx="${add(e, look)[0].toFixed(1)}" cy="${add(e, look)[1].toFixed(1)}" r="${ir}" fill="${eyeCol}" ${glow}/>`;
    s += `<circle cx="${add(e, look)[0].toFixed(1)}" cy="${add(e, look)[1].toFixed(1)}" r="${ir * 0.5}" fill="${INK}"/>`;
    s += `<circle cx="${add(add(e, look), add(mul(up, 2), mul(rt, -2)))[0].toFixed(1)}" cy="${add(add(e, look), add(mul(up, 2), mul(rt, -2)))[1].toFixed(1)}" r="${ir * 0.32}" fill="#fff"/>`;
    // Línea superior gruesa (pestañas) y párpado inferior fino
    s += taper([add(e, mul(rt, -w - 3)), add(add(e, mul(up, h + 1)), mul(rt, -w * 0.2)), add(add(e, mul(up, h * 0.6)), mul(rt, w + 3))], belly(2, 6, 3.5));
    s += taper([add(add(e, mul(rt, -w * 0.6)), mul(up, -h * 0.85)), add(add(e, mul(rt, w * 0.7)), mul(up, -h * 0.7))], spike(2), INK, 'opacity="0.7"');
    return s;
  };
  front += drawEye(at(0, eyeY), 13 * HS * 0.8, 8, 7);
  front += drawEye(at(37, eyeY - 1), 9 * HS * 0.8, 7, 5.5);
  // Cejas gruesas: más bajas hacia la nariz (gesto decidido)
  front += taper([at(-18, eyeY - 17), at(0, eyeY - 18), at(17, eyeY - 10)], belly(3, 9, 6));
  front += taper([at(28, eyeY - 11), at(40, eyeY - 15), at(50, eyeY - 14)], belly(6, 7, 2));
  // Nariz
  front += taper([at(25, eyeY + 6), at(34, 13), at(24, 17)], belly(2, 4, 2.5));
  // Cicatriz en la mejilla cercana
  front += taper([at(-16, 8), at(-10, 16), at(-4, 25)], spike(3.4), '#b06a56');
  front += mouth(face.mouth, at);
  if (awakened) {
    front += `<g filter="url(#glow)">` + taper([at(-24, 0), at(-18, 10), at(-12, 22)], spike(4), '#ff3d5a') + taper([at(46, 2), at(48, 10), at(49, 18)], spike(3.4), '#ff3d5a') + `</g>`;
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
  // Banda en la frente
  front += part([at(-56, -46), at(4, -66), at(62, -50), at(62, -36), at(4, -52), at(-56, -32)], PAL.band,
    fillPath([at(-60, -40), at(70, -46), at(70, -30), at(-60, -24)], PAL.bandShade, 'opacity="0.8"'), { seed: 91 });
  const emb = at(30, -50);
  front += `<circle cx="${emb[0].toFixed(1)}" cy="${emb[1].toFixed(1)}" r="7.5" fill="${PAL.vestTrim}" stroke="${INK}" stroke-width="2.6"/>`;
  front += taper([add(emb, mul(rt, -4)), add(emb, mul(rt, 4))], spike(2.4));
  // Mechones que caen sobre la banda
  front += tuft(at(10, -56), at(16, -40), at(10, -18), 13 * HS, PAL.hair, PAL.hairShade, 95);
  front += tuft(at(50, -52), at(58, -34), at(52, -14), 12 * HS, PAL.hair, PAL.hairShade, 96);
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
    { r: 130, h: 330, op: 0.22, col: '#ff9db0' },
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
    s += `<path d="${smoothClosed(pts)}" fill="#ff3d5a" fill-opacity="0.18" stroke="#ff8a9c" stroke-width="5" stroke-opacity="0.8" stroke-linejoin="round"/>`;
  }
  for (let i = 0; i < 10; i++) {
    const x = center[0] + (rnd() - 0.5) * 360;
    const y = hipY - 340 + rnd() * 520;
    const r = 4 + rnd() * 6;
    s += `<path d="M${x},${y - r * 2} L${x + r},${y} L${x},${y + r * 2} L${x - r},${y} Z" fill="#fff1f3" opacity="0.9" filter="url(#glow)"/>`;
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
  backBend: 1, frontBend: 1,
  face: { mouth: 'closed', eyes: 'normal' },
};

const POSES = {
  idle: BASE,
  left: {
    hip: [258, 528], lean: -18, tilt: -8,
    backFoot: [172, GROUND_Y], frontFoot: [372, GROUND_Y],
    backFist: [70, 312], frontFist: [318, 356], backBend: 1, frontBend: 1,
    face: { mouth: 'a', eyes: 'normal' },
  },
  down: {
    hip: [294, 604], lean: 24, tilt: 10,
    backFoot: [162, GROUND_Y], frontFoot: [436, GROUND_Y],
    backFist: [316, 470], frontFist: [436, 716], backBend: 1, frontBend: -1,
    face: { mouth: 'grit', eyes: 'normal' },
  },
  up: {
    hip: [298, 496], lean: 0, tilt: -16,
    backFoot: [218, GROUND_Y], frontFoot: [370, GROUND_Y],
    backFist: [228, 468], frontFist: [380, 104], backBend: -1, frontBend: 1,
    face: { mouth: 'o', eyes: 'up' },
  },
  right: {
    hip: [322, 524], lean: 20, tilt: 6,
    backFoot: [202, GROUND_Y], frontFoot: [446, GROUND_Y],
    backFist: [352, 372], frontFist: [612, 308], backBend: 1, frontBend: 1,
    face: { mouth: 'e', eyes: 'normal' },
  },
};

// Qué brazo da el golpe en cada pose (para las líneas de velocidad).
const STRIKE = { left: 'back', down: 'front', up: 'front', right: 'front' };

function mixPose(a, b, t) {
  const o = {};
  for (const k of Object.keys(a)) {
    if (Array.isArray(a[k])) o[k] = lerp2(a[k], b[k], t);
    else if (typeof a[k] === 'number' && !k.endsWith('Bend')) o[k] = lerp(a[k], b[k], t);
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

function kairoSVG(pose, sway, seed, awakened, motion = false, breathe = 0) {
  BOIL = seed % 7; // temblor de línea distinto por frame, como animación a mano
  const p = pose;
  const tor = torso(p.hip, p.lean, breathe);
  const sh = tor.shoulderC, rt = tor.rt, up = tor.up;
  const backSh = add(add(sh, mul(rt, -46)), mul(up, -12));
  const frontSh = add(add(sh, mul(rt, 44)), mul(up, -14));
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
  if (awakened) s += aura([p.hip[0] + 10, p.hip[1]], p.hip[1], seed, '#ff2d4a', '#7a0a2a');
  s += `<g ${awakened ? 'filter="url(#rim)"' : ''}>`;
  s += hd.back;
  const backArm = arm(backSh, p.backFist, true, awakened, p.backBend, motion === 'back');
  s += backArm.svg;
  s += leg(hipBack, p.backFoot, true, 20);
  s += leg(hipFront, p.frontFoot, false, 30);
  s += sashTails(tor.sashKnot, sway);
  s += tor.svg;
  s += hd.front;
  const frontArm = arm(frontSh, p.frontFist, false, awakened, p.frontBend, motion === 'front');
  s += frontArm.svg;
  s += `</g></g></svg>`;
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = { kairoSVG, animationFrames, FRAME_W, FRAME_H, GROUND_Y, POSES, BASE, PAL, head, mulberry };
}

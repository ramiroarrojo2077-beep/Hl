// Kairo: personaje original. Rig 2D en SVG con IK de dos huesos.
// Mira hacia la derecha (hacia BF). Lienzo de FRAME_W x FRAME_H, pies en GROUND_Y.

const FRAME_W = 640;
const FRAME_H = 820;
const GROUND_Y = 780;

const INK = '#16121c';
const PAL = {
  skin: '#f2c9a0', skinShade: '#d9a57c', skinBack: '#d8ad85',
  hair: '#eef2f8', hairShade: '#b9c3d6', hairDeep: '#8e9ab2',
  band: '#d6283a', bandShade: '#9c1626',
  vest: '#1e7a80', vestShade: '#13555a', vestTrim: '#e9c46a',
  pants: '#2f2b3d', pantsShade: '#221f2d', pantsBack: '#262234',
  wrap: '#efe9df', wrapShade: '#c8beb0',
  sash: '#d6283a', sashShade: '#9c1626',
  shoe: '#3b2a22', eye: '#2a6fdb',
};

const deg = (a) => (a * Math.PI) / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const lerp = (a, b, t) => a + (b - a) * t;
const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const P = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;

// Dirección "hacia arriba" del torso según inclinación (grados, + = hacia adelante/derecha).
function upVec(lean) { return [Math.sin(deg(lean)), -Math.cos(deg(lean))]; }
function rightVec(lean) { return [Math.cos(deg(lean)), Math.sin(deg(lean))]; }

// IK de dos huesos. bend = +1 o -1 elige hacia qué lado se dobla la articulación.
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

// Trazo con contorno: primero tinta gruesa, luego color.
function limb(points, width, color, extra = '') {
  const d = 'M' + points.map(P).join(' L');
  return `<path d="${d}" stroke="${INK}" stroke-width="${width + 9}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
    `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none" ${extra}/>`;
}

function circle(c, r, fill, stroke = INK, sw = 5) {
  return `<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function poly(pts, fill, sw = 5, extra = '') {
  return `<path d="M${pts.map(P).join(' L')} Z" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" ${extra}/>`;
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
function blob(pts, fill, sw = 5, extra = '') {
  return `<path d="${smoothClosed(pts)}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" ${extra}/>`;
}

// ---------------------------------------------------------------------------
// Partes
// ---------------------------------------------------------------------------

function leg(hip, foot, back) {
  const { joint: knee } = ik(hip, foot, 118, 118, back ? 1 : -1);
  const pc = back ? PAL.pantsBack : PAL.pants;
  let s = '';
  // Pantalón ancho: muslo y pierna gruesos.
  s += limb([hip, knee], 58, pc);
  s += limb([knee, lerp2(knee, foot, 0.78)], 50, pc);
  // Pliegue del pantalón
  const mid = lerp2(hip, knee, 0.55);
  s += `<path d="M${P(add(mid, [-10, -6]))} Q${P(add(mid, [4, 4]))} ${P(add(mid, [14, -2]))}" stroke="${INK}" stroke-width="3" fill="none" opacity="0.55"/>`;
  // Vendas en el tobillo
  const ankle = lerp2(knee, foot, 0.86);
  s += limb([lerp2(knee, foot, 0.7), ankle], 34, back ? PAL.wrapShade : PAL.wrap);
  for (let i = 0; i < 3; i++) {
    const a = lerp2(lerp2(knee, foot, 0.72), ankle, i / 3 + 0.1);
    s += `<path d="M${P(add(a, [-15, -3]))} L${P(add(a, [15, 3]))}" stroke="${INK}" stroke-width="2.5" opacity="0.5"/>`;
  }
  // Pie (sandalia) apuntando a la derecha
  const f = [foot[0], GROUND_Y - 12];
  s += blob([add(f, [-26, -14]), add(f, [10, -18]), add(f, [40, -6]), add(f, [42, 8]), add(f, [-24, 10])], back ? '#2e2019' : PAL.shoe, 5);
  return s;
}

function arm(shoulder, fist, back, awakened, bend) {
  const { joint: elbow } = ik(shoulder, fist, 98, 92, bend);
  const skin = back ? PAL.skinBack : PAL.skin;
  let s = '';
  s += limb([shoulder, elbow], 48, skin);
  // Antebrazo vendado
  s += limb([elbow, fist], 42, back ? PAL.wrapShade : PAL.wrap);
  const n = 4;
  for (let i = 1; i < n; i++) {
    const a = lerp2(elbow, fist, i / n);
    const dir = sub(fist, elbow); const L = len(dir) || 1;
    const perp = [-dir[1] / L * 20, dir[0] / L * 20];
    const sk = mul(dir, 6 / L);
    s += `<path d="M${P(add(sub(a, perp), sk))} L${P(sub(add(a, perp), sk))}" stroke="${INK}" stroke-width="2.5" opacity="0.45"/>`;
  }
  if (awakened) {
    // Marcas de ki brillando sobre el brazo.
    s += `<path d="M${P(lerp2(shoulder, elbow, 0.15))} L${P(lerp2(shoulder, elbow, 0.5))} L${P(add(lerp2(shoulder, elbow, 0.7), [6, 0]))}" stroke="#ff3150" stroke-width="5" fill="none" stroke-linecap="round" filter="url(#glow)"/>`;
  }
  // Puño
  const dir = sub(fist, elbow); const L = len(dir) || 1; const u = mul(dir, 1 / L);
  const fc = add(fist, mul(u, 6));
  s += circle(fc, 29, skin, INK, 5);
  const perp = [-u[1], u[0]];
  for (let i = -1; i <= 1; i++) {
    const k = add(fc, add(mul(u, 14), mul(perp, i * 9)));
    s += `<path d="M${P(add(k, mul(u, -9)))} L${P(k)}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  }
  return { svg: s, elbow };
}

function torso(hip, lean) {
  const up = upVec(lean), rt = rightVec(lean);
  const sh = add(hip, mul(up, 168));
  const pts = [
    add(hip, mul(rt, -46)), add(hip, mul(rt, 44)),
    add(add(hip, mul(up, 90)), mul(rt, 56)),
    add(sh, mul(rt, 62)), add(add(sh, mul(up, 6)), mul(rt, 20)),
    add(add(sh, mul(up, 6)), mul(rt, -30)), add(sh, mul(rt, -66)),
    add(add(hip, mul(up, 90)), mul(rt, -54)),
  ];
  let s = blob(pts, PAL.vest, 6);
  // Sombra lateral del chaleco
  const shade = [pts[0], pts[7], pts[6], add(sh, mul(rt, -40)), add(add(hip, mul(up, 80)), mul(rt, -30)), add(hip, mul(rt, -24))];
  s += `<path d="${smoothClosed(shade)}" fill="${PAL.vestShade}" opacity="0.9"/>`;
  // Escote en V con el pecho
  const neckL = add(add(sh, mul(up, 4)), mul(rt, -18));
  const neckR = add(add(sh, mul(up, 4)), mul(rt, 26));
  const vTip = add(add(sh, mul(up, -70)), mul(rt, 8));
  s += poly([neckL, neckR, vTip], PAL.skin, 4);
  s += `<path d="M${P(add(vTip, mul(up, 18)))} L${P(add(vTip, mul(up, 46)))}" stroke="${PAL.skinShade}" stroke-width="4"/>`;
  // Ribete dorado
  s += `<path d="M${P(neckL)} L${P(vTip)} L${P(neckR)}" stroke="${PAL.vestTrim}" stroke-width="5" fill="none" stroke-linejoin="round"/>`;
  // Faja roja con nudo y puntas
  const w0 = add(hip, mul(up, 22));
  s += limb([add(w0, mul(rt, -50)), add(w0, mul(rt, 50))], 26, PAL.sash);
  return { svg: s, shoulderC: sh, up, rt, sashKnot: add(w0, mul(rt, -36)) };
}

function sashTails(knot, sway) {
  const t1 = [add(knot, [-6, 6]), add(knot, [-30 + sway * 6, 60]), add(knot, [-18 + sway * 8, 66]), add(knot, [4, 8])];
  const t2 = [add(knot, [-2, 8]), add(knot, [-10 + sway * 4, 78]), add(knot, [4 + sway * 5, 80]), add(knot, [10, 8])];
  return blob(t1, PAL.sashShade, 4) + blob(t2, PAL.sash, 4) + circle(knot, 11, PAL.sash, INK, 4);
}

function head(neckTop, tilt, lean, face, sway, awakened) {
  const ang = lean + tilt;
  const up = upVec(ang), rt = rightVec(ang);
  const HS = 1.34; // escala de cabeza (estilo FNF: cabezas grandes)
  const c = add(neckTop, mul(up, 52 * HS));
  const at = (x, y) => add(add(c, mul(rt, x * HS)), mul(up, -y * HS)); // x a la derecha, y hacia abajo
  let back = '', front = '';

  // Coleta larga detrás (sale de la nuca y fluye a la izquierda).
  const tieP = at(-48, -18);
  const pony = [
    tieP, at(-80, -30 + sway * 4), at(-120, -6 + sway * 8), at(-150, 40 + sway * 10), at(-150, 96 + sway * 6),
    at(-132, 70 + sway * 4), at(-110, 40 + sway * 5), at(-90, 16), at(-56, 2),
  ];
  back += blob(pony, PAL.hair, 5);
  back += `<path d="M${P(at(-70, -8))} Q${P(at(-110, 10 + sway * 6))} ${P(at(-140, 80 + sway * 6))}" stroke="${PAL.hairShade}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  if (awakened) {
    back += `<path d="${smoothClosed([at(-150, 40 + sway * 10), at(-150, 96 + sway * 6), at(-132, 70 + sway * 4), at(-125, 50 + sway * 6)])}" fill="#ff3150" opacity="0.85"/>`;
  }
  // Puntas de la banda flotando
  const knot = at(-50, -42);
  back += blob([knot, at(-96, -58 + sway * 6), at(-140, -40 + sway * 10), at(-104, -36 + sway * 6), at(-56, -30)], PAL.bandShade, 4);
  back += blob([knot, at(-92, -30 + sway * 4), at(-128, 2 + sway * 8), at(-96, -12 + sway * 5), at(-54, -24)], PAL.band, 4);

  // Pelo de atrás (melena).
  const mane = [at(-60, -56), at(-24, -80), at(24, -78), at(54, -48), at(56, -10), at(30, 0), at(-30, 34), at(-74, 30 + sway * 3), at(-96, 6 + sway * 4), at(-84, -30)];
  back += blob(mane, PAL.hairShade, 5);

  // Cara (3/4 mirando a la derecha), mandíbula marcada.
  const faceP = [at(-40, -38), at(10, -52), at(44, -34), at(52, -4), at(48, 24), at(30, 48), at(6, 58), at(-22, 46), at(-40, 16)];
  front += blob(faceP, PAL.skin, 5);
  // Sombra del pómulo/lado
  front += `<path d="${smoothClosed([at(-40, -10), at(-26, -4), at(-18, 30), at(-22, 46), at(-40, 16)])}" fill="${PAL.skinShade}" opacity="0.8"/>`;
  // Oreja
  front += blob([at(-34, -6), at(-48, -14), at(-56, 2), at(-46, 18), at(-34, 14)], PAL.skin, 4);

  // Ojos (3/4: el ojo cercano más grande a la izquierda, el lejano junto a la nariz)
  const eyeCol = awakened ? '#ff2d4a' : PAL.eye;
  const glow = awakened ? 'filter="url(#glow)"' : '';
  const eyeY = face.eyes === 'up' ? -12 : -6;
  const eyeN = at(0, eyeY), eyeF = at(36, eyeY - 1);
  const eyeShape = (e, w, h) => [add(e, mul(rt, -w)), add(e, add(mul(up, h * 0.9), mul(rt, w * 0.1))), add(e, mul(rt, w)), add(e, add(mul(up, -h), mul(rt, w * 0.15)))];
  front += blob(eyeShape(eyeN, 13, 8), '#ffffff', 3.5);
  front += blob(eyeShape(eyeF, 9, 7), '#ffffff', 3);
  const look = face.eyes === 'up' ? add(mul(up, 3), mul(rt, 2)) : mul(rt, 4);
  front += circle(add(eyeN, look), 6.5, eyeCol, INK, 2.5).replace('/>', ` ${glow}/>`);
  front += circle(add(eyeF, look), 5, eyeCol, INK, 2).replace('/>', ` ${glow}/>`);
  front += circle(add(add(eyeN, look), add(mul(up, 2), mul(rt, -2))), 1.8, '#ffffff', 'none', 0);
  // Cejas gruesas: más bajas hacia la nariz (gesto decidido)
  front += `<path d="M${P(at(-16, eyeY - 16))} L${P(at(16, eyeY - 10))}" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>`;
  front += `<path d="M${P(at(28, eyeY - 10))} L${P(at(48, eyeY - 15))}" stroke="${INK}" stroke-width="5.5" stroke-linecap="round"/>`;
  // Nariz (entre los ojos, hacia el lado lejano)
  front += `<path d="M${P(at(24, eyeY + 6))} L${P(at(34, 14))} L${P(at(24, 17))}" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  // Cicatriz en la mejilla cercana
  front += `<path d="M${P(at(-14, 10))} L${P(at(-4, 24))}" stroke="#b56d5a" stroke-width="3.2" stroke-linecap="round"/>`;
  // Boca
  front += mouth(face.mouth, at);
  if (awakened) {
    front += `<path d="M${P(at(-22, 0))} L${P(at(-12, 20))}" stroke="#ff3150" stroke-width="3.5" stroke-linecap="round" filter="url(#glow)"/>`;
    front += `<path d="M${P(at(44, 2))} L${P(at(48, 16))}" stroke="#ff3150" stroke-width="3" stroke-linecap="round" filter="url(#glow)"/>`;
  }

  // Pelo de arriba: mechones blancos peinados hacia atrás (puntas a la izquierda).
  const top = [
    at(60, -36), at(56, -66), at(30, -90), at(-6, -100),
    at(-62, -114 + sway * 3), at(-36, -90),
    at(-96, -88 + sway * 4), at(-58, -66),
    at(-110, -48 + sway * 5), at(-64, -40),
    at(-58, -30), at(-20, -48), at(30, -50),
  ];
  front += blob(top, PAL.hair, 5);
  front += `<path d="M${P(at(30, -80))} Q${P(at(-10, -86))} ${P(at(-50, -100 + sway * 3))}" stroke="${PAL.hairShade}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  front += `<path d="M${P(at(10, -64))} Q${P(at(-30, -70))} ${P(at(-80, -76 + sway * 4))}" stroke="${PAL.hairShade}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  if (awakened) {
    front += `<path d="${smoothClosed([at(-62, -114 + sway * 3), at(-48, -104), at(-50, -96)])}" fill="#ff3150"/>`;
    front += `<path d="${smoothClosed([at(-110, -48 + sway * 5), at(-92, -48), at(-96, -40)])}" fill="#ff3150"/>`;
  }
  // Banda en la frente
  front += `<path d="M${P(at(-56, -40))} Q${P(at(4, -58))} ${P(at(62, -40))}" stroke="${INK}" stroke-width="19" fill="none" stroke-linecap="round"/>`;
  front += `<path d="M${P(at(-56, -40))} Q${P(at(4, -58))} ${P(at(62, -40))}" stroke="${PAL.band}" stroke-width="11" fill="none" stroke-linecap="round"/>`;
  const emb = at(30, -49);
  front += circle(emb, 7, PAL.vestTrim, INK, 2.5);
  front += `<path d="M${P(add(emb, mul(rt, -4)))} L${P(add(emb, mul(rt, 4)))}" stroke="${INK}" stroke-width="2.5"/>`;
  // Mechones que caen por delante de la banda
  front += blob([at(6, -50), at(18, -52), at(14, -26), at(8, -20), at(4, -34)], PAL.hair, 4);
  front += blob([at(46, -46), at(58, -44), at(56, -22), at(50, -16), at(46, -30)], PAL.hair, 4);
  return { back, front, center: c };
}

function mouth(kind, at) {
  switch (kind) {
    case 'a': return blob([at(2, 30), at(30, 28), at(30, 42), at(16, 50), at(4, 42)], '#5a1a22', 4) + `<path d="M${P(at(6, 31))} L${P(at(27, 29))}" stroke="#fff" stroke-width="3.5"/>` + blob([at(10, 44), at(20, 42), at(18, 48)], '#e0607a', 0);
    case 'o': return blob([at(8, 30), at(24, 30), at(26, 44), at(16, 50), at(6, 42)], '#5a1a22', 4);
    case 'e': return blob([at(0, 32), at(32, 28), at(30, 38), at(2, 40)], '#5a1a22', 4) + `<path d="M${P(at(2, 33))} L${P(at(30, 30))}" stroke="#fff" stroke-width="4"/>`;
    case 'grit': return blob([at(0, 32), at(32, 30), at(30, 40), at(2, 41)], '#ffffff', 4) + `<path d="M${P(at(1, 36))} L${P(at(31, 35))}" stroke="${INK}" stroke-width="2"/>` + `<path d="M${P(at(10, 31))} L${P(at(10, 40))} M${P(at(20, 30))} L${P(at(20, 40))}" stroke="${INK}" stroke-width="1.6"/>`;
    case 'smirk': return `<path d="M${P(at(4, 36))} Q${P(at(18, 39))} ${P(at(30, 30))}" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    case 'hurt': return blob([at(4, 36), at(28, 32), at(26, 40), at(6, 42)], '#5a1a22', 4);
    default: return `<path d="M${P(at(6, 36))} L${P(at(28, 33))}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`;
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
      const ang = Math.PI * (1 + t); // de izquierda a derecha por arriba
      const tongue = i % 2 === 0 ? 1 + rnd() * 0.25 : 0.72 + rnd() * 0.08;
      const x = center[0] + Math.cos(ang) * L.r * scale * (i % 2 === 0 ? 0.92 : 1);
      const y = hipY - 40 + Math.sin(ang) * L.h * scale * tongue;
      pts.push([x, y]);
    }
    pts.push([center[0] + L.r * 0.7 * scale, GROUND_Y - 40]);
    pts.push([center[0] - L.r * 0.7 * scale, GROUND_Y - 40]);
    s += `<path d="${smoothClosed(pts)}" fill="${L.col}" opacity="${L.op}" filter="url(#soft)"/>`;
  }
  // Chispas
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
  hip: [292, 520], lean: 4, tilt: 0,
  backFoot: [205, GROUND_Y], frontFoot: [385, GROUND_Y],
  backFist: [345, 352], frontFist: [400, 322],
  backBend: 1, frontBend: 1,
  face: { mouth: 'closed', eyes: 'normal' },
};

const POSES = {
  idle: BASE,
  left: {
    hip: [262, 524], lean: -14, tilt: -6,
    backFoot: [180, GROUND_Y], frontFoot: [372, GROUND_Y],
    backFist: [92, 318], frontFist: [318, 360], backBend: 1, frontBend: 1,
    face: { mouth: 'a', eyes: 'normal' },
  },
  down: {
    hip: [294, 596], lean: 20, tilt: 8,
    backFoot: [170, GROUND_Y], frontFoot: [430, GROUND_Y],
    backFist: [318, 470], frontFist: [432, 712], backBend: 1, frontBend: -1,
    face: { mouth: 'grit', eyes: 'normal' },
  },
  up: {
    hip: [296, 500], lean: 2, tilt: -14,
    backFoot: [215, GROUND_Y], frontFoot: [372, GROUND_Y],
    backFist: [232, 470], frontFist: [372, 120], backBend: -1, frontBend: 1,
    face: { mouth: 'o', eyes: 'up' },
  },
  right: {
    hip: [318, 522], lean: 16, tilt: 4,
    backFoot: [205, GROUND_Y], frontFoot: [440, GROUND_Y],
    backFist: [352, 372], frontFist: [596, 314], backBend: 1, frontBend: 1,
    face: { mouth: 'e', eyes: 'normal' },
  },
};

function mixPose(a, b, t) {
  const o = {};
  for (const k of Object.keys(a)) {
    if (Array.isArray(a[k])) o[k] = lerp2(a[k], b[k], t);
    else if (typeof a[k] === 'number' && !k.endsWith('Bend')) o[k] = lerp(a[k], b[k], t);
    else o[k] = t < 0.5 ? a[k] : b[k];
  }
  return o;
}

// Frames de cada animación: lista de {pose, sway, seed}.
function animationFrames(name) {
  const frames = [];
  if (name === 'idle') {
    const bob = [0, 5, 10, 12, 9, 5, 2, 0];
    bob.forEach((b, i) => {
      const p = JSON.parse(JSON.stringify(BASE));
      p.hip = [p.hip[0], p.hip[1] + b];
      p.backFist = [p.backFist[0], p.backFist[1] + b * 0.8];
      p.frontFist = [p.frontFist[0], p.frontFist[1] + b * 0.7];
      frames.push({ pose: p, sway: Math.sin(i / bob.length * Math.PI * 2), seed: 100 + i });
    });
    return frames;
  }
  const target = POSES[name];
  // Golpe: sobre-extensión, llegada y asentamiento.
  const ts = [1.12, 1.04, 1.0, 0.98];
  ts.forEach((t, i) => {
    frames.push({ pose: mixPose(BASE, target, t), sway: [-0.8, -0.3, 0.2, 0.5][i], seed: 200 + i + name.length * 10 });
  });
  return frames;
}

function kairoSVG(pose, sway, seed, awakened) {
  const p = pose;
  const tor = torso(p.hip, p.lean);
  const sh = tor.shoulderC, rt = tor.rt, up = tor.up;
  const backSh = add(add(sh, mul(rt, -44)), mul(up, -10));
  const frontSh = add(add(sh, mul(rt, 40)), mul(up, -10));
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
  if (awakened) s += aura([p.hip[0] + 10, p.hip[1]], p.hip[1], seed, '#ff2d4a', '#7a0a2a');
  s += `<g ${awakened ? 'filter="url(#rim)"' : ''}>`;
  s += hd.back;
  // Brazo y pierna de atrás
  const backArm = arm(backSh, p.backFist, true, awakened, p.backBend);
  s += backArm.svg;
  s += leg(hipBack, p.backFoot, true);
  s += leg(hipFront, p.frontFoot, false);
  s += sashTails(tor.sashKnot, sway);
  // Cuello
  s += limb([sh, neckTop], 40, PAL.skin);
  s += tor.svg;
  // Hombro delantero (deltoide)
  s += hd.front;
  const frontArm = arm(frontSh, p.frontFist, false, awakened, p.frontBend);
  s += frontArm.svg;
  s += `</g></svg>`;
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = { kairoSVG, animationFrames, FRAME_W, FRAME_H, GROUND_Y, POSES, BASE, PAL, head, mulberry };
}

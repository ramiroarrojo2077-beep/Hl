// Arte de los diálogos de la semana: retratos de Kairo (busto, varias expresiones)
// y las cajas de texto. Los retratos salen del mismo rig que el personaje, así que
// se ven iguales a como se mueve en la canción.
const K = require('./kairo.cjs');

// Recorte del busto en coordenadas de la pose (ver kairo.cjs: PAD=100, PAD_TOP=70).
const CROP = { x: -60, y: 106, w: 600, h: 480 };
const PAD = 100, PAD_TOP = 70;

// Expresiones: cara, brazos y forma. Los puños usan las mismas reglas de codo que el juego.
const EXPRESSIONS = {
  calm: { face: { mouth: '', eyes: 'closed' }, backFist: [338, 452], frontFist: [372, 446], tilt: 4 },
  smirk: { face: { mouth: 'smirk', eyes: 'normal', brow: 'raised' } },
  talk: { face: { mouth: 'a', eyes: 'normal' } },
  grin: { face: { mouth: 'e', eyes: 'normal', brow: 'raised' }, frontFist: [430, 300], tilt: -6 },
  serious: { face: { mouth: '', eyes: 'normal', brow: 'angry' }, frontFist: [396, 452] },
  surprised: { face: { mouth: 'o', eyes: 'normal', brow: 'raised' }, backFist: [330, 470], frontFist: [400, 470], tilt: 6 },
  angry: { face: { mouth: 'grit', eyes: 'normal', brow: 'angry' }, frontFist: [438, 330], tilt: 4 },
  shout: { face: { mouth: 'o', eyes: 'normal', brow: 'angry' }, frontFist: [478, 286], lean: 12, tilt: -10 },
  awakened: { face: { mouth: 'grit', eyes: 'normal', brow: 'angry' }, awakened: true, frontFist: [438, 330], tilt: 4 },
  awakenedTalk: { face: { mouth: 'a', eyes: 'normal', brow: 'angry' }, awakened: true },
};
const POP = [1.05, 1.02, 1.0]; // cuadros de entrada de cada expresión

function portraitSVG(expr, frame) {
  const e = EXPRESSIONS[expr];
  const pose = JSON.parse(JSON.stringify(K.BASE));
  pose.face = e.face;
  if (e.backFist) pose.backFist = e.backFist;
  if (e.frontFist) pose.frontFist = e.frontFist;
  if (e.tilt !== undefined) pose.tilt = e.tilt;
  if (e.lean !== undefined) pose.lean = e.lean;
  const svg = K.kairoSVG(pose, 0.3 * (frame - 1), 400 + frame * 3 + expr.length, !!e.awakened, false, 0);
  // Recortar el busto y aplicar el "pop" de entrada (escala desde abajo al centro).
  const s = POP[frame];
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const cx = CROP.w / 2, cy = CROP.h;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CROP.w}" height="${CROP.h}" viewBox="0 0 ${CROP.w} ${CROP.h}">
    <g transform="translate(${cx},${cy}) scale(${s}) translate(${-cx},${-cy}) translate(${-(CROP.x + PAD)},${-(CROP.y + PAD_TOP)})">${inner}</g></svg>`;
}

// ---------------------------------------------------------------------------
// Cajas de texto: panel de 1180x210 con una placa con el nombre arriba.
// ---------------------------------------------------------------------------
const BOX = { w: 1180, h: 210, top: 44, pad: 14 };
const BOX_W = BOX.w + BOX.pad * 2, BOX_H = BOX.top + BOX.h + BOX.pad;
const BOX_STYLES = {
  kairo: { name: 'KAIRO', side: 'left', bg0: '#1d2550', bg1: '#0f1430', edge: '#f2b950', accent: '#e3303f', tag0: '#ff4a58', tag1: '#b41a2c', glow: false },
  bf: { name: 'BOYFRIEND', side: 'right', bg0: '#1b2c4c', bg1: '#0d1628', edge: '#8fe3f5', accent: '#31b0d1', tag0: '#4fd0ee', tag1: '#1d7ea0', glow: false },
  'kairo-aw': { name: 'KAIRO', side: 'left', bg0: '#3a0b1c', bg1: '#14030a', edge: '#ff5a72', accent: '#ff2448', tag0: '#ff2448', tag1: '#6e0a1e', glow: true },
};
// enter: el panel se despliega; switch: pequeño rebote al cambiar quién habla; idle: quieto.
const BOX_ANIMS = { enter: [[0.12, 0.25], [0.5, 0.7], [0.92, 1], [1.04, 1], [1, 1]], switch: [[1.03, 1], [1.01, 1], [1, 1]], idle: [[1, 1]] };

function boxSVG(style, sy, alpha) {
  const S = BOX_STYLES[style];
  const x0 = BOX.pad, y0 = BOX.top, w = BOX.w, h = BOX.h;
  const cy = y0 + h / 2;
  const tagW = S.name.length * 26 + 70, tagH = 50;
  const tagX = S.side === 'left' ? x0 + 46 : x0 + w - 46 - tagW;
  const glow = S.glow ? 'filter="url(#bglow)"' : '';
  // Emblema de ki tenue en la esquina (el mismo símbolo del piso de la arena).
  const ex = S.side === 'left' ? x0 + w - 110 : x0 + 110, ey = y0 + h - 70;
  const emblem = `<g opacity="0.12" stroke="${S.edge}" stroke-width="6" fill="none">
    <circle cx="${ex}" cy="${ey}" r="48"/><path d="M${ex - 30},${ey + 6} Q${ex},${ey - 44} ${ex + 30},${ey + 6} Q${ex},${ey - 10} ${ex - 30},${ey + 6}Z"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BOX_W}" height="${BOX_H}" viewBox="0 0 ${BOX_W} ${BOX_H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S.bg0}"/><stop offset="1" stop-color="${S.bg1}"/></linearGradient>
    <linearGradient id="tag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${S.tag0}"/><stop offset="1" stop-color="${S.tag1}"/></linearGradient>
    <filter id="bglow" x="-10%" y="-30%" width="120%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="7" flood-color="#ff2448" flood-opacity="0.95"/></filter>
  </defs>
  <g opacity="${alpha}" transform="translate(0,${cy}) scale(1,${sy}) translate(0,${-cy})">
    <rect x="${x0 + 6}" y="${y0 + 10}" width="${w}" height="${h}" rx="26" fill="#000" opacity="0.35"/>
    <rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="26" fill="url(#bg)" stroke="#16121c" stroke-width="8" ${glow}/>
    <rect x="${x0 + 10}" y="${y0 + 10}" width="${w - 20}" height="${h - 20}" rx="18" fill="none" stroke="${S.edge}" stroke-width="4"/>
    <rect x="${x0 + 20}" y="${y0 + 20}" width="${w - 40}" height="${h - 40}" rx="12" fill="none" stroke="${S.accent}" stroke-width="2" opacity="0.7"/>
    <path d="M${x0 + 30},${y0 + h - 30} l26,0 M${x0 + w - 56},${y0 + 30} l26,0" stroke="${S.edge}" stroke-width="4" stroke-linecap="round"/>
    ${emblem}
    <g ${glow}>
      <path d="M${tagX + 14},${y0 - 30} L${tagX + tagW},${y0 - 30} L${tagX + tagW - 14},${y0 - 30 + tagH} L${tagX},${y0 - 30 + tagH} Z" fill="url(#tag)" stroke="#16121c" stroke-width="6" stroke-linejoin="round"/>
      <path d="M${tagX + 20},${y0 - 22} L${tagX + tagW - 8},${y0 - 22}" stroke="#fff" stroke-width="3" opacity="0.35"/>
      <text x="${tagX + tagW / 2}" y="${y0 + 8}" text-anchor="middle" font-family="Inter Display, Inter, sans-serif" font-weight="900" font-style="italic" font-size="34"
        letter-spacing="3" fill="#fff" stroke="#16121c" stroke-width="7" paint-order="stroke">${S.name}</text>
    </g>
  </g></svg>`;
}

module.exports = { EXPRESSIONS, POP, CROP, portraitSVG, BOX, BOX_W, BOX_H, BOX_STYLES, BOX_ANIMS, boxSVG };

// Hoja de diseño de Kairo (cuerpo entero, expresiones, paleta y forma despertada).
// Uso: node design_sheet.cjs <salida.png>
const { chromium } = require('playwright');
const K = require('./kairo.cjs');

const W = 2400, H = 1500;
const DEFS = `<defs>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="rim" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#ff2d4a" flood-opacity="0.9"/></filter>
</defs>`;

function body(x, y, scale, awakened, pose = K.BASE, seed = 3) {
  const inner = K.kairoSVG(pose, 0.2, seed, awakened).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '').replace(/<defs>[\s\S]*?<\/defs>/, '');
  return `<g transform="translate(${x},${y}) scale(${scale})">${inner}</g>`;
}
function headAt(cx, cy, scale, face, awakened) {
  const hd = K.head([0, 0], 0, 0, face, 0.2, awakened);
  const c = hd.center;
  return `<g transform="translate(${cx - c[0] * scale},${cy - c[1] * scale}) scale(${scale})">${hd.back}${hd.front}</g>`;
}
const label = (x, y, t, size = 34, anchor = 'middle', col = '#2a2238') =>
  `<text x="${x}" y="${y}" font-family="Trebuchet MS, Verdana, sans-serif" font-weight="700" font-size="${size}" fill="${col}" text-anchor="${anchor}">${t}</text>`;

let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${DEFS}`;
s += `<rect width="${W}" height="${H}" fill="#f4eee4"/>`;
s += `<rect x="0" y="0" width="${W}" height="110" fill="#26335f"/>`;
s += label(60, 74, 'KAIRO — hoja de diseño', 54, 'start', '#f2b950');
s += label(W - 60, 74, 'rival original · Semana Kairo', 30, 'end', '#ffffff');

// Cuerpo entero: normal y despertado.
s += body(-60, 110, 1.18, false);
s += label(450, 1240, 'Forma base', 38);
s += body(720, 110, 1.18, true, K.BASE, 5);
s += label(1230, 1240, 'Despertado (Límite Roto)', 38);

// Expresiones.
const faces = [
  [{ mouth: 'smirk', eyes: 'normal' }, 'confiado'],
  [{ mouth: 'a', eyes: 'normal' }, 'canta'],
  [{ mouth: 'grit', eyes: 'normal' }, 'furioso'],
  [{ mouth: 'o', eyes: 'up' }, 'grito'],
  [{ mouth: 'hurt', eyes: 'normal' }, 'perdiendo'],
];
s += label(1990, 170, 'Expresiones', 38);
faces.forEach(([f, name], i) => {
  const col = i < 3 ? i : i - 3, row = i < 3 ? 0 : 1;
  const cx = (row ? 1850 : 1720) + col * 270, cy = 340 + row * 320;
  s += `<rect x="${cx - 120}" y="${cy - 125}" width="240" height="240" rx="18" fill="#ffffff" stroke="#2a2238" stroke-width="3"/>`;
  s += headAt(cx + 34, cy + 2, 0.5, f, false);
  s += label(cx, cy + 160, name, 26);
});

// Paleta.
const P = K.PAL;
const sw = [['piel', P.skin], ['pelo', P.hair], ['bufanda', P.scarf], ['chaqueta', P.jacket], ['oro', P.gold], ['pantalón', P.pants], ['ojos', P.eye], ['ki', P.ki]];
s += label(60, 1320, 'Paleta', 34, 'start');
sw.forEach(([n, c], i) => {
  const x = 60 + i * 205;
  s += `<rect x="${x}" y="1345" width="80" height="80" rx="12" fill="${c}" stroke="#2a2238" stroke-width="3"/>`;
  s += label(x + 92, 1380, n, 24, 'start');
  s += label(x + 92, 1412, c, 20, 'start', '#6a6070');
});

// Notas de diseño.
const notes = [
  'Pelo blanco peinado hacia atrás + coleta con lazo dorado',
  'Bufanda carmesí larga: marca su silueta y su movimiento',
  'Chaqueta cruzada azul marino, hombrera dorada de un lado',
  'Marca de ki roja bajo el ojo (se enciende al despertar)',
  'Despertado: aura roja, ojos rojos, la bufanda arde',
];
s += label(1610, 960, 'Rasgos clave', 32, 'start');
notes.forEach((n, i) => { s += label(1610, 1005 + i * 40, '· ' + n, 22, 'start', '#3a3248'); });
s += '</svg>';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  await page.setViewportSize({ width: W, height: H });
  await page.setContent(`<html><body style="margin:0">${s}</body></html>`);
  await page.locator('svg').first().screenshot({ path: process.argv[2] });
  await browser.close();
})();

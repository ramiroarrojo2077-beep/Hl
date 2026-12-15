// Renderiza los extras del mod: íconos, título del Modo Historia, ícono del mod y escenario.
// Uso: node render_extras.cjs <dir_salida>
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const K = require('./kairo.cjs');

const DEFS = `<defs>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
</defs>`;

function headSVG(w, h, face, awakened, scale, cx, cy) {
  // La cabeza del rig se dibuja relativa al cuello; la centramos en el lienzo.
  const hd = K.head([0, 0], 0, 0, face, 0.2, awakened);
  const c = hd.center;
  const tx = cx - c[0] * scale, ty = cy - c[1] * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${DEFS}
    <g transform="translate(${tx},${ty}) scale(${scale})">${hd.back}${hd.front}</g></svg>`;
}

function titleSVG() {
  const w = 420, h = 96;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffd6dc"/></linearGradient></defs>
    <text x="${w / 2}" y="68" text-anchor="middle" font-family="Inter Display, Inter, sans-serif" font-weight="900" font-size="50"
      letter-spacing="3" fill="url(#g)" stroke="#16121c" stroke-width="10" paint-order="stroke" font-style="italic">SEMANA KAIRO</text>
  </svg>`;
}

function modIconSVG() {
  const w = 362, h = 350;
  const hd = K.head([0, 0], 0, 0, { mouth: 'smirk', eyes: 'normal' }, 0.4, true);
  const c = hd.center, s = 1.12;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${DEFS}
    <defs><radialGradient id="bg" cx="0.5" cy="0.45" r="0.7"><stop offset="0" stop-color="#ff4d6a"/><stop offset="0.55" stop-color="#8d0f2e"/><stop offset="1" stop-color="#2a0614"/></radialGradient></defs>
    <rect width="${w}" height="${h}" rx="36" fill="url(#bg)"/>
    <g transform="translate(${w / 2 - c[0] * s + 10},${h / 2 - c[1] * s + 6}) scale(${s})">${hd.back}${hd.front}</g>
    <text x="${w / 2}" y="${h - 22}" text-anchor="middle" font-family="Inter Display, Inter, sans-serif" font-weight="900" font-size="46" font-style="italic"
      fill="#fff" stroke="#16121c" stroke-width="9" paint-order="stroke">KAIRO</text></svg>`;
}

// ---------------------------------------------------------------------------
// Escenario: meseta en la montaña al atardecer (3 capas para paralaje).
// ---------------------------------------------------------------------------

function ridge(seed, w, baseY, amp, step, jag) {
  const rnd = K.mulberry(seed);
  let d = `M0,${baseY}`;
  let y = baseY;
  for (let x = 0; x <= w; x += step) {
    y = baseY - amp * (0.5 + 0.5 * Math.sin(x / (w / 3.3) + seed)) - rnd() * jag;
    d += ` L${x},${y.toFixed(1)}`;
  }
  return d + ` L${w},${baseY + 2000} L0,${baseY + 2000} Z`;
}

function skySVG() {
  const w = 3400, h = 1800;
  const rnd = K.mulberry(42);
  let stars = '';
  for (let i = 0; i < 140; i++) {
    const x = rnd() * w, y = rnd() * h * 0.45, r = 0.8 + rnd() * 2.2;
    stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#fff" opacity="${(0.3 + rnd() * 0.6).toFixed(2)}"/>`;
  }
  let clouds = '';
  for (let i = 0; i < 9; i++) {
    const x = rnd() * w, y = 600 + rnd() * 500, cw = 300 + rnd() * 500;
    clouds += `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${cw.toFixed(0)}" height="${(14 + rnd() * 16).toFixed(0)}" rx="12" fill="#ffb38a" opacity="0.35"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1b1033"/><stop offset="0.38" stop-color="#4b1f5e"/>
        <stop offset="0.62" stop-color="#c2456a"/><stop offset="0.8" stop-color="#ff8a5c"/><stop offset="1" stop-color="#ffc27a"/>
      </linearGradient>
      <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff4d6"/><stop offset="0.35" stop-color="#ffd27a" stop-opacity="0.9"/><stop offset="1" stop-color="#ff8a5c" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#sky)"/>
    ${stars}
    <circle cx="${w * 0.52}" cy="${h * 0.78}" r="520" fill="url(#sun)"/>
    <circle cx="${w * 0.52}" cy="${h * 0.78}" r="150" fill="#fff0c8"/>
    ${clouds}
  </svg>`;
}

function mountainsSVG() {
  const w = 3400, h = 1000;
  const rnd = K.mulberry(7);
  let rocks = '';
  // Rocas flotando (energía de la zona).
  for (const [x, y, s] of [[520, 230, 1.0], [2750, 180, 1.3], [1700, 120, 0.6], [1150, 300, 0.45], [3050, 380, 0.5]]) {
    rocks += `<g transform="translate(${x},${y}) scale(${s})">
      <path d="M-120,0 L120,0 L80,40 L30,140 L-20,90 L-70,60 Z" fill="#3b2541" stroke="#1a1022" stroke-width="6"/>
      <path d="M-120,0 L120,0 L100,-18 L-90,-22 Z" fill="#6f8f5a" stroke="#1a1022" stroke-width="6"/>
    </g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <path d="${ridge(3, w, 640, 300, 60, 60)}" fill="#7a3d72" opacity="0.85"/>
    <path d="${ridge(9, w, 760, 260, 45, 50)}" fill="#55275a"/>
    <path d="${ridge(15, w, 880, 160, 35, 30)}" fill="#3a1a43"/>
    ${rocks}
  </svg>`;
}

function floorSVG() {
  const w = 3200, h = 900;
  const top = 170; // altura (dentro de la imagen) de la superficie donde pisan
  const rnd = K.mulberry(99);
  let cracks = '';
  for (let i = 0; i < 26; i++) {
    const x = rnd() * w, y = top + 30 + rnd() * 400;
    cracks += `<path d="M${x.toFixed(0)},${y.toFixed(0)} l${(rnd() * 80 - 40).toFixed(0)},${(10 + rnd() * 20).toFixed(0)} l${(rnd() * 60 - 30).toFixed(0)},${(10 + rnd() * 20).toFixed(0)}" stroke="#2a1d26" stroke-width="5" fill="none" opacity="0.6"/>`;
  }
  // Losas del círculo de combate (en perspectiva, varias filas)
  let tiles = '';
  const rows = [[top + 4, top + 95], [top + 95, top + 205], [top + 205, top + 330]];
  rows.forEach(([y0, y1], r) => {
    const n = 14 + r * 2;
    const spread0 = 1 + r * 0.14, spread1 = 1 + (r + 1) * 0.14;
    const cx = w / 2, half = 1240;
    for (let i = 0; i < n; i++) {
      const a = -half + (2 * half) * i / n, b = -half + (2 * half) * (i + 1) / n;
      const pts = [[cx + a * spread0, y0], [cx + b * spread0, y0], [cx + b * spread1, y1], [cx + a * spread1, y1]];
      tiles += `<path d="M${pts.map(p => p.map(v => v.toFixed(0)).join(',')).join(' L')} Z" fill="${(i + r) % 2 ? '#a88f86' : '#9a8279'}" stroke="#2a1d26" stroke-width="5"/>`;
    }
  });
  const pillar = (x, hgt, broken) => `
    <rect x="${x}" y="${top - hgt}" width="110" height="${hgt + 20}" fill="#b6a199" stroke="#1d141b" stroke-width="7"/>
    <rect x="${x + 70}" y="${top - hgt}" width="40" height="${hgt + 20}" fill="#8d7a73"/>
    <rect x="${x - 18}" y="${top - 10}" width="146" height="34" fill="#9a8279" stroke="#1d141b" stroke-width="7"/>
    ${broken ? `<path d="M${x},${top - hgt} L${x + 40},${top - hgt - 40} L${x + 70},${top - hgt - 10} L${x + 110},${top - hgt - 30} L${x + 110},${top - hgt} Z" fill="#b6a199" stroke="#1d141b" stroke-width="7"/>` :
      `<rect x="${x - 18}" y="${top - hgt - 30}" width="146" height="34" fill="#9a8279" stroke="#1d141b" stroke-width="7"/>`}
    <path d="M${x + 110},${top - hgt + 40} q40,60 10,140 q-20,50 20,110" stroke="#d6283a" stroke-width="16" fill="none" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs><linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6f6b"/><stop offset="1" stop-color="#3d2a33"/></linearGradient></defs>
    ${pillar(120, 520, false)}${pillar(380, 330, true)}${pillar(2660, 470, true)}${pillar(2940, 600, false)}
    <path d="M-20,${top} L${w + 20},${top} L${w + 20},${h} L-20,${h} Z" fill="url(#rock)" stroke="#1d141b" stroke-width="8"/>
    <rect x="-20" y="${top}" width="${w + 40}" height="16" fill="#c7a89c"/>
    ${tiles}
    ${cracks}
  </svg>`;
}

async function shot(page, svg, w, h, file) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page.locator('svg').first().screenshot({ path: file, omitBackground: true });
}

async function main() {
  const out = process.argv[2];
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  await shot(page, headSVG(150, 150, { mouth: 'smirk', eyes: 'normal' }, false, 0.56, 86, 88), 150, 150, path.join(out, 'icon_normal.png'));
  await shot(page, headSVG(150, 150, { mouth: 'hurt', eyes: 'normal' }, false, 0.56, 86, 92), 150, 150, path.join(out, 'icon_losing.png'));
  await shot(page, headSVG(150, 150, { mouth: 'grit', eyes: 'normal' }, true, 0.56, 86, 88), 150, 150, path.join(out, 'icon_aw_normal.png'));
  await shot(page, headSVG(150, 150, { mouth: 'hurt', eyes: 'normal' }, true, 0.56, 86, 92), 150, 150, path.join(out, 'icon_aw_losing.png'));
  await shot(page, headSVG(240, 240, { mouth: 'smirk', eyes: 'normal' }, false, 0.9, 136, 136), 240, 240, path.join(out, 'pixel_src.png'));
  await shot(page, titleSVG(), 420, 96, path.join(out, 'title.png'));
  await shot(page, modIconSVG(), 362, 350, path.join(out, 'mod_icon.png'));
  await shot(page, skySVG(), 3400, 1800, path.join(out, 'sky.png'));
  await shot(page, mountainsSVG(), 3400, 1000, path.join(out, 'mountains.png'));
  await shot(page, floorSVG(), 3200, 900, path.join(out, 'floor.png'));
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });

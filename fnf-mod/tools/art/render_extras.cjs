// Renderiza los extras del mod: íconos, título del Modo Historia, ícono del mod y escenario.
// Uso: node render_extras.cjs <dir_salida>
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const K = require('./kairo.cjs');
const ST = require('./stage.cjs');

const DEFS = `<defs>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
</defs>`;

function headSVG(w, h, face, awakened, scale, cx, cy, form = 'normal') {
  // La cabeza del rig se dibuja relativa al cuello; la centramos en el lienzo.
  const hd = K.withForm(form, () => K.head([0, 0], 0, 0, face, 0.2, awakened));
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
  await shot(page, headSVG(150, 150, { mouth: 'e', eyes: 'normal', brow: 'angry' }, true, 0.5, 80, 98, 'demon'), 150, 150, path.join(out, 'icon_dm_normal.png'));
  await shot(page, headSVG(150, 150, { mouth: 'grit', eyes: 'normal', brow: 'angry' }, true, 0.5, 80, 100, 'demon'), 150, 150, path.join(out, 'icon_dm_losing.png'));
  await shot(page, headSVG(240, 240, { mouth: 'smirk', eyes: 'normal' }, false, 0.9, 136, 136), 240, 240, path.join(out, 'pixel_src.png'));
  await shot(page, titleSVG(), 420, 96, path.join(out, 'title.png'));
  await shot(page, modIconSVG(), 362, 350, path.join(out, 'mod_icon.png'));
  // Escenario (tamaños = píxeles del mundo; ver STAGE_LAYERS en build_mod.py).
  const L = JSON.parse(fs.readFileSync(path.join(__dirname, 'stage_layers.json'), 'utf8'));
  const sz = (n) => L[n].size;
  await shot(page, ST.skySVG(...sz('sky')), ...sz('sky'), path.join(out, 'sky.png'));
  await shot(page, ST.farSVG(...sz('far')), ...sz('far'), path.join(out, 'far.png'));
  await shot(page, ST.midSVG(...sz('mountains')), ...sz('mountains'), path.join(out, 'mountains.png'));
  await shot(page, ST.templeSVG(...sz('temple')), ...sz('temple'), path.join(out, 'temple.png'));
  await shot(page, ST.floorSVG(...sz('floor'), L.floor.surface), ...sz('floor'), path.join(out, 'floor.png'));
  await shot(page, ST.brazierSVG(...sz('brazier')), ...sz('brazier'), path.join(out, 'brazier.png'));
  await shot(page, ST.foregroundSVG(...sz('foreground')), ...sz('foreground'), path.join(out, 'foreground.png'));
  for (let i = 0; i < 4; i++) await shot(page, ST.crowdFrame(...sz('crowd'), i), ...sz('crowd'), path.join(out, `crowd_${i}.png`));
  for (let i = 0; i < 8; i++) await shot(page, ST.fireFrame(...sz('fire'), i), ...sz('fire'), path.join(out, `fire_${i}.png`));
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });

// Renderiza cada frame de Kairo a PNG transparente con Chromium.
// Uso: node render.cjs <dir_salida> [--sheet]
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const K = require('./kairo.cjs');

const ANIMS = ['idle', 'left', 'down', 'up', 'right'];

async function main() {
  const out = process.argv[2];
  const sheet = process.argv.includes('--sheet');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: K.FRAME_W, height: K.FRAME_H }, deviceScaleFactor: 1 });
  const manifest = [];
  for (const awakened of [false, true]) {
    for (const anim of ANIMS) {
      const frames = K.animationFrames(anim);
      for (let i = 0; i < frames.length; i++) {
        if (sheet && i !== (anim === 'idle' ? 0 : (process.argv.includes('--f0') ? 0 : 2))) continue;
        const f = frames[i];
        K.REACH_WARN.length = 0;
        const svg = K.kairoSVG(f.pose, f.sway, f.seed, awakened, f.motion, f.breathe);
        if (K.REACH_WARN.length) console.warn(`aviso: ${anim} frame ${i}: puño fuera de alcance por ${K.REACH_WARN.join(', ')} px`);
        await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
        const file = path.join(out, `${awakened ? 'aw' : 'n'}_${anim}_${i}.png`);
        await page.locator('svg').screenshot({ path: file, omitBackground: true });
        manifest.push({ file, anim, index: i, awakened });
      }
    }
  }
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });

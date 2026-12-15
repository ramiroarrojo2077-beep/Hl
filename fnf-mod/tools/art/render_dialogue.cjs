// Renderiza retratos y cajas de diálogo a PNG. Uso: node render_dialogue.cjs <dir_salida>
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const D = require('./dialogue.cjs');

async function main() {
  const out = process.argv[2];
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const manifest = { portraits: [], boxes: [] };
  const shot = async (svg, w, h, file) => {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
    await page.locator('svg').first().screenshot({ path: file, omitBackground: true });
  };
  for (const expr of Object.keys(D.EXPRESSIONS)) {
    for (let i = 0; i < D.POP.length; i++) {
      const file = path.join(out, `portrait_${expr}_${i}.png`);
      await shot(D.portraitSVG(expr, i), D.CROP.w, D.CROP.h, file);
      manifest.portraits.push({ file, expr, index: i });
    }
  }
  for (const style of Object.keys(D.BOX_STYLES)) {
    for (const [anim, frames] of Object.entries(D.BOX_ANIMS)) {
      for (let i = 0; i < frames.length; i++) {
        const file = path.join(out, `box_${style}_${anim}_${i}.png`);
        await shot(D.boxSVG(style, frames[i][0], frames[i][1]), D.BOX_W, D.BOX_H, file);
        manifest.boxes.push({ file, style, anim, index: i });
      }
    }
  }
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });

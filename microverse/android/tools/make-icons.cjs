/**
 * Renders the launcher icons (legacy square + adaptive foreground; minSdk 26 always uses the adaptive one) from the app logo.
 * Usage: node android/tools/make-icons.cjs   (needs Playwright; outputs are committed)
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const RES = path.join(__dirname, "..", "app", "src", "main", "res");
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

const logo = (size) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}">
  <defs>
    <radialGradient id="lg" cx="40%" cy="35%" r="65%"><stop offset="0" stop-color="#bfe6ff"/><stop offset="0.5" stop-color="#2f8cff"/><stop offset="1" stop-color="#0a2a5a"/></radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#2f8cff" stop-opacity="0.45"/><stop offset="1" stop-color="#2f8cff" stop-opacity="0"/></radialGradient>
  </defs>
  <circle cx="16" cy="16" r="11" fill="url(#glow)"/>
  <ellipse cx="16" cy="16" rx="14.5" ry="5.6" fill="none" stroke="#5fd4ff" stroke-width="1.2" transform="rotate(-28 16 16)" opacity="0.9"/>
  <circle cx="16" cy="16" r="6.5" fill="url(#lg)"/>
  <circle cx="27.2" cy="10.4" r="1.7" fill="#e6f6ff"/>
</svg>`;
const bg = "radial-gradient(circle at 50% 30%, #12233f 0%, #070b13 70%)";

async function render(page, file, px, html) {
  await page.setViewportSize({ width: px, height: px });
  await page.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, omitBackground: true });
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [d, k] of Object.entries(DENS)) {
    const s = Math.round(48 * k);
    const inner = Math.round(s * 0.78);
    const box = (radius) => `<div style="width:${s}px;height:${s}px;border-radius:${radius};background:${bg};display:grid;place-items:center;overflow:hidden">${logo(inner)}</div>`;
    await render(page, path.join(RES, `mipmap-${d}`, "ic_launcher.png"), s, box("22%"));
    // adaptive foreground: 108dp canvas, logo inside the 66dp safe zone
    const f = Math.round(108 * k);
    await render(page, path.join(RES, `mipmap-${d}`, "ic_launcher_foreground.png"), f, `<div style="width:${f}px;height:${f}px;display:grid;place-items:center">${logo(Math.round(66 * k))}</div>`);
  }
  await render(page, path.join(__dirname, "..", "..", "docs", "icon-512.png"), 512, `<div style="width:512px;height:512px;border-radius:22%;background:${bg};display:grid;place-items:center">${logo(400)}</div>`);
  await browser.close();
  console.log("icons written");
})();

/**
 * Generates explorer thumbnails (public/thumbs/<id>.jpg) by running every library experiment in the
 * real app (dev server must be running: npm run dev) and capturing the 3D view at its key moment.
 * Usage: node scripts/thumbs.cjs [baseUrl] [id ...]
 */
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const base = process.argv[2] || "http://localhost:5173/";
const only = process.argv.slice(3);
const out = path.join(__dirname, "..", "public", "thumbs");
fs.mkdirSync(out, { recursive: true });

(async () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "src", "data", "library.ts"), "utf8");
  const entries = [...src.matchAll(/id: "([^"]+)", title: "[^"]+", question: "([^"]+)"/g)].map((m) => ({ id: m[1], q: m[2] }));
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 1 });
  await page.addInitScript(() => localStorage.setItem("mv.settings", JSON.stringify({ quality: "advanced", complexity: "intermediate", onboarded: true })));
  for (const e of entries) {
    if (only.length && !only.includes(e.id)) continue;
    await page.goto(base);
    await page.fill("textarea", e.q);
    await page.click('button:has-text("Simular")');
    await page.waitForSelector("text=Ejecutar simulación", { timeout: 60000 });
    await page.click("text=Ejecutar simulación");
    await page.waitForSelector(".lab canvas", { timeout: 180000 });
    await page.waitForTimeout(800);
    // key moment: just after the most important event, else 70 % of the run
    await page.evaluate(() => {
      const lab = window.__mvLab;
      const ev = lab.events.filter((x) => x.importance === 3).pop();
      const t = ev ? Math.min(lab.end, ev.t + (lab.end - ev.t) * 0.15 + 1) : lab.end * 0.7;
      lab.pb.pause();
      lab.handle.seekSimTime(t);
    });
    await page.addStyleTag({ content: ".lab-top,.hud,.event-toast,.legend-btn,.labels{display:none!important}" });
    await page.waitForTimeout(3500);
    const vp = await page.$(".viewport");
    const box = await vp.boundingBox();
    const h = Math.min(box.height, box.width * 0.625);
    await page.screenshot({ path: path.join(out, `${e.id}.jpg`), type: "jpeg", quality: 78, clip: { x: box.x, y: box.y + (box.height - h) / 2, width: box.width, height: h } });
    console.log("thumb", e.id);
  }
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });

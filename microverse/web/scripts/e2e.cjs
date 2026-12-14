/**
 * End-to-end test of the PRODUCTION bundle (web/dist) served the way the Android shell serves it:
 * under /www/ on one origin, with a scripted stand-in for window.MicroverseNative that behaves like
 * the Java bridge (asynchronous events through window.__mvNative). Exercises the real interpreter,
 * worker, physics engines and WebGL renderer.
 *
 *   npm run build && npm run e2e            (needs Playwright + Chromium)
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { PNG } = require("pngjs");

const DIST = path.join(__dirname, "..", "dist");
const MIME = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", woff: "font/woff", woff2: "font/woff2", bin: "application/octet-stream" };

function serve() {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const seg = u.pathname.split("/").filter(Boolean);
    if (seg[0] !== "www" || seg.some((s) => s === "..")) { res.writeHead(404); return res.end(); }
    const file = path.join(DIST, ...(seg.length === 1 ? ["index.html"] : seg.slice(1)));
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": MIME[path.extname(file).slice(1)] ?? "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise((r) => srv.listen(0, "127.0.0.1", () => r(srv)));
}

/** Mirrors NativeBridge.java: speech → ready/partial/final, TTS → start/done, Keystore secrets. */
function mockNative() {
  const calls = [];
  const secrets = {};
  const emit = (o) => setTimeout(() => window.__mvNative && window.__mvNative(JSON.stringify(o)), 0);
  window.__calls = calls;
  window.MicroverseNative = {
    speechAvailable: () => true,
    startListening(lang) {
      calls.push(["startListening", lang]);
      setTimeout(() => emit({ type: "speech", event: "ready" }), 50);
      setTimeout(() => emit({ type: "speech", event: "rms", level: 0.6 }), 120);
      setTimeout(() => emit({ type: "speech", event: "partial", text: "qué pasaría si la Luna" }), 250);
      setTimeout(() => emit({ type: "speech", event: "partial", text: "qué pasaría si la Luna chocara contra la Tierra" }), 450);
      setTimeout(() => emit({ type: "speech", event: "final", text: "qué pasaría si la Luna chocara contra la Tierra" }), 700);
    },
    stopListening: () => calls.push(["stopListening"]),
    cancelListening: () => calls.push(["cancelListening"]),
    ttsAvailable: () => true,
    ttsSpeak(text, id, rate) {
      calls.push(["ttsSpeak", text, rate]);
      emit({ type: "tts", event: "start", id });
      setTimeout(() => emit({ type: "tts", event: "done", id }), 30);
    },
    ttsStop: () => calls.push(["ttsStop"]),
    secretGet: (k) => (k in secrets ? secrets[k] : null),
    secretSet: (k, v) => { calls.push(["secretSet", k]); secrets[k] = v; return true; },
    secretDelete: (k) => { calls.push(["secretDelete", k]); delete secrets[k]; },
    share: (title, text) => calls.push(["share", title, text]),
    shareImage: (url, title) => calls.push(["shareImage", url.slice(0, 22), title]),
    openUrl: (u) => calls.push(["openUrl", u]),
    appVersion: () => "1.0.0",
    memoryClass: () => 6144,
  };
}

let failures = 0;
const check = (ok, what) => { console.log(`${ok ? "  ✓" : "  ✗"} ${what}`); if (!ok) failures++; };

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/www/index.html`;
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 412, height: 860 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("dialog", (d) => d.accept());
  page.on("requestfailed", (r) => errors.push(`request failed: ${r.url()}`));
  await page.addInitScript(mockNative);
  const calls = () => page.evaluate(() => window.__calls);

  console.log("Home");
  await page.goto(base);
  await page.waitForSelector("text=WHAT IF?");
  check(await page.isVisible("text=Destacados"), "home renders with featured experiments");
  check((await page.locator(".exp-card img").count()) > 0, "thumbnails load from the bundle");

  console.log("Voice question (native speech events)");
  await page.click('button[aria-label="Dictar por voz"]');
  await page.waitForFunction(() => document.querySelector("textarea")?.value.includes("chocara contra la Tierra"), null, { timeout: 5000 });
  check(true, "partial + final transcript lands in the editable question box");
  check((await calls()).some((c) => c[0] === "startListening" && c[1] === "es-AR"), "startListening(es-AR) called on the native bridge");

  console.log("Interpretation → review → simulation");
  await page.click('button:has-text("Simular")');
  await page.waitForSelector("text=Ejecutar simulación", { timeout: 30000 });
  const level = await page.locator(".badge.validated, .badge.approximate, .badge.conceptual, .badge.speculative").first().textContent();
  check(/Modelo físico validado|Simulación física aproximada|Visualización conceptual|Escenario especulativo/.test(level ?? ""), `review shows the validation level (${level})`);
  await page.click("text=Ejecutar simulación");
  await page.waitForSelector(".lab canvas", { timeout: 180000 });
  const t0 = await page.locator(".timeline").getAttribute("aria-valuenow");
  await page.waitForTimeout(2500);
  const t1 = await page.locator(".timeline").getAttribute("aria-valuenow");
  check(Number(t1) > Number(t0), `playback advances (${t0}% → ${t1}%)`);
  // WebGL canvases are not readable after compositing: measure a real screenshot of the viewport
  const shot = PNG.sync.read(await page.locator(".lab canvas").screenshot());
  let lit = 0, total = 0;
  for (let i = 0; i < shot.data.length; i += 4 * 17) { total++; if (shot.data[i] + shot.data[i + 1] + shot.data[i + 2] > 90) lit++; }
  check(lit / total > 0.01, `3D view renders (${(100 * lit / total).toFixed(1)}% lit pixels)`);

  console.log("Results, narration, sharing");
  await page.click(".sheet-tabs >> text=Resultados");
  check(await page.isVisible("text=/Modelo físico|Simulación física aproximada/"), "results show validation");
  await page.click(".sheet-tabs >> text=Explicación");
  await page.click("text=Leer en voz alta");
  await page.waitForTimeout(800);
  check((await calls()).some((c) => c[0] === "ttsSpeak"), "explanation is read through native TTS");
  await page.click('button[aria-label="Compartir resumen"]');
  await page.waitForTimeout(200);
  check((await calls()).some((c) => c[0] === "share" && c[2].length > 40), "summary shared through the native share sheet");
  await page.click('button[aria-label="Escalas y leyenda"]');
  await page.click("text=Capturar imagen");
  await page.waitForTimeout(800);
  check((await calls()).some((c) => c[0] === "shareImage" && c[1] === "data:image/png;base64,"), "snapshot shared as PNG");

  console.log("Natural-language edit → variant → comparison");
  await page.click(".sheet-tabs >> text=Parámetros");
  await page.fill('input[aria-label="Cambio en lenguaje natural"]', "Duplicá la masa de la Luna");
  await page.click('button:has-text("Interpretar")');
  await page.waitForSelector('button:has-text("Simular variante")', { timeout: 10000 });
  await page.click('button:has-text("Simular variante")');
  await page.waitForFunction(() => document.querySelectorAll(".var-dot, .vB").length > 0 || /\bB\b/.test(document.querySelector(".lab-title")?.textContent ?? ""), null, { timeout: 180000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await page.click(".sheet-tabs >> text=Comparar");
  await page.waitForTimeout(400);
  const canSplit = await page.isVisible('button:has-text("lado a lado")');
  check(canSplit, "variant B available for comparison");
  if (canSplit) {
    await page.click('button:has-text("lado a lado")');
    await page.waitForTimeout(2500);
    check((await page.locator("canvas").count()) >= 2, "side-by-side comparison shows two 3D views");
  }

  console.log("Back button (native → window.__mvBack)");
  const handled = await page.evaluate(() => window.__mvBack());
  await page.waitForTimeout(300);
  check(handled === true, "__mvBack handles back inside the app");

  console.log("Settings: API key goes to the native secret store");
  await page.evaluate(() => { while (window.__mvBack && window.__mvBack()); });
  await page.click("nav >> text=Ajustes");
  await page.fill('input[placeholder^="sk-ant"]', "sk-ant-e2e-test-key-not-real-000000000000");
  await page.click('button:has-text("Guardar")');
  await page.waitForTimeout(300);
  check((await calls()).some((c) => c[0] === "secretSet" && c[1] === "anthropic_api_key"), "secretSet called (Keystore on device)");
  check(!(await page.evaluate(() => Object.keys(localStorage).some((k) => localStorage.getItem(k).includes("sk-ant-e2e")))), "API key never written to localStorage on Android");
  check(await page.isVisible("text=/respaldo del lado del servidor/"), "server-side fallback notice shown");

  console.log("Explorer runs a library experiment");
  await page.click("nav >> text=Explorar");
  await page.fill('input[placeholder^="Buscar"]', "Luna");
  await page.waitForTimeout(300);
  const n = await page.locator(".exp-card").count();
  check(n >= 1, `search finds experiments (${n})`);

  console.log("Robustness: worker blocked → computes on the main thread");
  const p2 = await browser.newPage({ viewport: { width: 412, height: 860 } });
  await p2.addInitScript(mockNative);
  await p2.route(/worker-[^/]+\.js$/, (r) => r.abort());
  await p2.goto(base);
  await p2.fill("textarea", "¿Qué pasaría si la Tierra dejara de girar?");
  await p2.click('button:has-text("Simular")');
  await p2.waitForSelector("text=Ejecutar simulación", { timeout: 30000 });
  await p2.click("text=Ejecutar simulación");
  const ok2 = await p2.waitForSelector(".lab canvas", { timeout: 180000 }).then(() => true, () => false);
  check(ok2, "simulation still runs without a worker");
  await p2.close();

  const relevant = errors.filter((e) => !/GPU stall|ReadPixels|WebGL: INVALID_ENUM/.test(e));
  check(relevant.length === 0, `no page errors${relevant.length ? ": " + relevant.slice(0, 3).join(" | ") : ""}`);
  await browser.close();
  srv.close();
  console.log(failures ? `\n${failures} check(s) failed` : "\nall e2e checks passed");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

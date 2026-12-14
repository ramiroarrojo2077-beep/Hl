/**
 * Optional MICROVERSE simulation server: runs the SAME validated engines as the app on a computer,
 * for devices that prefer to offload heavy runs. The app falls back to on-device computation when
 * it is unreachable.
 *
 *   npm run build:server && npm run server             # http://0.0.0.0:8787
 *   PORT=8787 TLS_CERT=cert.pem TLS_KEY=key.pem npm run server   # https (required by the Android app)
 *
 * Endpoints
 *   GET  /health  → { ok, engines, version }
 *   POST /run     ← ScenarioSpec JSON   → SimOutput (typed arrays base64-encoded, see sim/serialize.ts)
 *                   422 { message, errors } when the spec fails validation (nothing is executed)
 *
 * Security: the request body is data only (a scenario that must pass the zod schema and range
 * checks); nothing in it is ever evaluated as code. Each run happens in a worker thread with a
 * time and memory budget; the number of concurrent runs is capped.
 */
// Node built-ins (types are not part of the browser project)
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import http from "node:http";
import https from "node:https";
import fs from "node:fs";
import os from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { ENGINES, runSpec, SpecInvalidError } from "../src/engines/registry";
import { parseScenario } from "../src/protocol/schema";
import { encodeOutput } from "../src/sim/serialize";

const VERSION = "1.0.0";
const MAX_BODY = 256 * 1024;
const RUN_TIMEOUT_MS = Number(process.env.RUN_TIMEOUT_MS ?? 120_000);
const MAX_CONCURRENT = Math.max(1, Number(process.env.MAX_CONCURRENT ?? Math.max(1, os.cpus().length - 1)));
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN ?? "*";

if (!isMainThread) {
  // ---------------------------------------------------------------- worker: one run
  try {
    const out = runSpec(workerData.spec, () => {}, () => false);
    parentPort!.postMessage({ ok: true, body: encodeOutput(out) });
  } catch (e) {
    if (e instanceof SpecInvalidError) parentPort!.postMessage({ ok: false, status: 422, message: e.message, errors: e.errors });
    else parentPort!.postMessage({ ok: false, status: 500, message: e instanceof Error ? e.message : String(e) });
  }
} else {
  let running = 0;

  const send = (res, status: number, body: string, type = "application/json") => {
    res.writeHead(status, {
      "content-type": type,
      "access-control-allow-origin": ALLOW_ORIGIN,
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "cache-control": "no-store",
    });
    res.end(body);
  };
  const json = (res, status: number, obj: unknown) => send(res, status, JSON.stringify(obj));

  const runInWorker = (spec: unknown) =>
    new Promise<{ ok: boolean; status?: number; body?: string; message?: string; errors?: string[] }>((resolve) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { spec }, resourceLimits: { maxOldGenerationSizeMb: 1024 } });
      const timer = setTimeout(() => {
        w.terminate();
        resolve({ ok: false, status: 504, message: `La simulación superó el tiempo máximo (${RUN_TIMEOUT_MS / 1000} s).` });
      }, RUN_TIMEOUT_MS);
      w.once("message", (m) => { clearTimeout(timer); resolve(m); w.terminate(); });
      w.once("error", (e) => {
        clearTimeout(timer);
        const mem = /memory|allocation/i.test(String(e?.message));
        resolve({ ok: false, status: mem ? 507 : 500, message: mem ? "Memoria insuficiente en el servidor." : String(e?.message ?? e) });
      });
    });

  const handler = (req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    if (req.method === "OPTIONS") return send(res, 204, "");
    if (req.method === "GET" && url.pathname === "/health")
      return json(res, 200, { ok: true, version: VERSION, engines: Object.keys(ENGINES), busy: running, capacity: MAX_CONCURRENT });
    if (req.method !== "POST" || url.pathname !== "/run") return json(res, 404, { message: "No encontrado" });
    if (!/^application\/json\b/i.test(req.headers["content-type"] ?? "")) return json(res, 415, { message: "Se espera application/json" });

    let size = 0;
    const chunks: Buffer[] = [];
    let aborted = false;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY && !aborted) { aborted = true; json(res, 413, { message: "Escenario demasiado grande" }); req.destroy(); }
      else chunks.push(c);
    });
    req.on("end", async () => {
      if (aborted) return;
      let spec: unknown;
      try { spec = JSON.parse(Buffer.concat(chunks).toString("utf8")); }
      catch { return json(res, 400, { message: "JSON inválido" }); }
      // validate up front: invalid scenarios never reach an engine
      const v = parseScenario(spec);
      if (!v.ok) return json(res, 422, { message: "El escenario no pasó la validación.", errors: v.errors });
      if (running >= MAX_CONCURRENT) return json(res, 503, { message: "Servidor ocupado; probá de nuevo en unos segundos." });
      running++;
      const t0 = Date.now();
      try {
        const r = await runInWorker(v.value);
        if (r.ok) send(res, 200, r.body!);
        else json(res, r.status ?? 500, { message: r.message, errors: r.errors ?? [] });
        console.log(`${new Date().toISOString()} run ${v.value.model.engine} ${r.ok ? 200 : r.status} ${Date.now() - t0} ms`);
      } finally {
        running--;
      }
    });
  };

  const port = Number(process.env.PORT ?? 8787);
  const host = process.env.HOST ?? "0.0.0.0";
  const tls = process.env.TLS_CERT && process.env.TLS_KEY;
  const server = tls
    ? https.createServer({ cert: fs.readFileSync(process.env.TLS_CERT), key: fs.readFileSync(process.env.TLS_KEY) }, handler)
    : http.createServer(handler);
  server.requestTimeout = RUN_TIMEOUT_MS + 10_000;
  server.listen(port, host, () => console.log(`MICROVERSE simulation server ${VERSION} on ${tls ? "https" : "http"}://${host}:${port} · engines: ${Object.keys(ENGINES).join(", ")} · max ${MAX_CONCURRENT} concurrent`));
}

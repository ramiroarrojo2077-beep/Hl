/**
 * SimRunner: UI-side facade to run a scenario.
 *  - local: dedicated Web Worker (falls back to the main thread when workers are unavailable)
 *  - remote (optional): POST the validated spec to a MICROVERSE sim server (same engine code, Node)
 * Errors are typed so the UI can show what happened and offer a recovery.
 */
import type { ScenarioSpec } from "../protocol/schema";
import type { SimOutput } from "../engines/types";
import { decodeOutput } from "./serialize";

export type RunErrorKind = "invalid" | "cancelled" | "crash" | "remote" | "memory";
export class RunError extends Error {
  constructor(message: string, readonly kind: RunErrorKind, readonly details: string[] = []) {
    super(message);
  }
}

export interface RunOptions {
  onProgress?: (fraction: number, message: string) => void;
  remoteUrl?: string;
}

let seq = 0;

export class SimRunner {
  private worker?: Worker;
  private pending?: { id: number; reject: (e: Error) => void };
  private abort?: AbortController;
  /** Set when the worker script could not even start (e.g. a WebView that blocks module workers). */
  private workersBroken = false;

  private spawn(): Worker | undefined {
    if (this.workersBroken) return undefined;
    if (this.worker) return this.worker;
    try {
      this.worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      return this.worker;
    } catch {
      return undefined;
    }
  }

  cancel() {
    if (this.pending) {
      this.pending.reject(new RunError("Simulación cancelada.", "cancelled"));
      this.pending = undefined;
    }
    this.abort?.abort();
    // a synchronous engine loop cannot observe messages: terminate and respawn lazily
    this.worker?.terminate();
    this.worker = undefined;
  }

  async run(spec: ScenarioSpec, opts: RunOptions = {}): Promise<SimOutput> {
    this.cancel();
    if (opts.remoteUrl) {
      try {
        return await this.runRemote(spec, opts);
      } catch (e) {
        if (e instanceof RunError && e.kind === "cancelled") throw e;
        opts.onProgress?.(0, "Servidor remoto no disponible; se calcula en el dispositivo…");
      }
    }
    const w = this.spawn();
    if (!w) return this.runInline(spec, opts);
    const id = ++seq;
    return new Promise<SimOutput>((resolve, reject) => {
      this.pending = { id, reject };
      let heard = false;
      w.onmessage = (ev: MessageEvent) => {
        heard = true;
        const m = ev.data;
        if (m.id !== id) return;
        if (m.type === "progress") opts.onProgress?.(m.fraction, m.message);
        else if (m.type === "done") {
          this.pending = undefined;
          resolve(m.out as SimOutput);
        } else if (m.type === "error") {
          this.pending = undefined;
          reject(new RunError(m.message, m.errors ? "invalid" : "crash", m.errors ?? []));
        }
      };
      w.onerror = (ev) => {
        ev.preventDefault();
        this.pending = undefined;
        this.worker?.terminate();
        this.worker = undefined;
        const msg = ev.message || "";
        if (!heard && !/memory|allocation|Array buffer/i.test(msg)) {
          // the worker never started: compute on the main thread instead of failing
          this.workersBroken = true;
          resolve(this.runInline(spec, opts));
          return;
        }
        reject(new RunError(/memory|allocation|Array buffer/i.test(msg) ? "Memoria insuficiente para esta simulación. Probá con calidad Básica." : `El cálculo falló: ${msg || "error desconocido"}`, /memory|allocation/i.test(msg) ? "memory" : "crash"));
      };
      w.postMessage({ type: "run", id, spec });
    });
  }

  private async runInline(spec: ScenarioSpec, opts: RunOptions): Promise<SimOutput> {
    const { runSpec, SpecInvalidError } = await import("../engines/registry");
    await new Promise((r) => setTimeout(r, 30));
    try {
      return runSpec(spec, (f, m) => opts.onProgress?.(f, m), () => false);
    } catch (e) {
      if (e instanceof SpecInvalidError) throw new RunError(e.message, "invalid", e.errors);
      throw new RunError(`El cálculo falló: ${e instanceof Error ? e.message : e}`, "crash");
    }
  }

  private async runRemote(spec: ScenarioSpec, opts: RunOptions): Promise<SimOutput> {
    this.abort = new AbortController();
    opts.onProgress?.(0.05, "Enviando el experimento al servidor de simulación…");
    let res: Response;
    try {
      res = await fetch(new URL("/run", opts.remoteUrl), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(spec),
        signal: this.abort.signal,
      });
    } catch (e) {
      if ((e as Error).name === "AbortError") throw new RunError("Simulación cancelada.", "cancelled");
      throw new RunError("No se pudo conectar con el servidor remoto.", "remote");
    }
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      if (res.status === 422) throw new RunError(body.message ?? "Parámetros inválidos", "invalid", body.errors ?? []);
      throw new RunError(`El servidor remoto respondió ${res.status}.`, "remote");
    }
    opts.onProgress?.(0.95, "Recibiendo resultados…");
    return decodeOutput(await res.text());
  }
}

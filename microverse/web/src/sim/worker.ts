/// <reference lib="webworker" />
/**
 * Simulation worker: runs the scientific engines off the UI thread.
 * Protocol: in {type:"run", id, spec}; out {type:"progress"|"done"|"error", id, ...}.
 * Cancellation = the main thread terminates the worker (engines are synchronous loops).
 */
import { runSpec, SpecInvalidError } from "../engines/registry";
import { transferables } from "./serialize";

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = (ev: MessageEvent) => {
  const msg = ev.data as { type: "run"; id: number; spec: unknown };
  if (msg.type !== "run") return;
  let last = 0;
  try {
    const out = runSpec(
      msg.spec,
      (fraction, message) => {
        const now = performance.now();
        if (now - last > 80 || fraction >= 1) {
          last = now;
          self.postMessage({ type: "progress", id: msg.id, fraction, message });
        }
      },
      () => false,
    );
    self.postMessage({ type: "done", id: msg.id, out }, transferables(out));
  } catch (e) {
    const errors = e instanceof SpecInvalidError ? e.errors : undefined;
    self.postMessage({ type: "error", id: msg.id, message: e instanceof Error ? e.message : String(e), errors, stack: e instanceof Error ? e.stack : undefined });
  }
};

/**
 * Serialization of SimOutput for transport (remote simulation server) and for transferable
 * collection inside the web worker. Typed arrays are encoded as base64 with a type tag.
 */
import type { SimOutput } from "../engines/types";

type TA = Float64Array | Float32Array;

export function transferables(out: SimOutput): ArrayBuffer[] {
  const set = new Set<ArrayBuffer>();
  const add = (a?: TA) => a && a.buffer instanceof ArrayBuffer && set.add(a.buffer);
  add(out.frameTimes);
  for (const b of [...out.bodies, ...(out.baselineBodies ?? [])]) { add(b.pos); add(b.vel); add(b.mass); add(b.radius); }
  if (out.particles) { add(out.particles.pos); add(out.particles.mass); add(out.particles.size); add(out.particles.birth); }
  for (const s of out.series) { add(s.values); add(s.baseline); }
  for (const v of Object.values(out.extra)) if (v instanceof Float64Array || v instanceof Float32Array) add(v);
  return [...set];
}

function b64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeOutput(out: SimOutput): string {
  return JSON.stringify(out, (_k, v) => {
    if (v instanceof Float64Array) return { __ta: "f64", d: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (v instanceof Float32Array) return { __ta: "f32", d: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (typeof v === "number" && !Number.isFinite(v)) return { __num: String(v) };
    return v;
  });
}

export function decodeOutput(json: string): SimOutput {
  return JSON.parse(json, (_k, v) => {
    if (v && typeof v === "object" && "__ta" in v) {
      const bytes = unb64(v.d);
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      return v.__ta === "f64" ? new Float64Array(buf) : new Float32Array(buf);
    }
    if (v && typeof v === "object" && "__num" in v) return Number(v.__num);
    return v;
  }) as SimOutput;
}

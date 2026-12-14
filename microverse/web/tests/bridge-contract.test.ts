/**
 * The Android shell (Java @JavascriptInterface methods) and the web app (NativeApi in bridge.ts)
 * must agree on method names, arity and return kinds, otherwise a call fails only on the device.
 */
import { describe, expect, it } from "vitest";
import java from "../../android/app/src/main/java/com/microverse/app/NativeBridge.java?raw";
import main from "../../android/app/src/main/java/com/microverse/app/MainActivity.java?raw";
import ts from "../src/platform/bridge.ts?raw";

function javaMethods() {
  const out = new Map<string, { args: number; ret: string }>();
  const re = /@JavascriptInterface\s+public\s+(\w+)\s+(\w+)\s*\(([^)]*)\)/g;
  for (const m of java.matchAll(re)) out.set(m[2], { ret: m[1], args: m[3].trim() ? m[3].split(",").length : 0 });
  return out;
}
function tsMethods() {
  const body = ts.slice(ts.indexOf("interface NativeApi {"), ts.indexOf("}", ts.indexOf("interface NativeApi {")));
  const out = new Map<string, { args: number; ret: string }>();
  for (const m of body.matchAll(/^\s*(\w+)\(([^)]*)\):\s*([^;]+);/gm)) out.set(m[1], { ret: m[3].trim(), args: m[2].trim() ? m[2].split(",").length : 0 });
  return out;
}
const kind = (javaRet: string) => ({ void: "void", boolean: "boolean", String: "string", int: "number", double: "number", long: "number" })[javaRet];

describe("Android bridge contract", () => {
  const j = javaMethods(), t = tsMethods();
  it("exposes exactly the methods the web app calls", () => {
    expect([...j.keys()].sort()).toEqual([...t.keys()].sort());
  });
  it("matches arity and return types", () => {
    for (const [name, tm] of t) {
      const jm = j.get(name)!;
      expect(jm.args, name).toBe(tm.args);
      expect(tm.ret.replace(" | null", ""), name).toBe(kind(jm.ret));
    }
  });
  it("delivers events through window.__mvNative", () => {
    expect(main).toContain("window.__mvNative(");
    expect(ts).toContain("window.__mvNative = ");
    expect(main).toContain("window.__mvBack");
  });
});

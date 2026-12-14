import { describe, expect, it } from "vitest";
import { interpret } from "../src/interpreter";
import { runSpec, SpecInvalidError } from "../src/engines/registry";
import { Playback, Timeline, bodyStateAt } from "../src/sim/playback";
import { decodeOutput, encodeOutput } from "../src/sim/serialize";
import { noop, never } from "./helpers";

describe("pipeline: question → spec → engine", () => {
  it("Earth–Moon question runs end to end", async () => {
    const r = await interpret("¿Qué pasaría si la Luna chocara contra la Tierra?", null, "basic");
    expect(r.spec).toBeDefined();
    const out = runSpec(r.spec, noop, never);
    expect(out.events.some((e) => e.kind === "collision")).toBe(true);
    expect(out.validation).toBe("approximate");
  });
  it.each([
    "¿Qué pasaría si Júpiter desapareciera?",
    "¿Qué pasaría si la Tierra dejara de girar?",
    "¿Qué pasaría si la Tierra tuviera dos soles?",
    "¿Qué pasaría si desapareciera la gravedad?",
    "¿Qué pasaría si los océanos se congelaran?",
    "¿Qué pasaría si un objeto viajara al 99% de la velocidad de la luz?",
    "¿Qué pasaría si construyéramos una ciudad en Marte?",
  ])("%s", async (q) => {
    const r = await interpret(q, null, "basic");
    expect(r.spec, r.interpretation.reason).toBeDefined();
    const out = runSpec(r.spec, noop, never);
    expect(out.results.length).toBeGreaterThan(3);
    expect(out.frameTimes.length).toBeGreaterThan(10);
    for (const res of out.results) expect(Number.isFinite(res.value)).toBe(true);
  }, 60_000);
  it("invalid specs never reach an engine", () => {
    expect(() => runSpec({ model: { engine: "orbital" } }, noop, never)).toThrow(SpecInvalidError);
  });
  it("empty question is handled", async () => {
    const r = await interpret("   ");
    expect(r.spec).toBeUndefined();
    expect(r.interpretation.reason).toBeTruthy();
  });
});

describe("playback clock", () => {
  it("speed changes playback, never the physics", async () => {
    const r = await interpret("¿Qué pasaría si la Luna chocara contra la Tierra?", null, "basic");
    const out = runSpec(r.spec, noop, never);
    const tl = new Timeline(out);
    const a = new Playback(tl), b = new Playback(tl);
    a.speed = 1; b.speed = 10;
    a.play(); b.play();
    for (let i = 0; i < 100; i++) a.tick(0.1); // 10 s at 1x
    b.tick(1); // 1 s at 10x
    expect(a.simTime).toBeCloseTo(b.simTime, 6);
    expect(tl.presentationAtFrame(tl.n - 1)).toBeCloseTo(out.nominalPlaybackSeconds, 6);
  });
  it("Hermite interpolation is exact at frames", async () => {
    const r = await interpret("¿Qué pasaría si la Luna chocara contra la Tierra?", null, "basic");
    const out = runSpec(r.spec, noop, never);
    const tl = new Timeline(out);
    const moon = out.bodies.find((x) => x.id === "moon")!;
    const p: number[] = [];
    bodyStateAt(moon, tl, 10, p);
    expect(p[0]).toBe(moon.pos[30]);
    bodyStateAt(moon, tl, 10.5, p);
    expect(Number.isFinite(p[0])).toBe(true);
  });
  it("step moves exactly one engine frame", async () => {
    const r = await interpret("¿Qué pasaría si la Tierra dejara de girar?", null, "basic");
    const out = runSpec(r.spec, noop, never);
    const pb = new Playback(new Timeline(out, "linear"));
    pb.step(1); pb.step(1);
    expect(pb.frame).toBeCloseTo(2, 6);
    pb.step(-1);
    expect(pb.frame).toBeCloseTo(1, 6);
  });
});

describe("serialization", () => {
  it("round-trips typed arrays and non-finite numbers", async () => {
    const r = await interpret("¿Qué pasaría si la Luna chocara contra la Tierra?", null, "basic");
    const out = runSpec(r.spec, noop, never);
    const back = decodeOutput(encodeOutput(out));
    expect(back.frameTimes).toBeInstanceOf(Float64Array);
    expect(Array.from(back.frameTimes)).toEqual(Array.from(out.frameTimes));
    expect(back.bodies[1].mass).toBeInstanceOf(Float32Array);
    expect(Number.isNaN(back.bodies[1].pos[back.bodies[1].pos.length - 1])).toBe(Number.isNaN(out.bodies[1].pos[out.bodies[1].pos.length - 1]));
  });
});

describe("control runs", () => {
  it("modified Moon is compared with the real Moon", async () => {
    const r = await interpret("¿Qué pasaría si la Luna tuviera el doble de masa?", null, "basic");
    const out = runSpec(r.spec, noop, never);
    const disp = out.results.find((x) => x.key === "disp:moon");
    expect(disp?.value).toBeGreaterThan(1000);
  });
  it("Jupiter's moons are freed (Io escapes on a hyperbolic orbit)", async () => {
    const r = await interpret("¿Qué pasaría si Júpiter desapareciera?", null, "basic");
    const out = runSpec(r.spec, noop, never);
    const freed = out.results.filter((x) => x.key.startsWith("freed:"));
    expect(freed.length).toBe(4);
    expect(out.diagnostics.energyDriftRel!).toBeLessThan(1e-8);
  }, 60_000);
});

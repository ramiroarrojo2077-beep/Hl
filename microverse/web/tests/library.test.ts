import { describe, expect, it } from "vitest";
import { LIBRARY } from "../src/data/library";
import { interpret } from "../src/interpreter";
import { runSpec } from "../src/engines/registry";
import { explain } from "../src/results/explanation";
import { numbersIn, untraceableNumbers } from "../src/interpreter/claude";
import { noop, never } from "./helpers";

describe("experiment library", () => {
  it("has unique ids and covers every category", () => {
    expect(new Set(LIBRARY.map((e) => e.id)).size).toBe(LIBRARY.length);
    expect(new Set(LIBRARY.map((e) => e.category)).size).toBe(8);
  });

  it.each(LIBRARY.map((e) => [e.id, e] as const))("%s builds, runs and explains with traceable numbers", async (_id, e) => {
    const r = await interpret(e.question, null, "basic");
    expect(r.spec, `${e.question} → ${r.interpretation.status}: ${r.interpretation.reason ?? ""}`).toBeDefined();
    const out = runSpec(r.spec, noop, never);
    expect(out.results.length).toBeGreaterThan(2);
    const ex = explain(out, r.spec!);
    expect(ex.paragraphs.length).toBeGreaterThan(1);
    // every number in the local explanation must come from the engine's output or the stated assumptions
    const sources = [...out.results.map((x) => x.display), ...out.events.map((ev) => ev.detail), ...out.assumptions, r.spec!.summary].join(" ");
    const allowed = [...out.results.map((x) => x.value), ...numbersIn(sources)];
    expect(untraceableNumbers(ex.paragraphs.slice(1).join(" "), allowed)).toEqual([]);
  }, 120_000);
});

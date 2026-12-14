import { describe, expect, it } from "vitest";
import { interpretLocal } from "../src/interpreter/local";
import { buildScenario } from "../src/scenario/templates";
import { extractQuantities, normalize, parseNumber } from "../src/interpreter/text";
import { parseScenario } from "../src/protocol/schema";

const cases: [string, string, string[]?][] = [
  ["¿Qué pasaría si la Luna chocara contra la Tierra?", "collision", ["moon", "earth"]],
  ["¿Qué pasaría si Júpiter desapareciera?", "remove-body", ["jupiter"]],
  ["¿Qué pasaría si la Tierra dejara de girar?", "stop-rotation"],
  ["¿Qué pasaría si un asteroide impactara contra Marte?", "collision", ["asteroide", "mars"]],
  ["¿Qué pasaría si hubiera dos soles?", "binary-star"],
  ["¿Qué pasaría si desapareciera la gravedad?", "gravity-off"],
  ["¿Qué pasaría si toda el agua de los océanos se congelara?", "freeze-oceans"],
  ["¿Qué pasaría si un objeto viajara a una velocidad cercana a la de la luz?", "relativistic-travel"],
  ["¿Qué pasaría si construyéramos una ciudad en otro planeta?", "colony"],
  ["Quiero saber qué pasaría si la Luna empezara a acercarse lentamente a la Tierra hasta terminar chocando contra ella", "spiral-approach", ["moon", "earth"]],
  ["What would happen if the Moon crashed into the Earth?", "collision", ["moon", "earth"]],
  ["¿Qué pasaría si la Tierra tuviera el doble de masa?", "modify-body", ["earth"]],
  ["¿Y si la Luna estuviera a la mitad de distancia?", "modify-body", ["moon"]],
  ["¿Qué pasaría si la Tierra tuviera dos lunas?", "custom-orbital"],
  ["¿Qué pasaría si un asteroide de 10 km chocara contra la Tierra a 20 km/s?", "collision"],
];

describe("local interpreter — reference questions from the product brief", () => {
  for (const [qText, template, entities] of cases) {
    it(qText, () => {
      const r = interpretLocal(qText);
      expect(r.status).toBe("ok");
      expect(r.request!.template).toBe(template);
      if (entities) expect(r.request!.entities).toEqual(entities);
      // every interpretation must build into a valid scenario
      const spec = buildScenario(r.request!);
      expect(parseScenario(spec).ok).toBe(true);
    });
  }

  it("extracts size and speed of the asteroid", () => {
    const r = interpretLocal("¿Qué pasaría si un asteroide de 10 km chocara contra la Tierra a 20 km/s?");
    expect(r.request!.knobs.speed).toBe(20000);
    expect(r.request!.customBodies![0].radius).toBe(5000);
  });

  it("rejects faster-than-light with an explanation and an alternative", () => {
    const r = interpretLocal("¿Qué pasaría si una nave viajara al 200% de la velocidad de la luz?");
    expect(r.status).toBe("unsupported");
    expect(r.alternative).toBeTruthy();
  });

  it("asks for clarification when the change is unclear", () => {
    const r = interpretLocal("¿Qué pasaría con Saturno?");
    expect(r.status).toBe("ambiguous");
    expect(r.candidates!.length).toBeGreaterThan(0);
  });

  it("does not invent a simulation for non-physical questions", () => {
    const r = interpretLocal("¿Qué pasaría si internet dejara de funcionar?");
    expect(r.status).toBe("unsupported");
  });
});

describe("text utilities", () => {
  it("parses Spanish and English number formats", () => {
    expect(parseNumber("384.400")).toBe(384400);
    expect(parseNumber("1,5")).toBe(1.5);
    expect(parseNumber("1.5")).toBe(1.5);
    expect(parseNumber("100,000")).toBe(100000);
  });
  it("extracts quantities with units", () => {
    const qs = extractQuantities(normalize("a 20 km/s desde 100.000 km durante 3 días con 45 grados al 90% de la velocidad de la luz"));
    const kinds = qs.map((q) => q.kind);
    expect(kinds).toEqual(["speed", "length", "time", "angle", "fraction-c"]);
    expect(qs[0].value).toBe(20000);
    expect(qs[1].value).toBe(1e8);
    expect(qs[4].value).toBeCloseTo(0.9);
  });
});

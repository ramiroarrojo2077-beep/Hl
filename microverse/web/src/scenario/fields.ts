/**
 * Editable parameters for the experiment editor, generated from the scenario model.
 * Each field maps a display unit to SI and to a structured PatchOp; the patched scenario is
 * validated again by the protocol before anything is recomputed.
 */
import type { PatchOp } from "../protocol/patch";
import type { ScenarioSpec } from "../protocol/schema";
import { DAY, HOUR, LIGHT_YEAR, YEAR } from "../core/constants";
import { CATALOG } from "../catalog/bodies";

export interface FieldDef {
  key: string;
  group: string;
  label: string;
  unit: string;
  /** SI value = display value × scale */
  scale: number;
  min: number;
  max: number;
  log?: boolean;
  options?: { value: string | number; label: string }[];
  get(spec: ScenarioSpec): number | string;
  op(value: number | string): PatchOp;
}

const num = (x: unknown) => (typeof x === "number" ? x : NaN);

export function editableFields(spec: ScenarioSpec): FieldDef[] {
  const m = spec.model;
  const F: FieldDef[] = [];
  const model = (key: string, label: string, unit: string, scale: number, min: number, max: number, extra: Partial<FieldDef> = {}) =>
    F.push({
      key: `m:${key}`, group: "Modelo", label, unit, scale, min, max, ...extra,
      get: (s) => (s.model as unknown as Record<string, number | string>)[key],
      op: (v) => ({ op: "set-model", field: key as never, value: typeof v === "number" ? v * scale : v }),
    });
  switch (m.engine) {
    case "orbital": {
      for (const b of m.bodies) {
        const g = b.name;
        F.push({ key: `b:${b.id}:mass`, group: g, label: "Masa", unit: "kg", scale: 1, min: 1, max: 1e32, log: true, get: (s) => bodyOf(s, b.id)?.mass ?? NaN, op: (v) => ({ op: "set-body", body: b.id, field: "mass", value: +v }) });
        F.push({ key: `b:${b.id}:radius`, group: g, label: "Radio", unit: "km", scale: 1000, min: 0.001, max: 1e7, log: true, get: (s) => (bodyOf(s, b.id)?.radius ?? NaN) / 1000, op: (v) => ({ op: "set-body", body: b.id, field: "radius", value: +v * 1000 }) });
        const ini = b.initial;
        if (ini.type === "approach") {
          F.push({ key: `i:${b.id}:distance`, group: g, label: "Distancia inicial", unit: "km", scale: 1000, min: 1, max: 1e10, log: true, get: (s) => num((bodyOf(s, b.id)?.initial as Record<string, unknown>).distance) / 1000, op: (v) => ({ op: "set-initial", body: b.id, field: "distance", value: +v * 1000 }) });
          F.push({ key: `i:${b.id}:speed`, group: g, label: "Velocidad inicial", unit: "km/s", scale: 1000, min: 0, max: 29_979, get: (s) => num((bodyOf(s, b.id)?.initial as Record<string, unknown>).speed) / 1000, op: (v) => ({ op: "set-initial", body: b.id, field: "speed", value: +v * 1000 }) });
          F.push({ key: `i:${b.id}:b`, group: g, label: "Parámetro de impacto (0 = frontal)", unit: "", scale: 1, min: 0, max: 5, get: (s) => num((bodyOf(s, b.id)?.initial as Record<string, unknown>).impactParameter), op: (v) => ({ op: "set-initial", body: b.id, field: "impactParameter", value: +v }) });
        } else if (ini.type === "orbit") {
          F.push({ key: `i:${b.id}:a`, group: g, label: "Semieje mayor", unit: "km", scale: 1000, min: 1, max: 1e13, log: true, get: (s) => num((bodyOf(s, b.id)?.initial as Record<string, unknown>).a) / 1000, op: (v) => ({ op: "set-initial", body: b.id, field: "a", value: +v * 1000 }) });
          F.push({ key: `i:${b.id}:e`, group: g, label: "Excentricidad", unit: "", scale: 1, min: 0, max: 0.99, get: (s) => num((bodyOf(s, b.id)?.initial as Record<string, unknown>).e), op: (v) => ({ op: "set-initial", body: b.id, field: "e", value: +v }) });
        }
      }
      model("duration", "Duración simulada", "días", DAY, 0.01, 365_250 * 10);
      model("integrator", "Integrador", "", 1, 0, 0, { options: [{ value: "dopri5", label: "Dormand–Prince 5(4) adaptativo" }, { value: "rk4", label: "Runge–Kutta 4 (paso fijo)" }, { value: "leapfrog", label: "Leapfrog simpléctico (paso fijo)" }] });
      model("tolerance", "Tolerancia (Dormand–Prince)", "", 1, 1e-13, 1e-6, { options: [1e-8, 1e-9, 1e-10, 1e-11, 1e-12].map((x) => ({ value: x, label: x.toExponential(0) })) });
      model("timestep", "Paso (RK4 / leapfrog)", "s", 1, 1, 1e7, { log: true });
      model("collisions", "Colisiones", "", 1, 0, 0, { options: [{ value: "fragment", label: "Fragmentación + escombros" }, { value: "merge", label: "Fusión simple" }, { value: "none", label: "Sin colisiones (se atraviesan)" }] });
      model("afterImpact", "Tiempo tras el impacto", "h", HOUR, 0, 1e5);
      model("maxFragments", "Máximo de fragmentos", "", 1, 0, 4000);
      break;
    }
    case "relativity":
      model("profile", "Perfil", "", 1, 0, 0, { options: [{ value: "cruise", label: "Velocidad constante" }, { value: "accelerate-flip", label: "Acelerar y frenar" }] });
      model("beta", "Velocidad (velocidad constante)", "c", 1, 0.0001, 0.999999999);
      model("properAcceleration", "Aceleración propia", "g", 9.80665, 0.001, 100);
      model("distance", "Distancia al destino", "años luz", LIGHT_YEAR, 0.0001, 1e7, { log: true });
      break;
    case "rotation":
      model("mode", "Modo", "", 1, 0, 0, { options: [{ value: "instant", label: "Frenado instantáneo" }, { value: "gradual", label: "Frenado gradual" }] });
      model("stopDuration", "Tiempo de frenado", "h", HOUR, 0, 1e8);
      model("atmosphereDragTimescale", "Escala de frenado del viento", "días", DAY, 0.01, 1e4);
      model("duration", "Duración simulada", "días", DAY, 0.1, 1e5);
      break;
    case "thermo":
      model("freezeFraction", "Fracción del océano congelada", "", 1, 0, 1);
      model("iceAlbedo", "Albedo del hielo", "", 1, 0.2, 0.9);
      model("years", "Años simulados", "años", 1, 1, 2000);
      model("co2Forcing", "Forzamiento radiativo extra", "W/m²", 1, -20, 40);
      break;
    case "colony":
      model("body", "Mundo", "", 1, 0, 0, { options: CATALOG.filter((c) => c.composition === "rocky" || c.composition === "icy").filter((c) => c.kind !== "asteroid").map((c) => ({ value: c.id, label: c.label })) });
      model("population", "Población", "personas", 1, 1, 1e7, { log: true });
      model("domeRadius", "Radio de la cúpula", "m", 1, 5, 5000);
      model("internalPressure", "Presión interna", "kPa", 1000, 10, 200);
      model("projectileSpeed", "Velocidad de lanzamiento", "m/s", 1, 0.1, 200);
      model("projectileAngle", "Ángulo de lanzamiento", "°", 1, 1, 89);
      break;
  }
  void YEAR;
  return F;
}

function bodyOf(s: ScenarioSpec, id: string) {
  return s.model.engine === "orbital" ? s.model.bodies.find((b) => b.id === id) : undefined;
}

/** Display value of a field (SI / scale), rounded for inputs. */
export function displayValue(f: FieldDef, spec: ScenarioSpec): number | string {
  const raw = f.get(spec);
  if (typeof raw === "string" || f.options) return raw;
  const v = f.key.startsWith("m:") ? raw / f.scale : raw;
  return Number.isFinite(v) ? +v.toPrecision(6) : NaN;
}

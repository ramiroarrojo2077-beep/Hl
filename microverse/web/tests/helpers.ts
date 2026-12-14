import { ScenarioSpec, type OrbitalModel } from "../src/protocol/schema";

export function orbitalSpec(model: Partial<OrbitalModel> & { bodies: OrbitalModel["bodies"] }, extra: Partial<ScenarioSpec> = {}) {
  return ScenarioSpec.parse({
    schemaVersion: 1,
    id: "test",
    title: "test",
    question: "",
    summary: "",
    template: "custom",
    category: "astronomia",
    validation: "approximate",
    assumptions: [],
    complexity: "intermediate",
    seed: 7,
    ...extra,
    model: { engine: "orbital", duration: 1, ...model },
  }) as ScenarioSpec & { model: OrbitalModel };
}

export const noop = () => {};
export const never = () => false;

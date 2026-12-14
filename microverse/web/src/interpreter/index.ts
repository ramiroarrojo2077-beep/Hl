/**
 * WHAT-IF ENGINE pipeline:
 *   question → (Claude | local interpreter) → TemplateRequest → scenario builder → ScenarioSpec
 *   → schema + semantic validation.
 * Claude is used only when the user configured a key AND the device is online; any AI failure
 * falls back to the deterministic local interpreter and the reason is reported to the UI.
 */
import { buildScenario, TemplateError, type TemplateRequest } from "../scenario/templates";
import { parseScenario, type ScenarioSpec } from "../protocol/schema";
import { interpretLocal, type Interpretation } from "./local";
import { interpretEditLocal, type EditInterpretation } from "./edits";
import type { AIConfig } from "./claude";

export interface PipelineResult {
  interpretation: Interpretation;
  spec?: ScenarioSpec;
  buildErrors?: string[];
  notices: string[];
}

export const isOnline = () => typeof navigator === "undefined" || navigator.onLine !== false;
export function aiAvailable(cfg?: AIConfig | null): boolean {
  return !!cfg?.apiKey && isOnline();
}

export function buildFromRequest(req: TemplateRequest): { spec?: ScenarioSpec; errors?: string[] } {
  try {
    const spec = buildScenario(req);
    const v = parseScenario(spec);
    return v.ok ? { spec: v.value } : { errors: v.errors };
  } catch (e) {
    if (e instanceof TemplateError) return { errors: [e.message] };
    return { errors: [`No se pudo construir el escenario: ${e instanceof Error ? e.message : e}`] };
  }
}

export async function interpret(question: string, ai?: AIConfig | null, complexity?: ScenarioSpec["complexity"]): Promise<PipelineResult> {
  const q = question.trim();
  const notices: string[] = [];
  if (!q) {
    return { interpretation: { status: "unsupported", source: "local", restatement: "", reason: "Escribí o dictá una pregunta.", confidence: 0, detected: { entities: [], quantities: [], intent: "" } }, notices };
  }
  if (q.length > 2000) notices.push("La pregunta es muy larga; se analizan los primeros 2000 caracteres.");
  const text = q.slice(0, 2000);

  let interp: Interpretation | undefined;
  if (aiAvailable(ai)) {
    try {
      const { interpretWithClaude } = await import("./claude");
      interp = await interpretWithClaude(text, ai as AIConfig);
    } catch (e) {
      const { describeAIError } = await import("./claude");
      notices.push((await describeAIError(e)).message);
    }
  } else if (ai?.apiKey && !isOnline()) {
    notices.push("Sin conexión: se usa el intérprete local.");
  }
  if (interp?.status === "ok" && interp.request) {
    const r = buildFromRequest({ ...interp.request, complexity });
    if (r.spec) return { interpretation: interp, spec: r.spec, notices };
    notices.push("La interpretación de la IA no produjo un escenario válido; se usa el intérprete local.");
    interp = undefined;
  }
  const local = interpretLocal(text);
  // prefer the AI's ambiguity/unsupported explanation when the local one has nothing better
  const chosen = local.status === "ok" || !interp ? local : interp;
  if (chosen.status === "ok" && chosen.request) {
    const r = buildFromRequest({ ...chosen.request, complexity });
    if (r.spec) return { interpretation: chosen, spec: r.spec, notices };
    return { interpretation: { ...chosen, status: "unsupported", reason: r.errors?.join(" ") }, buildErrors: r.errors, notices };
  }
  return { interpretation: chosen, notices };
}

export async function interpretEdit(text: string, spec: ScenarioSpec, ai?: AIConfig | null): Promise<{ edit: EditInterpretation; notices: string[] }> {
  const notices: string[] = [];
  const local = interpretEditLocal(text, spec);
  if (local.ok) return { edit: local, notices };
  if (aiAvailable(ai)) {
    try {
      const { interpretEditWithClaude } = await import("./claude");
      return { edit: await interpretEditWithClaude(text, spec, ai as AIConfig), notices };
    } catch (e) {
      const { describeAIError } = await import("./claude");
      notices.push((await describeAIError(e)).message);
    }
  }
  return { edit: local, notices };
}

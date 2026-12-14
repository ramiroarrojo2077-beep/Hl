/**
 * User-level actions: ask a question, run a scenario, create variants, save and reopen.
 * Every action reports failures to the UI with a concrete message (never a silent no-op).
 */
import { interpret, buildFromRequest, interpretEdit, aiAvailable } from "../interpreter";
import type { AIConfig } from "../interpreter/claude";
import type { TemplateRequest } from "../scenario/templates";
import { applyPatch, type PatchOp } from "../protocol/patch";
import { parseScenario, type ScenarioSpec } from "../protocol/schema";
import { SimRunner, RunError } from "../sim/runner";
import { estimateCost } from "../engines/registry";
import { highlights } from "../results/explanation";
import { storage } from "../platform/storage";
import { deviceMemoryMB } from "../platform/bridge";
import { getState, setState, navigate, toast, type Experiment } from "./store";

const runner = new SimRunner();
let expSeq = 0;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function aiConfig(): AIConfig | null {
  const s = getState().settings;
  if (!s.aiEnabled) return null;
  const apiKey = storage.apiKey();
  return apiKey ? { apiKey, model: s.model, effort: s.effort } : null;
}
export const aiReady = () => aiAvailable(aiConfig());

/** Interpret a question and show the review screen. */
export async function ask(question: string) {
  const q = question.trim();
  if (!q) { toast("Escribí o dictá una pregunta primero.", "warn"); return; }
  if (getState().interpreting) return;
  setState({ interpreting: true, question: q });
  try {
    const r = await interpret(q, aiConfig(), getState().settings.complexity);
    storage.addRecent(q);
    setState({ pipeline: { ...r, question: q } });
    navigate("review");
  } catch (e) {
    toast(`No se pudo interpretar la pregunta: ${e instanceof Error ? e.message : e}`, "error");
  } finally {
    setState({ interpreting: false });
  }
}

/** Build a spec from a candidate/alternative request and show it in review. */
export function chooseRequest(req: TemplateRequest, label: string) {
  const r = buildFromRequest({ ...req, complexity: getState().settings.complexity });
  const p = getState().pipeline;
  if (!r.spec) { toast(`No se pudo construir «${label}»: ${r.errors?.join(" ")}`, "error"); return; }
  setState({
    pipeline: {
      question: p?.question ?? req.question ?? label,
      notices: [],
      spec: r.spec,
      interpretation: { status: "ok", source: "local", restatement: r.spec.title, request: req, confidence: 1, detected: { entities: req.entities ?? [], quantities: [], intent: label } },
    },
  });
}

export interface RunPlan { label?: string; variantOf?: Experiment; replaceLineage?: boolean }

/** Run a validated spec in the worker and open the lab. */
export async function runScenario(spec: ScenarioSpec, plan: RunPlan = {}): Promise<Experiment | undefined> {
  const v = parseScenario(spec);
  if (!v.ok) { toast(`El escenario no es válido: ${v.errors.slice(0, 3).join(" · ")}`, "error"); return; }
  const cost = estimateCost(v.value);
  const mem = deviceMemoryMB();
  let s = v.value;
  if (cost.heavy && mem && mem < 3072 && s.complexity === "advanced") {
    s = { ...s, complexity: "intermediate" };
    toast("Memoria del dispositivo limitada: se usa el nivel Intermedio para esta simulación.", "warn");
  }
  setState({ run: { title: s.title, progress: 0, message: "Preparando el motor…", heavy: cost.note || undefined } });
  try {
    const out = await runner.run(s, {
      remoteUrl: getState().settings.remoteUrl || undefined,
      onProgress: (f, m) => setState((st) => (st.run ? { run: { ...st.run, progress: f, message: m } } : {})),
    });
    const lineage = plan.variantOf && !plan.replaceLineage ? getState().variants : [];
    const exp: Experiment = {
      key: `e${++expSeq}`,
      letter: LETTERS[lineage.length] ?? String(lineage.length + 1),
      label: plan.label ?? (lineage.length ? s.variantLabel ?? `Variante ${LETTERS[lineage.length]}` : "Original"),
      spec: s,
      out,
    };
    setState({ current: exp, variants: [...lineage, exp], run: undefined, compare: undefined });
    for (const w of out.diagnostics.warnings.slice(0, 2)) toast(w, "warn");
    if (getState().screen !== "lab") navigate("lab");
    return exp;
  } catch (e) {
    setState({ run: undefined });
    if (e instanceof RunError) {
      if (e.kind === "cancelled") toast("Simulación cancelada.", "info");
      else if (e.kind === "memory") toast(`${e.message} Probá el nivel Básico.`, "error");
      else toast(e.message + (e.details.length ? ` (${e.details.slice(0, 2).join(" · ")})` : ""), "error");
    } else {
      toast(`Error de cálculo: ${e instanceof Error ? e.message : e}`, "error");
    }
    return undefined;
  }
}

export function cancelRun() {
  runner.cancel();
}

/** Run a library/recent question directly (no review step) when the interpretation is unambiguous. */
export async function quickRun(question: string) {
  setState({ interpreting: true, question });
  try {
    const r = await interpret(question, aiConfig(), getState().settings.complexity);
    if (r.spec && r.interpretation.status === "ok") {
      setState({ pipeline: { ...r, question } });
      await runScenario(r.spec, { replaceLineage: true });
    } else {
      setState({ pipeline: { ...r, question } });
      navigate("review");
    }
  } finally {
    setState({ interpreting: false });
  }
}

/** Apply structured edits to the current experiment and run the result as a new variant. */
export async function runVariant(ops: PatchOp[], label: string) {
  const cur = getState().current;
  if (!cur) return;
  const p = applyPatch(cur.spec, ops, label);
  if (!p.ok || !p.spec) { toast(`No se pudo aplicar el cambio: ${p.errors.join(" · ")}`, "error"); return; }
  return runScenario({ ...p.spec, variantOf: cur.spec.id, variantLabel: label.slice(0, 60) }, { label, variantOf: cur });
}

export async function previewEdit(text: string) {
  const cur = getState().current;
  if (!cur) return null;
  return interpretEdit(text, cur.spec, aiConfig());
}

export function showExperiment(key: string) {
  const e = getState().variants.find((x) => x.key === key);
  if (e) setState({ current: e });
}

export function saveCurrent(title?: string): boolean {
  const cur = getState().current;
  if (!cur) return false;
  const ok = storage.save({
    id: `${cur.spec.id}-${Date.now().toString(36)}`,
    title: (title || cur.spec.title).slice(0, 120),
    question: cur.spec.question || cur.spec.title,
    savedAt: Date.now(),
    spec: cur.spec,
    highlights: highlights(cur.out, 3),
  });
  toast(ok ? "Experimento guardado. Lo encontrás en «Guardados»." : "No se pudo guardar (almacenamiento lleno o deshabilitado).", ok ? "ok" : "error");
  return ok;
}

/**
 * Application state: a tiny observable store (no framework dependency beyond Preact hooks).
 * The heavy objects (SimOutput typed arrays) live here by reference and are never cloned.
 */
import { useEffect, useState } from "preact/hooks";
import type { ScenarioSpec } from "../protocol/schema";
import type { SimOutput } from "../engines/types";
import type { PipelineResult } from "../interpreter";
import { storage, type Settings } from "../platform/storage";

export type Screen = "home" | "review" | "lab" | "explore" | "saved" | "settings" | "compare";

export interface Experiment {
  /** Unique within the session. */
  key: string;
  /** "A", "B", "C"… within a lineage of variants. */
  letter: string;
  label: string;
  spec: ScenarioSpec;
  out: SimOutput;
}

export interface Toast { id: number; text: string; kind: "info" | "ok" | "warn" | "error"; action?: { label: string; run: () => void } }

export interface AppState {
  screen: Screen;
  history: Screen[];
  settings: Settings;
  question: string;
  interpreting: boolean;
  pipeline?: PipelineResult & { question: string };
  run?: { title: string; progress: number; message: string; heavy?: string };
  /** Experiment shown in the lab. */
  current?: Experiment;
  /** All runs of the current lineage (original + variants), in creation order. */
  variants: Experiment[];
  compare?: [string, string];
  toasts: Toast[];
  online: boolean;
}

let state: AppState = {
  screen: "home",
  history: [],
  settings: storage.settings(),
  question: "",
  interpreting: false,
  variants: [],
  toasts: [],
  online: typeof navigator === "undefined" ? true : navigator.onLine !== false,
};

const subs = new Set<() => void>();

export const getState = () => state;

export function setState(patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) {
  const p = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...p };
  for (const s of subs) s();
}

export function useStore<T>(select: (s: AppState) => T): T {
  const [, force] = useState(0);
  const value = select(state);
  useEffect(() => {
    let last = select(state);
    const fn = () => {
      const next = select(state);
      if (next !== last) { last = next; force((x) => x + 1); }
    };
    subs.add(fn);
    return () => { subs.delete(fn); };
  }, []);
  return value;
}

let toastSeq = 0;
export function toast(text: string, kind: Toast["kind"] = "info", action?: Toast["action"], ms = kind === "error" ? 7000 : 4200) {
  const id = ++toastSeq;
  setState((s) => ({ toasts: [...s.toasts.filter((t) => t.text !== text), { id, text, kind, action }].slice(-3) }));
  setTimeout(() => dismissToast(id), ms);
}
export function dismissToast(id: number) {
  setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
}

export function updateSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch };
  storage.saveSettings(settings);
  setState({ settings });
}

const ROOTS: Screen[] = ["home", "explore", "saved", "settings"];

export function navigate(screen: Screen) {
  if (screen === state.screen) return;
  if (ROOTS.includes(screen)) setState({ screen, history: [] });
  else setState((s) => ({ screen, history: [...s.history, s.screen] }));
}

/** Android back button / UI back: returns false when there is nowhere to go (exit app). */
export function back(): boolean {
  if (state.run) return true; // the running overlay handles cancel explicitly
  const h = state.history;
  if (h.length) {
    setState({ screen: h[h.length - 1], history: h.slice(0, -1) });
    return true;
  }
  if (state.screen !== "home") {
    setState({ screen: "home" });
    return true;
  }
  return false;
}

if (typeof window !== "undefined") {
  window.addEventListener("online", () => setState({ online: true }));
  window.addEventListener("offline", () => setState({ online: false }));
}

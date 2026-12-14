/**
 * Local persistence (no backend): settings, recent questions and saved experiments.
 * Saved experiments store the validated ScenarioSpec (not the output): re-running is
 * deterministic (seeded), so results are always recomputed by the engines, never cached text.
 */
import { parseScenario, type ScenarioSpec } from "../protocol/schema";
import { secrets } from "./bridge";

export interface Settings {
  quality: "basic" | "intermediate" | "advanced";
  aiEnabled: boolean;
  model: string;
  effort: "low" | "medium" | "high";
  narration: boolean;
  narrationRate: number;
  remoteUrl: string;
  timeMapping: "adaptive" | "linear";
  complexity: "basic" | "intermediate" | "advanced";
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  quality: "intermediate",
  aiEnabled: true,
  model: "claude-opus-5-5",
  effort: "low",
  narration: false,
  narrationRate: 1,
  remoteUrl: "",
  timeMapping: "adaptive",
  complexity: "intermediate",
  onboarded: false,
};

export interface SavedExperiment {
  id: string;
  title: string;
  question: string;
  savedAt: number;
  spec: ScenarioSpec;
  highlights: { label: string; display: string }[];
}

const K = { settings: "mv.settings", recents: "mv.recents", saved: "mv.saved" };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // quota exceeded / storage disabled
  }
}

export const storage = {
  settings(): Settings {
    return { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(K.settings, {}) };
  },
  saveSettings(s: Settings) {
    write(K.settings, s);
  },
  apiKey(): string {
    return secrets.get("anthropic_api_key") ?? "";
  },
  /** Returns false if the key could not be stored. */
  setApiKey(k: string): boolean {
    if (k.trim()) return secrets.set("anthropic_api_key", k.trim());
    secrets.remove("anthropic_api_key");
    return true;
  },
  recents(): string[] {
    return read<string[]>(K.recents, []);
  },
  addRecent(q: string) {
    const t = q.trim();
    if (!t) return;
    const list = [t, ...storage.recents().filter((x) => x !== t)].slice(0, 12);
    write(K.recents, list);
  },
  clearRecents() {
    write(K.recents, []);
  },
  saved(): SavedExperiment[] {
    // re-validate on load: a stored spec from an older version that no longer validates is dropped
    return read<SavedExperiment[]>(K.saved, []).filter((s) => parseScenario(s.spec).ok);
  },
  save(e: SavedExperiment): boolean {
    const list = [e, ...storage.saved().filter((x) => x.id !== e.id)].slice(0, 100);
    return write(K.saved, list);
  },
  rename(id: string, title: string) {
    write(K.saved, storage.saved().map((x) => (x.id === id ? { ...x, title } : x)));
  },
  remove(id: string) {
    write(K.saved, storage.saved().filter((x) => x.id !== id));
  },
  clearAll() {
    for (const k of Object.values(K)) localStorage.removeItem(k);
    secrets.remove("anthropic_api_key");
  },
};

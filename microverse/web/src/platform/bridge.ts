/**
 * Platform bridge. On Android the Java shell injects `window.MicroverseNative` (a
 * @JavascriptInterface) and delivers asynchronous events through `window.__mvNative(json)`.
 * In a desktop browser the same API falls back to Web Speech, speechSynthesis and localStorage.
 */

interface NativeApi {
  speechAvailable(): boolean;
  startListening(lang: string): void;
  stopListening(): void;
  cancelListening(): void;
  ttsAvailable(): boolean;
  ttsSpeak(text: string, id: string, rate: number): void;
  ttsStop(): void;
  secretGet(key: string): string | null;
  /** false when the Keystore could not encrypt the value (nothing was stored). */
  secretSet(key: string, value: string): boolean;
  secretDelete(key: string): void;
  share(title: string, text: string): void;
  shareImage(dataUrl: string, title: string): void;
  openUrl(url: string): void;
  appVersion(): string;
  memoryClass(): number;
}

type NativeEvent =
  | { type: "speech"; event: "ready" | "begin" | "partial" | "final" | "error" | "end" | "rms"; text?: string; code?: number; message?: string; level?: number }
  | { type: "tts"; event: "start" | "done" | "error"; id: string }
  | { type: "permission"; name: "mic"; granted: boolean };

declare global {
  interface Window {
    MicroverseNative?: NativeApi;
    __mvNative?: (json: string) => void;
    webkitSpeechRecognition?: new () => WebSpeechRecognition;
    SpeechRecognition?: new () => WebSpeechRecognition;
  }
}
interface WebSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

const native = (): NativeApi | undefined => (typeof window !== "undefined" ? window.MicroverseNative : undefined);
export const isAndroid = () => !!native();

const listeners = new Set<(e: NativeEvent) => void>();
if (typeof window !== "undefined") {
  window.__mvNative = (json: string) => {
    try {
      const e = JSON.parse(json) as NativeEvent;
      for (const l of listeners) l(e);
    } catch {
      /* ignore malformed events */
    }
  };
}

// ------------------------------------------------------------------ speech recognition
export type SpeechState = "idle" | "starting" | "listening" | "processing" | "error";
export interface SpeechCallbacks {
  onState(s: SpeechState): void;
  onPartial(text: string): void;
  onFinal(text: string): void;
  onError(message: string, kind: "permission" | "no-match" | "network" | "busy" | "unavailable" | "other"): void;
  onLevel?(level: number): void;
}

const ANDROID_SPEECH_ERRORS: Record<number, [string, SpeechCallbacks extends never ? never : "permission" | "no-match" | "network" | "busy" | "unavailable" | "other"]> = {
  1: ["Tiempo de red agotado al reconocer la voz.", "network"],
  2: ["Error de red en el reconocimiento de voz.", "network"],
  3: ["Error de audio del micrófono.", "other"],
  4: ["El servicio de reconocimiento devolvió un error.", "other"],
  5: ["El reconocimiento de voz se interrumpió.", "other"],
  6: ["No se detectó voz. Probá de nuevo hablando más cerca.", "no-match"],
  7: ["No se entendió lo que dijiste. Probá de nuevo.", "no-match"],
  8: ["El reconocedor está ocupado. Esperá un momento.", "busy"],
  9: ["Falta el permiso de micrófono.", "permission"],
  11: ["El reconocimiento de voz no está disponible en el dispositivo.", "unavailable"],
  12: ["El idioma español no está disponible para el reconocimiento.", "unavailable"],
  13: ["El idioma no está disponible para el reconocimiento.", "unavailable"],
};

export class SpeechInput {
  private web?: WebSpeechRecognition;
  private active = false;
  private finalText = "";
  private unsub?: () => void;
  constructor(private cb: SpeechCallbacks, private lang = "es-AR") {}

  static available(): boolean {
    const n = native();
    if (n) return n.speechAvailable();
    return typeof window !== "undefined" && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  start() {
    if (this.active) return;
    this.finalText = "";
    const n = native();
    if (n) {
      if (!n.speechAvailable()) return this.cb.onError("Este dispositivo no tiene un servicio de reconocimiento de voz instalado.", "unavailable");
      const l = (e: NativeEvent) => this.onNative(e);
      listeners.add(l);
      this.unsub = () => listeners.delete(l);
      this.active = true;
      this.cb.onState("starting");
      n.startListening(this.lang);
      return;
    }
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) return this.cb.onError("Tu navegador no soporta dictado por voz. Escribí la pregunta o usá la app de Android.", "unavailable");
    const r = new Ctor();
    r.lang = this.lang;
    r.interimResults = true;
    r.continuous = true;
    r.maxAlternatives = 1;
    r.onstart = () => this.cb.onState("listening");
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) this.finalText += res[0].transcript;
        else interim += res[0].transcript;
      }
      this.cb.onPartial((this.finalText + " " + interim).trim());
    };
    r.onerror = (e) => {
      const kind = e.error === "not-allowed" || e.error === "service-not-allowed" ? "permission" : e.error === "no-speech" ? "no-match" : e.error === "network" ? "network" : "other";
      this.cb.onError(kind === "permission" ? "Permiso de micrófono denegado." : kind === "no-match" ? "No se detectó voz." : `Error de dictado (${e.error}).`, kind);
    };
    r.onend = () => {
      this.active = false;
      this.cb.onState("idle");
      if (this.finalText.trim()) this.cb.onFinal(this.finalText.trim());
    };
    this.web = r;
    this.active = true;
    this.cb.onState("starting");
    r.start();
  }

  private onNative(e: NativeEvent) {
    if (e.type === "permission" && e.name === "mic" && !e.granted) {
      this.finish();
      this.cb.onError("Sin permiso de micrófono no se puede dictar. Podés habilitarlo en Ajustes del sistema → Apps → MICROVERSE → Permisos.", "permission");
      return;
    }
    if (e.type !== "speech") return;
    switch (e.event) {
      case "ready": this.cb.onState("listening"); break;
      case "begin": this.cb.onState("listening"); break;
      case "rms": this.cb.onLevel?.(e.level ?? 0); break;
      case "partial": this.cb.onPartial(e.text ?? ""); break;
      case "end": this.cb.onState("processing"); break;
      case "final":
        this.finish();
        this.cb.onFinal(e.text ?? "");
        break;
      case "error": {
        this.finish();
        const [msg, kind] = ANDROID_SPEECH_ERRORS[e.code ?? 0] ?? [e.message ?? "Error de reconocimiento de voz.", "other"];
        this.cb.onError(msg, kind as never);
        break;
      }
    }
  }

  private finish() {
    this.active = false;
    this.unsub?.();
    this.unsub = undefined;
    this.cb.onState("idle");
  }

  stop() {
    const n = native();
    if (n) { n.stopListening(); this.cb.onState("processing"); return; }
    this.web?.stop();
  }

  cancel() {
    const n = native();
    if (n) { n.cancelListening(); this.finish(); return; }
    this.finalText = "";
    this.web?.abort();
    this.active = false;
    this.cb.onState("idle");
  }

  get listening() { return this.active; }
}

// ------------------------------------------------------------------ text to speech
export class Speaker {
  private unsub?: () => void;
  private pending = new Map<string, () => void>();
  private seq = 0;
  rate = 1;

  static available(): boolean {
    const n = native();
    if (n) return n.ttsAvailable();
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  constructor() {
    const l = (e: NativeEvent) => {
      if (e.type === "tts" && (e.event === "done" || e.event === "error")) {
        const done = this.pending.get(e.id);
        this.pending.delete(e.id);
        done?.();
      }
    };
    listeners.add(l);
    this.unsub = () => listeners.delete(l);
  }

  /** Speak and resolve when finished (or stopped). */
  speak(text: string): Promise<void> {
    const id = `u${++this.seq}`;
    const n = native();
    return new Promise<void>((resolve) => {
      if (n) {
        this.pending.set(id, resolve);
        n.ttsSpeak(text, id, this.rate);
        return;
      }
      if (!("speechSynthesis" in window)) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "es-AR";
      u.rate = this.rate;
      const voices = speechSynthesis.getVoices();
      const v = voices.find((x) => x.lang.startsWith("es-AR")) ?? voices.find((x) => x.lang.startsWith("es"));
      if (v) u.voice = v;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      speechSynthesis.speak(u);
    });
  }

  stop() {
    const n = native();
    if (n) n.ttsStop();
    else if ("speechSynthesis" in window) speechSynthesis.cancel();
    for (const r of this.pending.values()) r();
    this.pending.clear();
  }

  dispose() {
    this.stop();
    this.unsub?.();
  }
}

// ------------------------------------------------------------------ secrets, share
const SECRET_PREFIX = "mv.secret.";
export const secrets = {
  /** Android: encrypted with a hardware-backed key (Keystore AES-GCM). Browser: localStorage (warned in Settings). */
  get(key: string): string | null {
    const n = native();
    if (n) return n.secretGet(key);
    return localStorage.getItem(SECRET_PREFIX + key);
  },
  /** Returns false if the value could not be stored. */
  set(key: string, value: string): boolean {
    const n = native();
    if (n) return n.secretSet(key, value);
    try { localStorage.setItem(SECRET_PREFIX + key, value); return true; } catch { return false; }
  },
  remove(key: string) {
    const n = native();
    if (n) return n.secretDelete(key);
    localStorage.removeItem(SECRET_PREFIX + key);
  },
  secure: () => isAndroid(),
};

export async function shareText(title: string, text: string): Promise<"shared" | "copied" | "failed"> {
  const n = native();
  if (n) { n.share(title, text); return "shared"; }
  try {
    if (navigator.share) { await navigator.share({ title, text }); return "shared"; }
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

export async function shareImage(dataUrl: string, title: string): Promise<"shared" | "downloaded"> {
  const n = native();
  if (n) { n.shareImage(dataUrl, title); return "shared"; }
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `${title.replace(/[^\w-]+/g, "_").slice(0, 40) || "microverse"}.png`;
  a.click();
  return "downloaded";
}

export const appVersion = () => native()?.appVersion() ?? "web";
/** Total device RAM in MB (Android ActivityManager.MemoryInfo.totalMem), or the browser's navigator.deviceMemory estimate. */
export function deviceMemoryMB(): number {
  const n = native();
  if (n) return n.memoryClass();
  const dm = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return dm ? dm * 1024 : 4096;
}

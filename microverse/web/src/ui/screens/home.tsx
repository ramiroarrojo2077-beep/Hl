import { useEffect, useRef, useState } from "preact/hooks";
import { LIBRARY } from "../../data/library";
import { storage } from "../../platform/storage";
import { ask, quickRun, aiReady } from "../actions";
import { useStore, updateSettings, navigate } from "../store";
import { Icon, Logo } from "../components/icons";
import { Mic } from "../components/mic";
import { Seg } from "../components/common";
import { ExperimentCard } from "../components/expcard";

const SUGGESTIONS = [
  "¿Qué pasaría si la Luna chocara contra la Tierra?",
  "¿Qué pasaría si Júpiter desapareciera?",
  "¿Qué pasaría si la Tierra dejara de girar?",
  "¿Qué pasaría si la Tierra tuviera dos soles?",
  "¿Qué pasaría si se congelaran los océanos?",
  "¿Qué pasaría si viajáramos al 99,9% de la velocidad de la luz?",
];

export function Home() {
  const question = useStore((s) => s.question);
  const interpreting = useStore((s) => s.interpreting);
  const complexity = useStore((s) => s.settings.complexity);
  const aiEnabled = useStore((s) => s.settings.aiEnabled);
  const online = useStore((s) => s.online);
  const current = useStore((s) => s.current);
  const [text, setText] = useState(question);
  const [partial, setPartial] = useState("");
  const [micStatus, setMicStatus] = useState<{ text: string; error: boolean }>({ text: "", error: false });
  const [recents, setRecents] = useState(storage.recents());
  const ta = useRef<HTMLTextAreaElement>(null);
  const baseText = useRef("");

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(220, el.scrollHeight) + "px";
  }, [text, partial]);

  const submit = () => ask(partial ? `${baseText.current} ${partial}`.trim() : text);
  const featured = LIBRARY.filter((e) => e.featured);
  const ai = aiEnabled && aiReady();

  return (
    <div class="screen narrow">
      <div class="bg-sky" />
      <div class="hero">
        <div class="logo"><Logo />MICROVERSE</div>
        <div class="whatif">WHAT IF?</div>
        <div class="tagline">Preguntá «¿qué pasaría si…?» y mirá cómo lo resuelven motores físicos reales, en 3D.</div>

        <div class="ask">
          <div class="ask-inner">
            <textarea
              ref={ta}
              value={partial ? `${baseText.current}${baseText.current ? " " : ""}${partial}` : text}
              placeholder="¿Qué pasaría si…?"
              aria-label="Tu pregunta"
              maxLength={2000}
              onInput={(e) => { setText((e.target as HTMLTextAreaElement).value); setPartial(""); }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
              class={partial ? "partial" : ""}
            />
            <div class="ask-actions">
              <Mic
                onPartial={(t) => { if (!partial) baseText.current = text.trim(); setPartial(t); }}
                onFinal={(t) => {
                  const merged = `${baseText.current}${baseText.current ? " " : ""}${t}`.trim();
                  setPartial("");
                  setText(merged);
                  baseText.current = "";
                  setMicStatus({ text: "Revisá o corregí el texto y tocá «Simular».", error: false });
                  ta.current?.focus();
                }}
                onStatus={(t, error) => setMicStatus({ text: t, error })}
              />
              <div class="grow small dim" style="text-align:left">
                {ai ? <span><Icon name="sparkles" /> IA activa</span> : online ? "Intérprete local" : "Sin conexión · intérprete local"}
              </div>
              <button class="btn primary" disabled={interpreting || !(text.trim() || partial)} onClick={submit}>
                {interpreting ? "Analizando…" : "Simular"}<Icon name="arrow" />
              </button>
            </div>
            <div class={`mic-status ${micStatus.error ? "err" : ""}`} role="status">{micStatus.text}</div>
          </div>
        </div>

        <div class="complexity">
          <span class="small muted">Nivel</span>
          <Seg label="Nivel de simulación" value={complexity} onChange={(v) => updateSettings({ complexity: v })} options={[{ value: "basic", label: "Básico" }, { value: "intermediate", label: "Intermedio" }, { value: "advanced", label: "Avanzado" }]} />
        </div>
      </div>

      <div class="section-title"><h2>Probá con</h2></div>
      <div class="chips">
        {SUGGESTIONS.map((q) => <button key={q} class="chip" onClick={() => { setText(q); setPartial(""); }}>{q.replace("¿Qué pasaría si ", "").replace("?", "")}</button>)}
      </div>

      <div class="section-title"><h2>Destacados</h2><button class="btn link small" onClick={() => navigate("explore")}>Ver todos</button></div>
      <div class="exp-row">
        {featured.map((e) => <ExperimentCard key={e.id} e={e} onOpen={(x) => quickRun(x.question)} />)}
      </div>

      <button class="lab-entry" onClick={() => (current ? navigate("lab") : quickRun(LIBRARY[0].question))}>
        <Icon name="flask" />
        <div class="grow">
          <div style="font-weight:600">{current ? "Volver al laboratorio" : "Abrir el laboratorio: demo Tierra–Luna"}</div>
          <div class="small muted">{current ? current.spec.title : "Caída de la Luna, límite de Roche, colisión gigante y escombros, calculados en el dispositivo."}</div>
        </div>
        <Icon name="arrow" />
      </button>

      {recents.length > 0 && (
        <>
          <div class="section-title"><h2>Recientes</h2><button class="btn link small" onClick={() => { storage.clearRecents(); setRecents([]); }}>Borrar</button></div>
          {recents.slice(0, 6).map((q) => (
            <button key={q} class="list-item" onClick={() => { setText(q); ask(q); }}>
              <Icon name="clock" /><span class="grow ellipsis">{q}</span><Icon name="arrow" />
            </button>
          ))}
        </>
      )}
    </div>
  );
}

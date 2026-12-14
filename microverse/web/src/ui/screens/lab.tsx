/**
 * Lab: the 3D viewer dominates; transport (timeline + controls) and a tabbed sheet sit below.
 * Simulation time (engine frames) is decoupled from presentation time; playback speed only changes
 * how fast stored frames are shown, never the physics.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { LabRenderer, type HudItem, type ViewOptions } from "../../render/lab";
import { createScene } from "../../render/scenes";
import { Timeline, Playback, SPEEDS } from "../../sim/playback";
import { Narrator, buildCues, type Cue } from "../../results/narration";
import { highlights } from "../../results/explanation";
import { fmtDuration } from "../../core/format";
import { shareText, shareImage } from "../../platform/bridge";
import type { SimEvent } from "../../engines/types";
import { useStore, navigate, toast, updateSettings, getState, type Experiment } from "../store";
import { saveCurrent } from "../actions";
import { Icon } from "../components/icons";
import { ValidationBadge, Modal } from "../components/common";
import { ResultsPanel, ExplainPanel, ChartsPanel, ParamsPanel, PropsPanel, CameraPanel, VariantsPanel } from "../components/panels";

export interface LabHandle {
  renderer: LabRenderer | null;
  pb: Playback | null;
  tl: Timeline | null;
  seekSimTime(t: number): void;
  setView(v: Partial<ViewOptions>): void;
  select(id: string | null): void;
  narration(on: boolean): void;
}

type Tab = "results" | "explain" | "charts" | "params" | "props" | "camera" | "variants";
const TABS: { id: Tab; label: string }[] = [
  { id: "results", label: "Resultados" },
  { id: "explain", label: "Explicación" },
  { id: "charts", label: "Gráficos" },
  { id: "params", label: "Parámetros" },
  { id: "props", label: "Propiedades" },
  { id: "camera", label: "Cámara" },
  { id: "variants", label: "Comparar" },
];

export function Lab() {
  const exp = useStore((s) => s.current);
  if (!exp) {
    return (
      <div class="screen no-nav"><div class="empty"><Icon name="flask" /><p>No hay ninguna simulación abierta.</p><button class="btn primary" onClick={() => navigate("home")}>Ir al inicio</button></div></div>
    );
  }
  return <LabView exp={exp} />;
}

function LabView({ exp }: { exp: Experiment }) {
  const quality = useStore((s) => s.settings.quality);
  const timeMapping = useStore((s) => s.settings.timeMapping);
  const narrationOn = useStore((s) => s.settings.narration);
  const narrationRate = useStore((s) => s.settings.narrationRate);
  const variants = useStore((s) => s.variants);
  const canvas = useRef<HTMLCanvasElement>(null);
  const labelsEl = useRef<HTMLDivElement>(null);
  const renderer = useRef<LabRenderer | null>(null);
  const pbRef = useRef<Playback | null>(null);
  const narrator = useRef<Narrator | null>(null);
  const [hud, setHud] = useState<HudItem[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [glError, setGlError] = useState<{ msg: string; recoverable: boolean } | null>(null);
  const [tick, setTick] = useState({ p: 0, t: 0, f: 0, playing: false, speed: 1 });
  const [tab, setTab] = useState<Tab>("results");
  const [sheet, setSheet] = useState<"collapsed" | "half" | "full">("collapsed");
  const [legend, setLegend] = useState(false);
  const [evt, setEvt] = useState<{ e: SimEvent | Cue; until: number; speaking?: boolean } | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);

  const tl = useMemo(() => new Timeline(exp.out, timeMapping), [exp, timeMapping]);

  // renderer lifecycle (one per lab visit)
  useEffect(() => {
    if (!canvas.current || !labelsEl.current) return;
    try {
      renderer.current = new LabRenderer(canvas.current, labelsEl.current, getState().settings.quality, {
        onHud: setHud,
        onSelect: (id) => { setSelected(id); if (id) { setTab("props"); setSheet((s) => (s === "collapsed" ? "half" : s)); } },
        onError: (msg, recoverable) => setGlError({ msg, recoverable }),
      });
    } catch (e) {
      setGlError({ msg: e instanceof Error ? e.message : String(e), recoverable: false });
    }
    return () => { renderer.current?.dispose(); renderer.current = null; };
  }, []);

  useEffect(() => { renderer.current?.setQuality(quality); }, [quality]);

  // load the experiment into the scene + build playback
  useEffect(() => {
    const r = renderer.current;
    const prev = pbRef.current;
    const pb = new Playback(tl);
    if (prev && prev.tl.frameTimes === tl.frameTimes) { pb.pTime = Math.min(tl.duration, tl.presentationAtFrame(tl.frameAtSimTime(prev.simTime))); pb.speed = prev.speed; pb.playing = prev.playing; }
    else pb.playing = true;
    pbRef.current = pb;
    narrator.current?.dispose();
    const n = new Narrator(buildCues(exp.out), getState().settings.narrationRate);
    n.onCue = (c) => setEvt(c ? { e: c, until: performance.now() + 60_000, speaking: true } : null);
    n.setEnabled(getState().settings.narration, pb.simTime);
    narrator.current = n;
    if (r) {
      try {
        r.load(createScene(exp.out), exp.out, exp.spec, tl);
        r.getFrame = () => pb.frame;
        setGlError(null);
      } catch (e) {
        setGlError({ msg: "No se pudo construir la escena 3D: " + (e instanceof Error ? e.message : e), recoverable: false });
      }
    }
    setSelected(null);
    return () => { n.dispose(); };
  }, [exp, tl]);

  useEffect(() => { narrator.current?.setEnabled(narrationOn, pbRef.current?.simTime ?? 0); }, [narrationOn]);
  useEffect(() => { narrator.current?.setRate(narrationRate); }, [narrationRate]);

  // playback clock
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastUi = 0;
    let lastT = pbRef.current?.simTime ?? 0;
    const events = exp.out.events.filter((e) => e.importance >= 2);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const pb = pbRef.current;
      if (!pb) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      pb.tick(dt);
      const t = pb.simTime;
      narrator.current?.tick(t, pb.playing);
      if (pb.playing && t > lastT && !narrator.current?.enabled) {
        const crossed = events.filter((e) => e.t > lastT && e.t <= t);
        if (crossed.length) setEvt({ e: crossed[crossed.length - 1], until: now + 4500 });
      }
      lastT = t;
      if (now - lastUi > 80) {
        lastUi = now;
        setTick({ p: pb.pTime, t, f: pb.frame, playing: pb.playing, speed: pb.speed });
        setEvt((cur) => (cur && !cur.speaking && cur.until < now ? null : cur));
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [exp]);

  const pb = pbRef.current;
  const handle: LabHandle = {
    renderer: renderer.current,
    pb,
    tl,
    seekSimTime: (t) => { pbRef.current?.seekSimTime(t); narrator.current?.pause(); },
    setView: (v) => renderer.current?.setView(v),
    select: (id) => renderer.current?.select(id),
    narration: (on) => updateSettings({ narration: on }),
  };

  if (import.meta.env.DEV) (window as unknown as { __mvLab?: unknown }).__mvLab = { handle, pb: pbRef.current, events: exp.out.events, end: tl.frameTimes[tl.n - 1] };

  const togglePlay = () => {
    const p = pbRef.current;
    if (!p) return;
    if (p.playing) { p.pause(); narrator.current?.pause(); } else p.play();
    setTick((x) => ({ ...x, playing: p.playing }));
  };
  const jumpEvent = (dir: 1 | -1) => {
    const p = pbRef.current;
    if (!p) return;
    const t = p.simTime;
    const evs = exp.out.events.filter((e) => e.kind !== "start");
    const target = dir > 0 ? evs.find((e) => e.t > t + 1e-6) : [...evs].reverse().find((e) => e.t < t - 1e-6);
    if (target) { p.seekSimTime(target.t); setEvt({ e: target, until: performance.now() + 4500 }); }
    else if (dir < 0) p.restart();
  };
  const share = async () => {
    const lines = highlights(exp.out, 5).map((h) => `• ${h.label}: ${h.display}`).join("\n");
    const r = await shareText(exp.spec.title, `${exp.spec.title}\n${lines}\n\nSimulado con MICROVERSE (${exp.out.validation === "validated" ? "modelo validado" : "simulación aproximada"}).`);
    if (r === "copied") toast("Resumen copiado al portapapeles.", "ok");
    else if (r === "failed") toast("No se pudo compartir.", "error");
  };
  const snapshot = async () => {
    const r = renderer.current;
    if (!r) return;
    try {
      const res = await shareImage(r.snapshot(), exp.spec.title);
      if (res === "downloaded") toast("Imagen descargada.", "ok");
    } catch (e) {
      toast("No se pudo capturar la imagen: " + (e instanceof Error ? e.message : e), "error");
    }
  };

  const total = tl.frameTimes[tl.n - 1];
  const frac = tl.duration > 0 ? tick.p / tl.duration : 0;
  const rate = tl.rate(tick.f, tick.speed);
  const markers = useMemo(() => exp.out.events.filter((e) => e.kind !== "start" && e.kind !== "end").map((e) => ({ e, x: tl.duration > 0 ? tl.presentationAtFrame(tl.frameAtSimTime(e.t)) / tl.duration : 0 })), [exp, tl]);
  const legendItems = renderer.current?.scenesModule?.legend() ?? [];

  const scrub = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLDivElement;
    const rect = el.getBoundingClientRect();
    const move = (ev: PointerEvent) => {
      pbRef.current?.seekFraction((ev.clientX - rect.left) / rect.width);
      narrator.current?.pause();
      setTick((x) => ({ ...x, p: pbRef.current!.pTime }));
    };
    move(e);
    el.setPointerCapture(e.pointerId);
    el.onpointermove = move;
    el.onpointerup = () => { el.onpointermove = null; el.onpointerup = null; };
  };

  return (
    <div class="lab">
      <div class="viewport">
        <canvas ref={canvas} aria-label="Vista 3D de la simulación" />
        <div class="labels" ref={labelsEl} />
        <div class="lab-top">
          <button class="icon-btn" aria-label="Volver" onClick={() => navigate("home")}><Icon name="back" /></button>
          <div class="lab-title">
            <h1>{exp.spec.title}</h1>
            <div class="row wrap">
              <ValidationBadge level={exp.out.validation} short />
              {variants.length > 1 && <span class={`variant-dot v${exp.letter}`} style="width:22px;height:22px;font-size:11px" title={exp.label}>{exp.letter}</span>}
            </div>
          </div>
          <button class={`icon-btn ${narrationOn ? "active" : ""}`} aria-label={narrationOn ? "Desactivar narración" : "Activar narración"} aria-pressed={narrationOn} onClick={() => handle.narration(!narrationOn)}><Icon name={narrationOn ? "volume" : "volumeOff"} /></button>
          <button class="icon-btn" aria-label="Guardar experimento" onClick={() => setSaveOpen(true)}><Icon name="save" /></button>
          <button class="icon-btn" aria-label="Compartir resumen" onClick={share}><Icon name="share" /></button>
        </div>
        <div class="hud" aria-live="off">
          <div class="item"><span class="k">t</span><span class="v">{fmtDuration(tick.t)}</span></div>
          {hud.map((h) => <div class="item" key={h.label}><span class="k">{h.label}</span><span class="v">{h.value}</span></div>)}
        </div>
        {evt && (
          <div class={`event-toast ${"kind" in evt.e && evt.e.kind === "warning" ? "warning" : ""} ${evt.speaking ? "speaking" : ""}`} role="status" onClick={() => setEvt(null)}>
            <div class="t">{evt.speaking && <Icon name="volume" />} {evt.e.title}</div>
            <div class="d">{"detail" in evt.e ? evt.e.detail : evt.e.text}</div>
          </div>
        )}
        <button class="icon-btn legend-btn" aria-label="Escalas y leyenda" onClick={() => setLegend((x) => !x)}><Icon name="info" /></button>
        {legend && (
          <div class="card legend">
            <div class="row"><b class="grow">Leyenda y escalas</b><button class="icon-btn ghost" style="width:28px;height:28px" aria-label="Cerrar" onClick={() => setLegend(false)}><Icon name="close" /></button></div>
            <ul class="clean">{legendItems.map((l) => <li key={l}>{l}</li>)}</ul>
            <button class="btn small" style="margin-top:8px" onClick={snapshot}><Icon name="image" />Capturar imagen</button>
          </div>
        )}
        {glError && (
          <div class="gl-error">
            <div class="card" style="max-width:420px">
              <h3>Problema con la vista 3D</h3>
              <p class="small muted">{glError.msg}</p>
              <p class="small">Los resultados numéricos siguen disponibles en el panel inferior.</p>
              <div class="row wrap">
                {glError.recoverable && <button class="btn primary small" onClick={() => { setGlError(null); renderer.current?.start(); }}>Reintentar</button>}
                {quality !== "basic" && <button class="btn small" onClick={() => { updateSettings({ quality: "basic" }); setGlError(null); renderer.current?.start(); }}>Bajar a calidad Básica</button>}
                <button class="btn small" onClick={() => { setGlError(null); setSheet("full"); }}>Ver resultados</button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div class="transport">
        <div class="timeline" onPointerDown={scrub} role="slider" aria-label="Línea de tiempo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(frac * 100)} aria-valuetext={fmtDuration(tick.t)}
          tabIndex={0} onKeyDown={(e) => { if (e.key === "ArrowRight") pbRef.current?.step(1); else if (e.key === "ArrowLeft") pbRef.current?.step(-1); else if (e.key === " ") { e.preventDefault(); togglePlay(); } }}>
          <div class="track" />
          <div class="fill" style={{ width: `${frac * 100}%` }} />
          {markers.map((m, i) => <div key={i} class={`mark i${m.e.importance}`} style={{ left: `${m.x * 100}%` }} title={`${m.e.title} · ${fmtDuration(m.e.t)}`} />)}
          <div class="knob" style={{ left: `${frac * 100}%` }} />
        </div>
        <div class="times">
          <span>0</span>
          <span><span class="now">{fmtDuration(tick.t)}</span> <span class="dim">simulados</span></span>
          <span>{fmtDuration(total)}</span>
        </div>
        <div class="controls">
          <button class="icon-btn ghost" aria-label="Reiniciar" onClick={() => { pbRef.current?.restart(); narrator.current?.pause(); }}><Icon name="restart" /></button>
          <button class="icon-btn ghost" aria-label="Evento anterior" onClick={() => jumpEvent(-1)}><Icon name="prevEvent" /></button>
          <button class="icon-btn ghost" aria-label="Paso atrás" onClick={() => pbRef.current?.step(-1)}><Icon name="stepBack" /></button>
          <button class="play" aria-label={tick.playing ? "Pausa" : "Reproducir"} onClick={togglePlay}><Icon name={tick.playing ? "pause" : "play"} /></button>
          <button class="icon-btn ghost" aria-label="Paso adelante" onClick={() => pbRef.current?.step(1)}><Icon name="stepFwd" /></button>
          <button class="icon-btn ghost" aria-label="Evento siguiente" onClick={() => jumpEvent(1)}><Icon name="nextEvent" /></button>
          <select class="speed" aria-label="Velocidad de reproducción" value={String(tick.speed)} onChange={(e) => { const v = Number((e.target as HTMLSelectElement).value); if (pbRef.current) pbRef.current.speed = v; setTick((x) => ({ ...x, speed: v })); }}>
            {SPEEDS.map((s) => <option key={s} value={String(s)}>{s}×</option>)}
          </select>
        </div>
        <div class="rate-note">{rate > 0 ? `1 s real ≈ ${fmtDuration(rate)} de simulación · ${timeMapping === "adaptive" ? "tiempo adaptativo" : "tiempo lineal"}` : ""}</div>
      </div>

      <div class={`sheet ${sheet}`}>
        <div class="sheet-tabs" role="tablist">
          <button class="icon-btn ghost" style="width:36px;height:36px" aria-label={sheet === "collapsed" ? "Expandir panel" : "Contraer panel"} onClick={() => setSheet(sheet === "collapsed" ? "half" : sheet === "half" ? "full" : "collapsed")}>
            <Icon name={sheet === "full" ? "down" : "up"} />
          </button>
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} class={`tab ${tab === t.id && sheet !== "collapsed" ? "on" : ""}`}
              onClick={() => { if (tab === t.id && sheet !== "collapsed") setSheet("collapsed"); else { setTab(t.id); if (sheet === "collapsed") setSheet("half"); } }}>
              {t.label}{t.id === "variants" && variants.length > 1 ? ` (${variants.length})` : ""}
            </button>
          ))}
        </div>
        {sheet !== "collapsed" || typeof window !== "undefined" && window.innerWidth >= 900 ? (
          <div class="sheet-body" role="tabpanel">
            {tab === "results" && <ResultsPanel exp={exp} handle={handle} />}
            {tab === "explain" && <ExplainPanel exp={exp} handle={handle} narrationOn={narrationOn} />}
            {tab === "charts" && <ChartsPanel exp={exp} handle={handle} simTime={tick.t} />}
            {tab === "params" && <ParamsPanel exp={exp} />}
            {tab === "props" && <PropsPanel exp={exp} handle={handle} selected={selected} simTime={tick.t} />}
            {tab === "camera" && <CameraPanel exp={exp} handle={handle} />}
            {tab === "variants" && <VariantsPanel exp={exp} />}
          </div>
        ) : null}
      </div>

      {saveOpen && <SaveDialog title={exp.spec.title} onClose={() => setSaveOpen(false)} />}
    </div>
  );
}

function SaveDialog({ title, onClose }: { title: string; onClose: () => void }) {
  const [name, setName] = useState(title);
  return (
    <Modal title="Guardar experimento" onClose={onClose}>
      <p class="small muted">Se guarda la configuración validada. Al abrirlo, los motores vuelven a calcular todo (los resultados no se guardan como texto).</p>
      <div class="field"><label for="save-name">Nombre</label><input id="save-name" class="input" type="text" maxLength={120} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} /></div>
      <div class="row"><button class="btn grow" onClick={onClose}>Cancelar</button><button class="btn primary grow" onClick={() => { if (saveCurrent(name.trim() || title)) onClose(); }}>Guardar</button></div>
    </Modal>
  );
}

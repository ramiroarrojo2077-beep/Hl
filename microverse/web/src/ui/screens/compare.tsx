/**
 * Side-by-side comparison of two variants. Both panes are driven by the SAME simulation time
 * (variant A's clock), so what you see at each instant is physically comparable.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { LabRenderer, type HudItem } from "../../render/lab";
import { createScene } from "../../render/scenes";
import { Timeline, Playback, SPEEDS } from "../../sim/playback";
import { fmtDuration } from "../../core/format";
import { useStore, navigate, getState, setState, type Experiment } from "../store";
import { Icon } from "../components/icons";
import { ValidationBadge } from "../components/common";

export function Compare() {
  const ids = useStore((s) => s.compare);
  const variants = useStore((s) => s.variants);
  const a = variants.find((v) => v.key === ids?.[0]);
  const b = variants.find((v) => v.key === ids?.[1]);
  if (!a || !b) {
    return <div class="screen no-nav"><div class="empty"><Icon name="split" /><p>Elegí dos variantes en la pestaña «Comparar» del laboratorio.</p><button class="btn primary" onClick={() => navigate("lab")}>Ir al laboratorio</button></div></div>;
  }
  return <CompareView a={a} b={b} />;
}

function Pane({ exp, frameRef, onHud, onError }: { exp: Experiment; frameRef: { current: number }; onHud: (h: HudItem[]) => void; onError: (m: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const timeMapping = useStore((s) => s.settings.timeMapping);
  useEffect(() => {
    if (!canvas.current || !labels.current) return;
    let r: LabRenderer | undefined;
    try {
      // the second pane uses one quality step lower to keep two WebGL contexts within mobile budgets
      const q = getState().settings.quality;
      r = new LabRenderer(canvas.current, labels.current, q === "advanced" ? "intermediate" : "basic", { onHud, onError: (m) => onError(m) });
      r.load(createScene(exp.out), exp.out, exp.spec, new Timeline(exp.out, timeMapping));
      r.getFrame = () => frameRef.current;
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    }
    return () => r?.dispose();
  }, [exp]);
  return (
    <>
      <canvas ref={canvas} aria-label={`Vista 3D de ${exp.label}`} />
      <div class="labels" ref={labels} />
    </>
  );
}

function CompareView({ a, b }: { a: Experiment; b: Experiment }) {
  const timeMapping = useStore((s) => s.settings.timeMapping);
  const tlA = useMemo(() => new Timeline(a.out, timeMapping), [a, timeMapping]);
  const tlB = useMemo(() => new Timeline(b.out, timeMapping), [b, timeMapping]);
  const pb = useMemo(() => { const p = new Playback(tlA); p.playing = true; return p; }, [tlA]);
  const fA = useRef(0);
  const fB = useRef(0);
  const [hudA, setHudA] = useState<HudItem[]>([]);
  const [hudB, setHudB] = useState<HudItem[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [ui, setUi] = useState({ t: 0, frac: 0, playing: true, speed: 1 });
  const endB = b.out.frameTimes[b.out.frameTimes.length - 1];

  useEffect(() => {
    let raf = 0, last = performance.now(), lastUi = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      pb.tick(Math.min(0.1, (now - last) / 1000));
      last = now;
      const t = pb.simTime;
      fA.current = pb.frame;
      fB.current = tlB.frameAtSimTime(t);
      if (now - lastUi > 80) { lastUi = now; setUi({ t, frac: pb.pTime / tlA.duration, playing: pb.playing, speed: pb.speed }); }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [pb, tlB]);

  const diffs = useMemo(() => {
    const out: { label: string; a: string; b: string }[] = [];
    for (const r of a.out.results) {
      if (r.key === "simTime") continue;
      const o = b.out.results.find((x) => x.key === r.key);
      if (o && o.display !== r.display) out.push({ label: r.label, a: r.display, b: o.display });
    }
    return out.slice(0, 6);
  }, [a, b]);

  const scrub = (e: PointerEvent) => {
    const el = e.currentTarget as HTMLDivElement;
    const rect = el.getBoundingClientRect();
    const move = (ev: PointerEvent) => pb.seekFraction((ev.clientX - rect.left) / rect.width);
    move(e);
    el.setPointerCapture(e.pointerId);
    el.onpointermove = move;
    el.onpointerup = () => { el.onpointermove = null; el.onpointerup = null; };
  };

  return (
    <div class="compare">
      <div class="lab-top">
        <button class="icon-btn" aria-label="Volver al laboratorio" onClick={() => navigate("lab")}><Icon name="back" /></button>
        <div class="lab-title"><h1>Comparación {a.letter} vs {b.letter}</h1><div class="tiny muted">Ambas vistas avanzan con el mismo tiempo simulado.</div></div>
      </div>
      <div class="split">
        {[{ e: a, hud: hudA, set: setHudA, f: fA }, { e: b, hud: hudB, set: setHudB, f: fB }].map(({ e, hud, set, f }) => (
          <div class="pane" key={e.key}>
            <Pane exp={e} frameRef={f} onHud={set} onError={setErr} />
            <div class="pane-label"><span class={`variant-dot v${e.letter}`} style="width:22px;height:22px;font-size:11px">{e.letter}</span><span class="ellipsis">{e.label}</span><ValidationBadge level={e.out.validation} short /></div>
            <div class="pane-hud hud" style="position:absolute;top:auto">
              {hud.slice(0, 2).map((h) => <div class="item" key={h.label}><span class="k">{h.label}</span><span class="v">{h.value}</span></div>)}
              {e === b && ui.t > endB && <div class="item"><span class="k">fin</span><span class="v">esta variante terminó en {fmtDuration(endB)}</span></div>}
            </div>
          </div>
        ))}
      </div>
      {err && <div class="notice error" style="margin:8px">{err}</div>}
      <div class="transport">
        <div class="timeline" onPointerDown={scrub} role="slider" aria-label="Línea de tiempo" aria-valuenow={Math.round(ui.frac * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div class="track" /><div class="fill" style={{ width: `${ui.frac * 100}%` }} /><div class="knob" style={{ left: `${ui.frac * 100}%` }} />
        </div>
        <div class="controls">
          <button class="icon-btn ghost" aria-label="Reiniciar" onClick={() => pb.restart()}><Icon name="restart" /></button>
          <span class="mono small grow center">{fmtDuration(ui.t)}</span>
          <button class="play" aria-label={ui.playing ? "Pausa" : "Reproducir"} onClick={() => { if (pb.playing) pb.pause(); else pb.play(); setUi({ ...ui, playing: pb.playing }); }}><Icon name={ui.playing ? "pause" : "play"} /></button>
          <span class="grow" />
          <select class="speed" aria-label="Velocidad" value={String(ui.speed)} onChange={(e) => { pb.speed = Number((e.target as HTMLSelectElement).value); }}>
            {SPEEDS.map((s) => <option key={s} value={String(s)}>{s}×</option>)}
          </select>
        </div>
        {diffs.length > 0 && (
          <table class="results" style="margin-top:6px">
            <tbody>{diffs.map((d) => <tr key={d.label}><td class="tiny">{d.label}</td><td class="v tiny">{d.a}</td><td class="v tiny" style="color:#ffd59a">{d.b}</td></tr>)}</tbody>
          </table>
        )}
        <button class="btn link small" onClick={() => { setState({ current: b }); navigate("lab"); }}>Abrir {b.letter} en el laboratorio</button>
      </div>
    </div>
  );
}

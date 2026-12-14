/** Lab sheet panels. All values shown come from the engine output or the validated spec. */
import { useMemo, useState } from "preact/hooks";
import type { Experiment } from "../store";
import { useStore, navigate, setState, toast, updateSettings } from "../store";
import type { LabHandle } from "../screens/lab";
import { explain, highlights } from "../../results/explanation";
import { editableFields, displayValue, type FieldDef } from "../../scenario/fields";
import { describeOp, type PatchOp } from "../../protocol/patch";
import { fmtDuration, fmtNum } from "../../core/format";
import { Speaker } from "../../platform/bridge";
import { runVariant, previewEdit, showExperiment, aiReady, aiConfig } from "../actions";
import { Icon, ENGINE_LABEL } from "./icons";
import { ValidationBadge, VALIDATION_HELP, Notice, Switch, Seg } from "./common";
import { Chart } from "./chart";
import { Mic } from "./mic";
import type { EditInterpretation } from "../../interpreter/edits";

const ORIGIN_LABEL = { computed: "calculado", derived: "derivado", reference: "referencia", visual: "visual" } as const;

// ------------------------------------------------------------------ results
export function ResultsPanel({ exp, handle }: { exp: Experiment; handle: LabHandle }) {
  const out = exp.out;
  const hl = useMemo(() => highlights(out, 4), [out]);
  const d = out.diagnostics;
  return (
    <div>
      <div class="result-grid">
        {hl.map((h, i) => <div class={`stat ${i === 0 ? "hl" : ""}`} key={h.label}><div class="k">{h.label}</div><div class={`v ${/\d/.test(h.display) ? "" : "txt"}`}>{h.display}</div></div>)}
      </div>

      <div class="section-title"><h2>Todos los resultados</h2><span class="tiny dim">{out.results.length}</span></div>
      <table class="results">
        <tbody>
          {out.results.map((r) => (
            <tr key={r.key}>
              <td>
                <div>{r.label} <span class={`tag ${r.origin}`}>{ORIGIN_LABEL[r.origin]}</span></div>
                {(r.note || r.uncertainty) && <div class="note">{[r.uncertainty && `Incertidumbre: ${r.uncertainty}`, r.note].filter(Boolean).join(" · ")}</div>}
              </td>
              <td class="v">{r.display}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div class="section-title"><h2>Eventos</h2><span class="tiny dim">tocá para ir</span></div>
      <div class="event-list">
        {out.events.map((e, i) => (
          <button key={i} class={`imp${e.importance}`} onClick={() => handle.seekSimTime(e.t)}>
            <span class="when">{fmtDuration(e.t)}</span>
            <span class="grow"><div class="ttl">{e.title}</div><div class="det">{e.detail}</div></span>
          </button>
        ))}
      </div>

      <div class="section-title"><h2>Modelo y validación</h2></div>
      <div class="card">
        <div class="row wrap"><ValidationBadge level={out.validation} /><span class="badge plain">{ENGINE_LABEL[out.engine]}</span></div>
        <p class="small muted" style="margin:8px 0 0">{VALIDATION_HELP[out.validation]}</p>
        <div class="cap-list">
          <h4 class="c">Calcula</h4><ul class="clean">{out.capabilities.computes.map((x) => <li key={x}>{x}</li>)}</ul>
          <h4 class="a">Aproxima</h4><ul class="clean">{out.capabilities.approximates.map((x) => <li key={x}>{x}</li>)}</ul>
          <h4 class="n">No modela</h4><ul class="clean">{out.capabilities.notModeled.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      </div>
      <div class="card">
        <h3>Supuestos</h3>
        <ul class="clean">{out.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
      </div>
      <div class="card">
        <h3>Diagnóstico numérico</h3>
        <dl class="kv mono small">
          {d.integrator && <><dt>Integrador</dt><dd>{d.integrator}</dd></>}
          <dt>Pasos</dt><dd>{d.steps.toLocaleString("es-AR")}{d.rejectedSteps ? ` (${d.rejectedSteps.toLocaleString("es-AR")} rechazados)` : ""}</dd>
          <dt>Tiempo de cálculo</dt><dd>{fmtNum(d.wallTimeMs / 1000, 3)} s</dd>
          <dt>Fotogramas</dt><dd>{out.frameTimes.length}</dd>
          {d.energyDriftRel !== undefined && <><dt>Deriva de energía</dt><dd>{d.energyDriftRel.toExponential(2)}</dd></>}
          {d.momentumDriftRel !== undefined && <><dt>Deriva de momento</dt><dd>{d.momentumDriftRel.toExponential(2)}</dd></>}
          {d.angularMomentumDriftRel !== undefined && <><dt>Deriva de mom. angular</dt><dd>{d.angularMomentumDriftRel.toExponential(2)}</dd></>}
          <dt>Conservación</dt><dd>{d.conservationChecked ? "verificada" : "no aplica"}</dd>
        </dl>
        {d.warnings.map((w) => <div style="margin-top:8px" key={w}><Notice kind="warn">{w}</Notice></div>)}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ explanation
export function ExplainPanel({ exp, handle, narrationOn }: { exp: Experiment; handle: LabHandle; narrationOn: boolean }) {
  const local = useMemo(() => explain(exp.out, exp.spec), [exp]);
  const [ai, setAi] = useState<{ status: "idle" | "loading" | "done" | "rejected" | "error"; paragraphs?: string[]; msg?: string }>({ status: "idle" });
  const [reading, setReading] = useState<{ s: Speaker; stopped: boolean } | null>(null);
  const paragraphs = ai.status === "done" && ai.paragraphs ? ai.paragraphs : local.paragraphs;
  const askAI = async () => {
    const cfg = aiConfig();
    if (!cfg) return;
    setAi({ status: "loading" });
    try {
      const { explainWithClaude } = await import("../../interpreter/claude");
      const r = await explainWithClaude(exp.out, exp.spec, cfg);
      if (r.rejected.length) setAi({ status: "rejected", msg: `La IA usó cifras que no salen de los datos calculados (${r.rejected.slice(0, 4).map((x) => fmtNum(x)).join(", ")}). Se descartó su texto y se mantiene la explicación generada a partir de los resultados.` });
      else setAi({ status: "done", paragraphs: r.paragraphs });
    } catch (e) {
      const { describeAIError } = await import("../../interpreter/claude");
      setAi({ status: "error", msg: (await describeAIError(e)).message });
    }
  };
  const read = async () => {
    if (reading) { reading.stopped = true; reading.s.dispose(); setReading(null); return; }
    if (!Speaker.available()) { toast("La lectura en voz alta no está disponible en este dispositivo.", "warn"); return; }
    const token = { s: new Speaker(), stopped: false };
    setReading(token);
    for (const p of paragraphs) {
      if (token.stopped) break;
      await token.s.speak(p);
    }
    token.s.dispose();
    setReading((cur) => (cur === token ? null : cur));
  };
  return (
    <div class="explain">
      <div class="row wrap" style="margin-bottom:12px">
        <button class={`btn small ${reading ? "primary" : ""}`} onClick={read}><Icon name={reading ? "stop" : "volume"} />{reading ? "Detener lectura" : "Leer en voz alta"}</button>
        <div class="row small"><Switch on={narrationOn} onChange={handle.narration} label="Narración sincronizada" /> Narración durante la reproducción</div>
      </div>
      {ai.status === "done" && <div style="margin-bottom:10px"><Notice>Texto redactado por Claude a partir de los resultados; se verificó que cada cifra provenga de los datos calculados.</Notice></div>}
      {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      <div class="card" style="margin-top:6px">
        <h3>Sobre el modelo</h3>
        <p class="small" style="margin:0 0 6px">{local.modelNote}</p>
        <p class="small muted" style="margin:0">{local.numerics}</p>
        {local.caveats.length > 0 && <><h3 style="margin-top:10px">Límites e incertidumbres</h3><ul class="clean">{local.caveats.map((c) => <li key={c}>{c}</li>)}</ul></>}
      </div>
      <div style="margin-top:12px">
        {aiReady() ? (
          ai.status !== "done" && <button class="btn small" disabled={ai.status === "loading"} onClick={askAI}><Icon name="sparkles" />{ai.status === "loading" ? "Redactando…" : "Redactar con IA (opcional)"}</button>
        ) : (
          <p class="tiny dim">La explicación se genera localmente con los resultados calculados. Con una clave de Claude en Ajustes podés pedir una redacción más divulgativa (las cifras se verifican).</p>
        )}
        {(ai.status === "rejected" || ai.status === "error") && <div style="margin-top:8px"><Notice kind="warn">{ai.msg}</Notice></div>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ charts
export function ChartsPanel({ exp, handle, simTime }: { exp: Experiment; handle: LabHandle; simTime: number }) {
  const series = exp.out.series.filter((s) => s.values.length === exp.out.frameTimes.length).slice(0, 10);
  if (!series.length) return <div class="empty small">Este experimento no tiene series temporales.</div>;
  return (
    <div>
      <p class="tiny dim" style="margin-top:0">Línea celeste: este escenario. Línea naranja punteada: el sistema real (simulación de control). Tocá un gráfico para ir a ese instante.</p>
      {series.map((s) => (
        <div class="chart-box" key={s.key}>
          <div class="chart-title"><span>{s.label}</span></div>
          <Chart series={s} times={exp.out.frameTimes} now={simTime} onSeek={handle.seekSimTime} />
        </div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ parameters + natural-language edits
export function ParamsPanel({ exp }: { exp: Experiment }) {
  const fields = useMemo(() => editableFields(exp.spec), [exp]);
  const groups = useMemo(() => {
    const m = new Map<string, FieldDef[]>();
    for (const f of fields) m.set(f.group, [...(m.get(f.group) ?? []), f]);
    return [...m.entries()];
  }, [fields]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [nl, setNl] = useState("");
  const [nlPartial, setNlPartial] = useState("");
  const [preview, setPreview] = useState<EditInterpretation | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const running = useStore((s) => !!s.run);

  const changed = fields.filter((f) => edits[f.key] !== undefined && edits[f.key] !== String(displayValue(f, exp.spec)));
  const invalid = changed.filter((f) => {
    if (f.options) return false;
    const v = Number(edits[f.key].replace(",", "."));
    return !Number.isFinite(v) || v < f.min || v > f.max;
  });

  const applyFields = () => {
    const ops: PatchOp[] = changed.map((f) => f.op(f.options ? (typeof f.get(exp.spec) === "number" ? Number(edits[f.key]) : edits[f.key]) : Number(edits[f.key].replace(",", "."))));
    const label = changed.map((f) => `${f.label}: ${edits[f.key]}${f.unit ? " " + f.unit : ""}`).join(", ");
    runVariant(ops, label.slice(0, 60)).then((e) => { if (e) setEdits({}); });
  };
  const interpretNl = async () => {
    const t = nl.trim();
    if (!t) return;
    setBusy(true);
    setPreview(null);
    try {
      const r = await previewEdit(t);
      if (r) { setPreview(r.edit); setNotices(r.notices); }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div class="card" style="margin-bottom:16px">
        <h3>Cambiar el experimento con palabras</h3>
        <p class="tiny dim" style="margin:0 0 8px">Ej.: «Duplicá la masa de la Luna», «Hacé que empiece más cerca», «Agregá otro satélite», «¿Y si el impacto fuera a 20 km/s?»</p>
        <div class="row">
          <input class="input grow" type="text" value={nlPartial || nl} placeholder="Describí el cambio…" aria-label="Cambio en lenguaje natural" maxLength={400}
            onInput={(e) => { setNl((e.target as HTMLInputElement).value); setNlPartial(""); }} onKeyDown={(e) => { if (e.key === "Enter") interpretNl(); }} />
          <Mic small onPartial={setNlPartial} onFinal={(t) => { setNl(t); setNlPartial(""); }} onStatus={(t, err) => { if (err) toast(t, "warn"); }} />
          <button class="btn small primary" disabled={busy || !nl.trim()} onClick={interpretNl}>{busy ? "…" : "Interpretar"}</button>
        </div>
        {notices.map((n) => <div style="margin-top:8px" key={n}><Notice kind="warn">{n}</Notice></div>)}
        {preview && (preview.ok ? (
          <div class="preview-ops">
            <div class="small"><b>{preview.summary}</b> <span class="tag">{preview.source === "claude" ? "IA" : "local"}</span></div>
            <ul class="clean small">{preview.ops.map((o, i) => <li key={i}>{describeOp(o, exp.spec)}</li>)}</ul>
            <div class="row" style="margin-top:8px">
              <button class="btn small" onClick={() => setPreview(null)}>Descartar</button>
              <button class="btn small primary" disabled={running} onClick={() => runVariant(preview.ops, preview.summary.slice(0, 60)).then((e) => { if (e) { setPreview(null); setNl(""); } })}><Icon name="play" />Simular variante</button>
            </div>
          </div>
        ) : <div style="margin-top:8px"><Notice kind="warn">{preview.reason ?? "No se pudo interpretar el cambio."}</Notice></div>)}
      </div>

      {groups.map(([g, fs]) => (
        <div class="field-group" key={g}>
          <h4>{g}</h4>
          {fs.map((f) => {
            const cur = displayValue(f, exp.spec);
            const val = edits[f.key] ?? String(cur);
            const isChanged = edits[f.key] !== undefined && edits[f.key] !== String(cur);
            const bad = invalid.includes(f);
            return (
              <div class={`field-line ${isChanged ? "changed" : ""}`} key={f.key}>
                <label for={f.key} class="small">{f.label}{f.unit && <span class="unit"> ({f.unit})</span>}</label>
                {f.options ? (
                  <select id={f.key} class="input" value={val} onChange={(e) => setEdits({ ...edits, [f.key]: (e.target as HTMLSelectElement).value })}>
                    {f.options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
                  </select>
                ) : (
                  <input id={f.key} class={`input ${bad ? "invalid" : ""}`} type="text" inputMode="decimal" value={val} title={`Entre ${fmtNum(f.min)} y ${fmtNum(f.max)}`}
                    onInput={(e) => setEdits({ ...edits, [f.key]: (e.target as HTMLInputElement).value })} />
                )}
              </div>
            );
          })}
        </div>
      ))}
      {invalid.length > 0 && <Notice kind="error">Valores fuera de rango: {invalid.map((f) => `${f.label} (${fmtNum(f.min)}–${fmtNum(f.max)} ${f.unit})`).join("; ")}</Notice>}
      <div class="row" style="margin-top:10px">
        <button class="btn small" disabled={!changed.length} onClick={() => setEdits({})}>Restablecer</button>
        <button class="btn primary grow" disabled={!changed.length || invalid.length > 0 || running} onClick={applyFields}><Icon name="play" />Simular como variante {changed.length ? `(${changed.length})` : ""}</button>
      </div>
      <p class="tiny dim">Cada cambio crea una variante nueva (B, C…) y conserva la original para comparar. Los valores se validan contra el esquema antes de calcular.</p>
    </div>
  );
}

// ------------------------------------------------------------------ properties
export function PropsPanel({ exp, handle, selected, simTime }: { exp: Experiment; handle: LabHandle; selected: string | null; simTime: number }) {
  void simTime; // re-render with time so live values refresh
  void exp;
  const mod = handle.renderer?.scenesModule;
  const list = mod?.selectables() ?? [];
  const rows = selected && handle.renderer ? handle.renderer.describe(selected) : [];
  return (
    <div>
      <div class="chips wrap" style="margin-bottom:12px">
        {list.map((s) => <button key={s.id} class={`chip ${selected === s.id ? "active" : ""}`} onClick={() => handle.select(selected === s.id ? null : s.id)}>{s.name}</button>)}
      </div>
      {!selected && <p class="small muted">Tocá un objeto en la vista 3D o elegilo arriba para ver sus propiedades en este instante.</p>}
      {rows.map((r) => (
        <div class="prop-row" key={r.label}>
          <span>{r.label} {r.origin && <span class={`tag ${r.origin}`}>{ORIGIN_LABEL[r.origin]}</span>}</span>
          <span class="v">{r.value}</span>
        </div>
      ))}
      {selected && <button class="btn small" style="margin-top:10px" onClick={() => handle.renderer?.focus(selected)}><Icon name="target" />Seguir con la cámara</button>}
    </div>
  );
}

// ------------------------------------------------------------------ camera + view
export function CameraPanel({ exp, handle }: { exp: Experiment; handle: LabHandle }) {
  const quality = useStore((s) => s.settings.quality);
  const r = handle.renderer;
  const mod = r?.scenesModule;
  const [view, setView] = useState(() => ({ ...(r?.view ?? { trails: true, vectors: false, labels: true, radiusScale: 1, ghosts: true, frame: "ship" as const }) }));
  const set = (v: Partial<typeof view>) => { setView({ ...view, ...v }); handle.setView(v); };
  const presets = mod?.cameraPresets() ?? [];
  const targets = mod?.focusTargets() ?? [];
  const orbital = exp.out.engine === "orbital";
  return (
    <div>
      <div class="field"><span class="label">Encuadres</span><div class="chips wrap">{presets.map((p) => <button key={p.id} class="chip" onClick={() => r?.cameraPreset(p.id)}><Icon name="camera" />{p.label}</button>)}</div></div>
      {targets.length > 0 && <div class="field"><span class="label">Centrar en</span><div class="chips wrap">{targets.map((t) => <button key={t.id} class="chip" onClick={() => r?.focus(t.id)}><Icon name="target" />{t.name}</button>)}</div></div>}
      <div class="card">
        <div class="toggle-row"><div class="grow"><div>Trayectorias</div><div class="tiny dim">Recorrido de cada cuerpo</div></div><Switch on={view.trails} onChange={(v) => set({ trails: v })} label="Trayectorias" /></div>
        <div class="toggle-row"><div class="grow"><div>Vectores</div><div class="tiny dim">Velocidades, distancias, límite de Roche</div></div><Switch on={view.vectors} onChange={(v) => set({ vectors: v })} label="Vectores" /></div>
        <div class="toggle-row"><div class="grow"><div>Etiquetas</div></div><Switch on={view.labels} onChange={(v) => set({ labels: v })} label="Etiquetas" /></div>
        {exp.out.baselineBodies && <div class="toggle-row"><div class="grow"><div>Sistema real (fantasma)</div><div class="tiny dim">Trayectorias de la simulación de control, punteadas</div></div><Switch on={view.ghosts} onChange={(v) => set({ ghosts: v })} label="Sistema real" /></div>}
      </div>
      {orbital && (
        <div class="field" style="margin-top:12px">
          <span class="label">Escala visual de los radios (no afecta la física)</span>
          <Seg label="Escala de radios" block value={view.radiusScale} onChange={(v) => set({ radiusScale: v })} options={[1, 10, 100, 1000].map((x) => ({ value: x, label: x === 1 ? "Real" : `×${x}` }))} />
        </div>
      )}
      {exp.out.engine === "relativity" && (
        <div class="field" style="margin-top:12px">
          <span class="label">Marco de referencia</span>
          <Seg label="Marco" block value={view.frame} onChange={(v) => set({ frame: v })} options={[{ value: "ship", label: "Desde la nave" }, { value: "earth", label: "Desde la Tierra" }]} />
        </div>
      )}
      <div class="field" style="margin-top:12px">
        <span class="label">Calidad gráfica</span>
        <Seg label="Calidad gráfica" block value={quality} onChange={(v) => updateSettings({ quality: v })} options={[{ value: "basic", label: "Básica" }, { value: "intermediate", label: "Media" }, { value: "advanced", label: "Alta" }]} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ variants / comparison
export function VariantsPanel({ exp }: { exp: Experiment }) {
  const variants = useStore((s) => s.variants);
  const [pick, setPick] = useState<string[]>(() => variants.slice(-2).map((v) => v.key));
  const chosen = variants.filter((v) => pick.includes(v.key));
  const rows = useMemo(() => {
    if (chosen.length < 2) return [];
    const keys: string[] = [];
    for (const r of chosen[0].out.results) if (r.key !== "simTime" && chosen.every((c) => c.out.results.some((x) => x.key === r.key))) keys.push(r.key);
    return keys.map((k) => ({ label: chosen[0].out.results.find((x) => x.key === k)!.label, vals: chosen.map((c) => c.out.results.find((x) => x.key === k)!.display) }));
  }, [pick, variants]);
  if (variants.length < 2) {
    return (
      <div class="empty" style="padding:20px 8px">
        <Icon name="split" />
        <p class="small">Para comparar, creá una variante desde «Parámetros» (por ejemplo, cambiando la velocidad del impacto). Cada variante se calcula completa y queda lista para verla lado a lado.</p>
      </div>
    );
  }
  const toggle = (k: string) => setPick((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k].slice(-3)));
  return (
    <div>
      {variants.map((v) => (
        <div key={v.key} class={`variant-row ${pick.includes(v.key) ? "on" : ""}`}>
          <span class={`variant-dot v${v.letter}`}>{v.letter}</span>
          <div class="grow"><div class="small" style="font-weight:600">{v.label}</div><div class="tiny dim ellipsis">{v.spec.title}</div></div>
          {v.key !== exp.key ? <button class="btn small" onClick={() => showExperiment(v.key)}>Ver</button> : <span class="tag computed">en vista</span>}
          <Switch on={pick.includes(v.key)} onChange={() => toggle(v.key)} label={`Comparar ${v.letter}`} />
        </div>
      ))}
      {chosen.length >= 2 && (
        <>
          <button class="btn primary block" style="margin:6px 0 14px" onClick={() => { setState({ compare: [chosen[0].key, chosen[1].key] }); navigate("compare"); }}><Icon name="split" />Ver {chosen[0].letter} y {chosen[1].letter} lado a lado</button>
          <table class="results">
            <thead><tr><td class="small muted">Resultado</td>{chosen.map((c) => <td key={c.key} class="v"><span class={`variant-dot v${c.letter}`} style="display:inline-grid;width:22px;height:22px">{c.letter}</span></td>)}</tr></thead>
            <tbody>{rows.map((r) => <tr key={r.label}><td class="small">{r.label}</td>{r.vals.map((v, i) => <td key={i} class="v small">{v}</td>)}</tr>)}</tbody>
          </table>
          {rows.length === 0 && <p class="small muted">Las variantes elegidas no comparten resultados comparables.</p>}
        </>
      )}
    </div>
  );
}

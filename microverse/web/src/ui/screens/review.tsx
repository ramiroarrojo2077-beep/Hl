/**
 * Review: shows how the question was understood, what will be simulated, the validation level and
 * every assumption, BEFORE running. Ambiguous/unsupported questions get candidates or an honest reason.
 */
import { useStore, navigate } from "../store";
import { runScenario, chooseRequest } from "../actions";
import { estimateCost } from "../../engines/registry";
import { Icon, ENGINE_LABEL, ENGINE_ICON } from "../components/icons";
import { ValidationBadge, VALIDATION_HELP, Notice } from "../components/common";

export function Review() {
  const p = useStore((s) => s.pipeline);
  if (!p) {
    return (
      <div class="screen no-nav"><div class="empty"><Icon name="info" /><p>No hay ninguna pregunta para revisar.</p><button class="btn primary" onClick={() => navigate("home")}>Ir al inicio</button></div></div>
    );
  }
  const it = p.interpretation;
  const spec = p.spec;
  const cost = spec ? estimateCost(spec) : undefined;

  return (
    <div class="screen no-nav narrow">
      <div class="bg-sky" />
      <div class="topbar">
        <button class="icon-btn" aria-label="Volver" onClick={() => navigate("home")}><Icon name="back" /></button>
        <h1>Así lo entendí</h1>
        <span class="badge plain" title={it.source === "claude" ? "Interpretado por Claude y validado localmente" : "Interpretado por el analizador local (sin conexión a IA)"}>
          {it.source === "claude" ? "IA · Claude" : "Intérprete local"}
        </span>
      </div>

      <div class="card">
        <div class="small muted">Tu pregunta</div>
        <div class="selectable" style="margin-top:2px">{p.question}</div>
      </div>

      {p.notices.map((n) => <div style="margin-top:10px" key={n}><Notice kind="warn">{n}</Notice></div>)}

      {spec ? (
        <>
          <div class="card" style="margin-top:10px">
            <div class="row wrap" style="gap:6px">
              <ValidationBadge level={spec.validation} />
              <span class="badge plain"><Icon name={ENGINE_ICON[spec.model.engine]} /> {ENGINE_LABEL[spec.model.engine]}</span>
            </div>
            <div class="restatement">{it.restatement || spec.title}</div>
            <p class="muted small" style="margin:0 0 8px">{spec.summary}</p>
            <p class="dim tiny" style="margin:0">{VALIDATION_HELP[spec.validation]}</p>
          </div>

          <div class="card">
            <h3>Supuestos del experimento</h3>
            <ul class="clean">{spec.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
          </div>

          {(it.detected.entities.length > 0 || it.detected.quantities.length > 0) && (
            <div class="card">
              <h3>Lo que detecté</h3>
              <dl class="kv">
                {it.detected.intent && <><dt>Intención</dt><dd>{it.detected.intent}</dd></>}
                {it.detected.entities.length > 0 && <><dt>Objetos</dt><dd>{it.detected.entities.join(", ")}</dd></>}
                {it.detected.quantities.length > 0 && <><dt>Cantidades</dt><dd>{it.detected.quantities.join(", ")}</dd></>}
                <dt>Confianza</dt><dd>{Math.round(it.confidence * 100)} %</dd>
              </dl>
            </div>
          )}

          {cost?.heavy && <div style="margin-top:10px"><Notice kind="warn">{cost.note} Podés bajar el nivel a Básico en el inicio.</Notice></div>}

          <div class="sticky-actions">
            <button class="btn" onClick={() => navigate("home")}><Icon name="edit" />Editar</button>
            <button class="btn primary grow" onClick={() => runScenario(spec, { replaceLineage: true })}><Icon name="play" />Ejecutar simulación</button>
          </div>
        </>
      ) : (
        <>
          <div class="card" style="margin-top:10px">
            <h3>{it.status === "ambiguous" ? "La pregunta admite varias lecturas" : "No puedo simular esto tal cual"}</h3>
            {it.restatement && <p class="muted" style="margin:4px 0">{it.restatement}</p>}
            {it.reason && <p style="margin:6px 0 0">{it.reason}</p>}
            {p.buildErrors && <ul class="clean small muted">{p.buildErrors.map((e) => <li key={e}>{e}</li>)}</ul>}
          </div>
          {it.alternative && (
            <button class="list-item" style="margin-top:10px" onClick={() => chooseRequest(it.alternative!.request, it.alternative!.label)}>
              <Icon name="sparkles" /><span class="grow"><b>Alternativa calculable:</b> {it.alternative.label}</span><Icon name="arrow" />
            </button>
          )}
          {it.candidates && it.candidates.length > 0 && (
            <>
              <div class="section-title"><h2>¿Quisiste decir…?</h2></div>
              {it.candidates.map((c) => (
                <button key={c.label} class="list-item" onClick={() => chooseRequest(c.request, c.label)}>
                  <Icon name="flask" /><span class="grow">{c.label}</span><Icon name="arrow" />
                </button>
              ))}
            </>
          )}
          <div class="sticky-actions">
            <button class="btn grow" onClick={() => navigate("home")}><Icon name="edit" />Reformular la pregunta</button>
          </div>
        </>
      )}
    </div>
  );
}

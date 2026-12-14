import type { ComponentChildren } from "preact";
import { Component } from "preact";
import type { ValidationLevel } from "../../protocol/schema";
import { Icon } from "./icons";
import { useStore, dismissToast } from "../store";

export const VALIDATION_LABEL: Record<ValidationLevel, string> = {
  validated: "Modelo físico validado",
  approximate: "Simulación física aproximada",
  conceptual: "Visualización conceptual",
  speculative: "Escenario especulativo",
};
export const VALIDATION_HELP: Record<ValidationLevel, string> = {
  validated: "Ecuaciones exactas o integradores verificados con pruebas de conservación y valores de referencia.",
  approximate: "Física real con simplificaciones declaradas (leyes de escalado, promedios, cuerpos rígidos). Los órdenes de magnitud son confiables; los detalles no.",
  conceptual: "Representación visual de un fenómeno con cálculo parcial; no debe leerse como predicción.",
  speculative: "La premisa viola la física conocida o no tiene datos; se calcula una idealización para explorar consecuencias.",
};

export function ValidationBadge({ level, short }: { level: ValidationLevel; short?: boolean }) {
  const text = short ? { validated: "Validado", approximate: "Aproximado", conceptual: "Conceptual", speculative: "Especulativo" }[level] : VALIDATION_LABEL[level];
  return <span class={`badge ${level}`} title={VALIDATION_HELP[level]}>{text}</span>;
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button class={`switch ${on ? "on" : ""}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Seg<T extends string | number>({ value, options, onChange, block, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; block?: boolean; label: string }) {
  return (
    <div class={`seg ${block ? "block" : ""}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} role="radio" aria-checked={o.value === value} class={o.value === value ? "on" : ""} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "warn" | "error"; children: ComponentChildren }) {
  return <div class={`notice ${kind === "info" ? "" : kind}`}><Icon name={kind === "info" ? "info" : "alert"} /><div>{children}</div></div>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  return (
    <div class="modal-back" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="modal" role="dialog" aria-label={title}>
        <div class="row" style="margin-bottom:6px"><h2 class="grow">{title}</h2><button class="icon-btn ghost" aria-label="Cerrar" onClick={onClose}><Icon name="close" /></button></div>
        {children}
      </div>
    </div>
  );
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const screen = useStore((s) => s.screen);
  return (
    <div class="toasts" style={screen === "lab" || screen === "compare" ? "bottom: calc(var(--safe-bottom) + 180px)" : ""} aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} class={`toast ${t.kind}`} role={t.kind === "error" ? "alert" : "status"}>
          <Icon name={t.kind === "ok" ? "check" : t.kind === "info" ? "info" : "alert"} />
          <div class="grow">{t.text}</div>
          {t.action && <button class="btn link small" onClick={() => { t.action!.run(); dismissToast(t.id); }}>{t.action.label}</button>}
          <button class="icon-btn ghost" style="width:28px;height:28px" aria-label="Cerrar aviso" onClick={() => dismissToast(t.id)}><Icon name="close" /></button>
        </div>
      ))}
    </div>
  );
}

/** Catches render errors in a screen so one failure never blanks the whole app. */
export class ErrorBoundary extends Component<{ children: ComponentChildren; onReset: () => void }, { error?: Error }> {
  state: { error?: Error } = {};
  componentDidCatch(error: Error) {
    console.error(error);
    this.setState({ error });
  }
  render() {
    if (this.state.error) {
      return (
        <div class="screen no-nav">
          <div class="empty">
            <Icon name="alert" />
            <h2>Algo falló al mostrar esta pantalla</h2>
            <p class="muted small selectable">{this.state.error.message}</p>
            <button class="btn primary" onClick={() => { this.setState({ error: undefined }); this.props.onReset(); }}>Volver al inicio</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

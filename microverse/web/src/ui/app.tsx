import { useEffect } from "preact/hooks";
import { useStore, navigate, back, setState, type Screen } from "./store";
import { cancelRun } from "./actions";
import { Icon } from "./components/icons";
import { Toasts, ErrorBoundary } from "./components/common";
import { Home } from "./screens/home";
import { Review } from "./screens/review";
import { Lab } from "./screens/lab";
import { Compare } from "./screens/compare";
import { Explore } from "./screens/explore";
import { Saved } from "./screens/saved";
import { Settings } from "./screens/settings";

const NAV: { id: Screen; label: string; icon: string }[] = [
  { id: "home", label: "Inicio", icon: "home" },
  { id: "explore", label: "Explorar", icon: "explore" },
  { id: "lab", label: "Laboratorio", icon: "flask" },
  { id: "saved", label: "Guardados", icon: "bookmark" },
  { id: "settings", label: "Ajustes", icon: "settings" },
];

function RunningOverlay() {
  const run = useStore((s) => s.run);
  if (!run) return null;
  return (
    <div class="overlay" role="dialog" aria-label="Simulando">
      <div class="run-card">
        <div class="orbit-spinner"><div class="path" /><div class="core" /></div>
        <h2 style="font-size:18px">{run.title}</h2>
        <div class="progress" role="progressbar" aria-valuenow={Math.round(run.progress * 100)} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${Math.max(2, run.progress * 100)}%` }} /></div>
        <div class="small muted" style="min-height:20px">{run.message}</div>
        {run.heavy && <div class="tiny" style="color:var(--warn);margin-top:6px">{run.heavy}</div>}
        <button class="btn" style="margin-top:18px" onClick={cancelRun}><Icon name="close" />Cancelar</button>
      </div>
    </div>
  );
}

export function App() {
  const screen = useStore((s) => s.screen);
  const online = useStore((s) => s.online);
  const hasLab = useStore((s) => !!s.current);
  const interpreting = useStore((s) => s.interpreting);

  useEffect(() => {
    // Android back button (called by the native shell); returns false to let the app close
    window.__mvBack = () => back();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && document.activeElement?.tagName !== "INPUT") back(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const showNav = screen !== "lab" && screen !== "compare" && screen !== "review";
  const body = (() => {
    switch (screen) {
      case "home": return <Home />;
      case "review": return <Review />;
      case "lab": return <Lab />;
      case "compare": return <Compare />;
      case "explore": return <Explore />;
      case "saved": return <Saved />;
      case "settings": return <Settings />;
    }
  })();

  return (
    <div class="app">
      <ErrorBoundary onReset={() => setState({ screen: "home", history: [] })}>{body}</ErrorBoundary>
      {showNav && (
        <nav class="nav" aria-label="Navegación principal">
          {NAV.map((n) => (
            <button key={n.id} class={screen === n.id ? "on" : ""} aria-current={screen === n.id ? "page" : undefined}
              disabled={n.id === "lab" && !hasLab && false}
              onClick={() => (n.id === "lab" && !hasLab ? navigate("explore") : navigate(n.id))}>
              <Icon name={n.icon} />{n.label}
            </button>
          ))}
        </nav>
      )}
      {!online && <div class="offline-pill"><Icon name="wifiOff" /> Sin conexión · todo se calcula en el dispositivo</div>}
      {interpreting && !screen.startsWith("lab") && <div class="overlay" style="background:rgba(3,5,8,0.5)"><div class="run-card"><div class="orbit-spinner"><div class="path" /><div class="core" /></div><div class="small muted">Analizando la pregunta…</div></div></div>}
      <RunningOverlay />
      <Toasts />
    </div>
  );
}

declare global {
  interface Window { __mvBack?: () => boolean }
}

import { useState } from "preact/hooks";
import { storage } from "../../platform/storage";
import { secrets, appVersion, deviceMemoryMB, isAndroid, Speaker, SpeechInput } from "../../platform/bridge";
import { ENGINES } from "../../engines/registry";
import { useStore, updateSettings, toast, setState } from "../store";
import { Icon, Logo } from "../components/icons";
import { Switch, Seg, Notice, Modal } from "../components/common";

const MODELS = [
  { value: "claude-opus-5-5", label: "Claude Opus 5.5 (recomendado)" },
  { value: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (más rápido)" },
  { value: "claude-haiku-5-5", label: "Claude Haiku 5.5 (más económico)" },
];

export function Settings() {
  const s = useStore((x) => x.settings);
  const [key, setKey] = useState("");
  const [hasKey, setHasKey] = useState(() => !!storage.apiKey());
  const [testing, setTesting] = useState(false);
  const [remoteState, setRemoteState] = useState<string>("");
  const [about, setAbout] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const saveKey = () => {
    const k = key.trim();
    if (!k) return;
    if (!/^sk-ant-[\w-]{20,}$/.test(k)) toast("La clave no tiene el formato habitual (sk-ant-…). Se guarda igual; probá la conexión.", "warn");
    if (!storage.setApiKey(k)) { toast("No se pudo guardar la clave de forma segura en este dispositivo.", "error"); return; }
    setKey("");
    setHasKey(true);
    toast(secrets.secure() ? "Clave guardada cifrada en el dispositivo." : "Clave guardada en este navegador.", "ok");
  };
  const test = async () => {
    const k = storage.apiKey();
    if (!k) return;
    setTesting(true);
    try {
      const { testConnection } = await import("../../interpreter/claude");
      const r = await testConnection({ apiKey: k, model: s.model, effort: s.effort });
      if (r.ok) toast(`Conexión correcta con ${r.model}.`, "ok");
      else toast(r.message, "error");
    } finally {
      setTesting(false);
    }
  };
  const testRemote = async () => {
    const url = s.remoteUrl.trim().replace(/\/+$/, "");
    if (!url) return;
    setRemoteState("Probando…");
    try {
      const r = await fetch(`${url}/health`, { signal: AbortSignal.timeout(6000) });
      const j = (await r.json()) as { ok?: boolean; engines?: string[] };
      setRemoteState(r.ok && j.ok ? `Conectado · motores: ${(j.engines ?? []).join(", ")}` : `El servidor respondió ${r.status}.`);
    } catch (e) {
      setRemoteState(`Sin respuesta: ${e instanceof Error ? e.message : e}`);
    }
  };

  return (
    <div class="screen narrow">
      <div class="topbar"><h1>Ajustes</h1></div>

      <div class="section-title"><h2>Inteligencia artificial (opcional)</h2></div>
      <div class="card">
        <div class="toggle-row">
          <div class="grow"><div>Usar Claude para interpretar</div><div class="tiny dim">Sin clave o sin conexión, MICROVERSE usa su intérprete local. La IA nunca calcula la física: solo traduce la pregunta a una configuración que se valida antes de simular.</div></div>
          <Switch on={s.aiEnabled} onChange={(v) => updateSettings({ aiEnabled: v })} label="Usar Claude" />
        </div>
        <div class="field" style="margin-top:12px">
          <label for="apikey">Clave de API de Anthropic {hasKey && <span class="tag computed">configurada</span>}</label>
          <div class="row">
            <input id="apikey" class="input grow" type="password" autoComplete="off" placeholder={hasKey ? "•••••••• (escribí otra para reemplazarla)" : "sk-ant-…"} value={key} onInput={(e) => setKey((e.target as HTMLInputElement).value)} />
            <button class="btn small primary" disabled={!key.trim()} onClick={saveKey}>Guardar</button>
          </div>
          <div class="tiny dim">{secrets.secure() ? "En Android la clave se guarda cifrada con una llave del Android Keystore; nunca se guarda en texto plano." : "En la versión web la clave queda en el almacenamiento local de este navegador: usala solo en un dispositivo propio."} Las solicitudes van directo del dispositivo a la API de Claude.</div>
          {hasKey && (
            <div class="row" style="margin-top:6px">
              <button class="btn small" disabled={testing} onClick={test}>{testing ? "Probando…" : "Probar conexión"}</button>
              <button class="btn small danger" onClick={() => { storage.setApiKey(""); setHasKey(false); toast("Clave eliminada.", "ok"); }}>Eliminar clave</button>
            </div>
          )}
        </div>
        <div class="field">
          <label for="model">Modelo</label>
          <select id="model" class="input" value={s.model} onChange={(e) => updateSettings({ model: (e.target as HTMLSelectElement).value })}>
            {MODELS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
        <div class="field">
          <span class="label">Esfuerzo de razonamiento</span>
          <Seg label="Esfuerzo" block value={s.effort} onChange={(v) => updateSettings({ effort: v })} options={[{ value: "low", label: "Bajo (rápido)" }, { value: "medium", label: "Medio" }, { value: "high", label: "Alto" }]} />
        </div>
        <Notice>Las llamadas a Claude tienen activado el respaldo del lado del servidor: si el modelo elegido declina una solicitud, la API la reintenta automáticamente con un modelo alternativo.</Notice>
      </div>

      <div class="section-title"><h2>Simulación y gráficos</h2></div>
      <div class="card">
        <div class="field">
          <span class="label">Nivel de simulación (fragmentos, resolución, duración)</span>
          <Seg label="Nivel" block value={s.complexity} onChange={(v) => updateSettings({ complexity: v })} options={[{ value: "basic", label: "Básico" }, { value: "intermediate", label: "Intermedio" }, { value: "advanced", label: "Avanzado" }]} />
        </div>
        <div class="field">
          <span class="label">Calidad gráfica</span>
          <Seg label="Calidad gráfica" block value={s.quality} onChange={(v) => updateSettings({ quality: v })} options={[{ value: "basic", label: "Básica" }, { value: "intermediate", label: "Media" }, { value: "advanced", label: "Alta" }]} />
          <div class="tiny dim">Básica: sin resplandor ni antialiasing, ideal para equipos modestos. Alta: resolución completa y texturas filtradas.</div>
        </div>
        <div class="field">
          <span class="label">Reproducción del tiempo</span>
          <Seg label="Reproducción del tiempo" block value={s.timeMapping} onChange={(v) => updateSettings({ timeMapping: v })} options={[{ value: "adaptive", label: "Adaptativa" }, { value: "linear", label: "Lineal" }]} />
          <div class="tiny dim">Adaptativa: los momentos con cambios rápidos (como un impacto) se muestran más lento. Lineal: el tiempo simulado avanza uniforme. No cambia la física.</div>
        </div>
      </div>

      <div class="section-title"><h2>Voz</h2></div>
      <div class="card">
        <div class="toggle-row">
          <div class="grow"><div>Narración durante la simulación</div><div class="tiny dim">{Speaker.available() ? "Lee los eventos a medida que ocurren; se pausa con la reproducción." : "La síntesis de voz no está disponible en este dispositivo."}</div></div>
          <Switch on={s.narration} onChange={(v) => updateSettings({ narration: v })} label="Narración" />
        </div>
        <div class="field" style="margin-top:10px">
          <label for="rate">Velocidad de la voz: {s.narrationRate.toFixed(2)}×</label>
          <input id="rate" type="range" min="0.6" max="1.6" step="0.05" value={s.narrationRate} onInput={(e) => updateSettings({ narrationRate: Number((e.target as HTMLInputElement).value) })} />
        </div>
        <div class="tiny dim">Dictado: {SpeechInput.available() ? "disponible" : "no disponible en este dispositivo/navegador"}.</div>
      </div>

      <div class="section-title"><h2>Cálculo remoto (opcional)</h2></div>
      <div class="card">
        <div class="field">
          <label for="remote">URL del servidor de simulación MICROVERSE</label>
          <div class="row">
            <input id="remote" class="input grow" type="url" placeholder={isAndroid() ? "https://mi-servidor.example:8787" : "http://localhost:8787"} value={s.remoteUrl} onInput={(e) => updateSettings({ remoteUrl: (e.target as HTMLInputElement).value.trim() })} />
            <button class="btn small" disabled={!s.remoteUrl} onClick={testRemote}>Probar</button>
          </div>
          <div class="tiny dim">Ejecuta los mismos motores en una computadora (ver BUILD.md). Si no responde, se calcula en el dispositivo. {remoteState}</div>
          {isAndroid() && /^http:\/\//i.test(s.remoteUrl) && <Notice kind="warn">La app de Android solo se conecta por https (no envía datos sin cifrar). Iniciá el servidor con certificado (TLS_CERT y TLS_KEY) o detrás de un proxy https.</Notice>}
        </div>
      </div>

      <div class="section-title"><h2>Datos</h2></div>
      <div class="card">
        <button class="list-item" onClick={() => setConfirmClear(true)}><Icon name="trash" /><span class="grow">Borrar experimentos guardados, recientes y ajustes</span></button>
        <button class="list-item" onClick={() => setAbout(true)}><Icon name="info" /><span class="grow">Acerca de MICROVERSE y sus modelos</span></button>
      </div>
      <p class="tiny dim center" style="margin-top:16px">Versión {appVersion()} · memoria del dispositivo ≈ {deviceMemoryMB() || "?"} MB · {isAndroid() ? "app Android" : "web"}</p>

      {confirmClear && (
        <Modal title="¿Borrar todos los datos?" onClose={() => setConfirmClear(false)}>
          <p class="small">Se borran los experimentos guardados, las preguntas recientes, los ajustes y la clave de API. No se puede deshacer.</p>
          <div class="row"><button class="btn grow" onClick={() => setConfirmClear(false)}>Cancelar</button>
            <button class="btn danger grow" onClick={() => { storage.clearAll(); storage.setApiKey(""); setHasKey(false); setState({ settings: storage.settings(), variants: [], current: undefined }); setConfirmClear(false); toast("Datos borrados.", "ok"); }}>Borrar todo</button></div>
        </Modal>
      )}
      {about && (
        <Modal title="Acerca de MICROVERSE" onClose={() => setAbout(false)}>
          <div class="row" style="gap:10px;margin-bottom:8px"><div class="logo" style="font-size:12px"><Logo />MICROVERSE</div></div>
          <p class="small">Laboratorio de simulación «¿Qué pasaría si…?». Las respuestas salen de motores numéricos que corren en el dispositivo; la IA solo interpreta la pregunta y, si lo pedís, redacta la explicación con cifras verificadas.</p>
          {Object.values(ENGINES).map((e) => (
            <div class="card" key={e.id}>
              <h3>{e.name}</h3>
              <p class="small muted" style="margin:0 0 6px">{e.description}</p>
              <div class="cap-list small">
                <h4 class="c">Calcula</h4><ul class="clean">{e.capabilities.computes.map((x) => <li key={x}>{x}</li>)}</ul>
                <h4 class="a">Aproxima</h4><ul class="clean">{e.capabilities.approximates.map((x) => <li key={x}>{x}</li>)}</ul>
                <h4 class="n">No modela</h4><ul class="clean">{e.capabilities.notModeled.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            </div>
          ))}
          <h3 style="margin-top:12px">Niveles de validación</h3>
          <ul class="clean small">
            <li><b>Modelo físico validado</b>: ecuaciones exactas o integradores verificados con pruebas.</li>
            <li><b>Simulación física aproximada</b>: física real con simplificaciones declaradas.</li>
            <li><b>Visualización conceptual</b>: representación con cálculo parcial.</li>
            <li><b>Escenario especulativo</b>: premisa imposible o sin datos; se explora una idealización.</li>
          </ul>
          <h3 style="margin-top:12px">Créditos y licencias</h3>
          <p class="tiny muted">three.js (MIT), Preact (MIT), uPlot (MIT), Zod (MIT), Anthropic TypeScript SDK (MIT), Natural Earth vía world-atlas (dominio público) para el contorno de los continentes, fuentes Space Grotesk, Inter y JetBrains Mono (OFL). Texturas planetarias generadas proceduralmente por MICROVERSE.</p>
        </Modal>
      )}
    </div>
  );
}

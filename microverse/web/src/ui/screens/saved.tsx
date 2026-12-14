import { useState } from "preact/hooks";
import { storage, type SavedExperiment } from "../../platform/storage";
import { runScenario } from "../actions";
import { toast } from "../store";
import { Icon } from "../components/icons";
import { ValidationBadge, Modal } from "../components/common";

export function Saved() {
  const [items, setItems] = useState<SavedExperiment[]>(() => storage.saved());
  const [renaming, setRenaming] = useState<SavedExperiment | null>(null);
  const [name, setName] = useState("");
  const refresh = () => setItems(storage.saved());

  return (
    <div class="screen narrow">
      <div class="topbar"><h1>Guardados</h1></div>
      {items.length === 0 && (
        <div class="empty">
          <Icon name="bookmark" />
          <p>Todavía no guardaste experimentos.</p>
          <p class="small">En el laboratorio, tocá <Icon name="save" /> para guardar la configuración y volver a correrla cuando quieras.</p>
        </div>
      )}
      {items.map((s) => (
        <div class="card" key={s.id}>
          <div class="row" style="align-items:flex-start">
            <div class="grow">
              <h3>{s.title}</h3>
              <div class="row wrap" style="gap:6px;margin-bottom:6px">
                <ValidationBadge level={s.spec.validation} short />
                <span class="tiny dim">{new Date(s.savedAt).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })}</span>
              </div>
            </div>
          </div>
          {s.highlights.length > 0 && (
            <div class="result-grid" style="margin:6px 0 10px">
              {s.highlights.map((h) => <div class="stat" key={h.label}><div class="k">{h.label}</div><div class="v small">{h.display}</div></div>)}
            </div>
          )}
          <div class="row wrap">
            <button class="btn primary small" onClick={() => runScenario(s.spec, { replaceLineage: true })}><Icon name="play" />Volver a simular</button>
            <button class="btn small" onClick={() => { setRenaming(s); setName(s.title); }}><Icon name="edit" />Renombrar</button>
            <button class="btn small danger" onClick={() => { if (confirm(`¿Borrar «${s.title}»?`)) { storage.remove(s.id); refresh(); toast("Experimento borrado.", "ok"); } }}><Icon name="trash" />Borrar</button>
          </div>
        </div>
      ))}
      {renaming && (
        <Modal title="Renombrar" onClose={() => setRenaming(null)}>
          <div class="field"><label for="rn">Nombre</label><input id="rn" class="input" type="text" maxLength={120} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} /></div>
          <div class="row"><button class="btn grow" onClick={() => setRenaming(null)}>Cancelar</button><button class="btn primary grow" disabled={!name.trim()} onClick={() => { storage.rename(renaming.id, name.trim()); setRenaming(null); refresh(); }}>Guardar</button></div>
        </Modal>
      )}
    </div>
  );
}

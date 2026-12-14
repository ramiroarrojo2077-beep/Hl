import { useMemo, useState } from "preact/hooks";
import { LIBRARY, CATEGORY_LABELS } from "../../data/library";
import type { Category } from "../../protocol/schema";
import { interpretLocal } from "../../interpreter/local";
import { buildFromRequest } from "../../interpreter";
import { quickRun } from "../actions";
import { Icon, ENGINE_LABEL } from "../components/icons";
import { ExperimentCard } from "../components/expcard";
import { ValidationBadge } from "../components/common";
import { fmtDuration } from "../../core/format";
import type { ScenarioSpec } from "../../protocol/schema";

const YEAR = 365.25 * 86400;

/** Simulated span declared by the spec (what the engine will integrate), when the model has one. */
function simulatedSpan(spec: ScenarioSpec): string | null {
  const m = spec.model;
  if (m.engine === "orbital") return fmtDuration(m.duration);
  if (m.engine === "thermo") return fmtDuration(m.years * YEAR);
  if (m.engine === "rotation") return fmtDuration(m.duration);
  return null;
}

export function Explore() {
  const [cat, setCat] = useState<Category | "all">("all");
  const [q, setQ] = useState("");
  // build each entry's spec once (deterministic, local) to show its real model and validation level
  const specs = useMemo(() => {
    const m = new Map<string, ScenarioSpec>();
    for (const e of LIBRARY) {
      const it = interpretLocal(e.question);
      if (it.status === "ok" && it.request) {
        const r = buildFromRequest(it.request);
        if (r.spec) m.set(e.id, r.spec);
      }
    }
    return m;
  }, []);
  // accent-insensitive search over the text, the category and the physics engine that runs it
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const needle = fold(q.trim());
  const engineWords: Record<string, string> = { relativity: "relatividad einstein velocidad de la luz", orbital: "gravedad orbita impacto", rotation: "rotacion dia viento", thermo: "clima temperatura energia", colony: "colonia gravedad planeta" };
  const haystack = (e: (typeof LIBRARY)[number]) => {
    const eng = specs.get(e.id)?.model.engine ?? "";
    return fold(`${e.title} ${e.question} ${e.description} ${e.variables.join(" ")} ${CATEGORY_LABELS[e.category]} ${ENGINE_LABEL[eng] ?? ""} ${engineWords[eng] ?? ""}`);
  };
  const list = LIBRARY.filter((e) => (cat === "all" || e.category === cat) && (!needle || needle.split(/\s+/).every((w) => haystack(e).includes(w))));
  const cats = Object.keys(CATEGORY_LABELS) as Category[];

  return (
    <div class="screen narrow">
      <div class="topbar"><h1>Explorar experimentos</h1></div>
      <input class="input" type="text" placeholder="Buscar (Luna, impacto, clima…)" aria-label="Buscar experimentos" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
      <div class="chips" style="margin:12px 0 14px">
        <button class={`chip ${cat === "all" ? "active" : ""}`} onClick={() => setCat("all")}>Todos</button>
        {cats.map((c) => <button key={c} class={`chip ${cat === c ? "active" : ""}`} onClick={() => setCat(c)}>{CATEGORY_LABELS[c]}</button>)}
      </div>
      {list.length === 0 && <div class="empty"><Icon name="explore" /><p>No hay experimentos que coincidan.</p></div>}
      <div class="grid-cards">
        {list.map((e) => {
          const spec = specs.get(e.id);
          const span = spec && simulatedSpan(spec);
          return (
            <ExperimentCard key={e.id} e={e} onOpen={(x) => quickRun(x.question)} extra={
              <>
                {spec && <ValidationBadge level={spec.validation} short />}
                {spec && <span class="tag">{ENGINE_LABEL[spec.model.engine]}</span>}
                {span && <span class="tag">{span} simulados</span>}
                <span class="tag" title="Variables que podés modificar">{e.variables.join(" · ")}</span>
              </>
            } />
          );
        })}
      </div>
    </div>
  );
}

import { useState } from "preact/hooks";
import type { LibraryEntry } from "../../data/library";
import { CATEGORY_LABELS } from "../../data/library";
import { Icon } from "./icons";

const CAT_ICON: Record<string, string> = {
  universo: "atom", astronomia: "orbit", fisica: "rocket", geologia: "globe", naturaleza: "thermo", tecnologia: "cube", ingenieria: "building", hipotetico: "sparkles",
};

export function Thumb({ id, category }: { id: string; category: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div class="thumb">
      {!failed ? <img src={`./thumbs/${id}.jpg`} alt="" loading="lazy" onError={() => setFailed(true)} /> : <div class="glyph"><Icon name={CAT_ICON[category] ?? "orbit"} /></div>}
      <span class="cat badge plain">{CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] ?? category}</span>
    </div>
  );
}

export function ExperimentCard({ e, onOpen, extra }: { e: LibraryEntry; onOpen: (e: LibraryEntry) => void; extra?: preact.ComponentChildren }) {
  return (
    <button class="exp-card" onClick={() => onOpen(e)} aria-label={`Simular: ${e.title}`}>
      <Thumb id={e.id} category={e.category} />
      <div class="body">
        <h3>{e.title}</h3>
        <p>{e.description}</p>
        <div class="meta">
          <span class="tag">{e.difficulty}</span>
          {extra}
        </div>
      </div>
    </button>
  );
}

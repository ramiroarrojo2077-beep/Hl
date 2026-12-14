/** Text normalisation and quantity extraction (Spanish and English). */
import { CATALOG } from "../catalog/bodies";
import { AU, DAY, HOUR, LIGHT_YEAR, YEAR, C } from "../core/constants";

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¿?¡!"“”«»]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Parse "100.000", "1,5", "1.5", "2e6", "10 000" into a number. */
export function parseNumber(raw: string): number {
  let s = raw.trim().replace(/\s/g, "");
  if (/e/i.test(s)) return Number(s.replace(",", "."));
  const dots = (s.match(/\./g) || []).length;
  const commas = (s.match(/,/g) || []).length;
  if (dots && commas) {
    // the last separator is the decimal one
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (commas) {
    s = commas === 1 && !/^\d{1,3},\d{3}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  } else if (dots > 1 || /^\d{1,3}\.\d{3}$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  return Number(s);
}

const WORD_NUMBERS: Record<string, number> = {
  un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  cien: 100, mil: 1000, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, hundred: 100, thousand: 1000,
};

export type QuantityKind = "length" | "speed" | "time" | "fraction-c" | "factor" | "angle" | "mass" | "acceleration-g" | "percent" | "count";

export interface Quantity {
  kind: QuantityKind;
  value: number; // SI (or plain factor)
  raw: string;
  index: number;
}

const NUM = String.raw`(\d+(?:[.,\s]\d{3})*(?:[.,]\d+)?(?:e[+-]?\d+)?|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|cien|mil)`;
const toNum = (s: string) => WORD_NUMBERS[s] ?? parseNumber(s);

/** Extract quantities with units from normalised text. */
export function extractQuantities(t: string): Quantity[] {
  const out: Quantity[] = [];
  const add = (re: RegExp, kind: QuantityKind, conv: (n: number, m: RegExpExecArray) => number) => {
    let m: RegExpExecArray | null;
    const r = new RegExp(re.source, "g");
    while ((m = r.exec(t))) {
      const n = toNum(m[1]);
      if (Number.isFinite(n)) out.push({ kind, value: conv(n, m), raw: m[0], index: m.index });
    }
  };
  // speeds
  add(new RegExp(`${NUM}\\s*(km/s|kilometros por segundo|km por segundo)`), "speed", (n) => n * 1000);
  add(new RegExp(`${NUM}\\s*(km/h|kilometros por hora|kph)`), "speed", (n) => n / 3.6);
  add(new RegExp(`${NUM}\\s*(m/s|metros por segundo)`), "speed", (n) => n);
  // fraction of c
  add(new RegExp(`${NUM}\\s*(%|por ciento|porciento)\\s*(de la )?(velocidad de la luz|de c\\b|of the speed of light|of light speed)`), "fraction-c", (n) => n / 100);
  add(new RegExp(`${NUM}\\s*c\\b`), "fraction-c", (n) => (n <= 1 ? n : NaN));
  add(new RegExp(`${NUM}\\s*(veces|times)\\s*(la|the)?\\s*(velocidad de la luz|speed of light)`), "fraction-c", (n) => n);
  // lengths
  add(new RegExp(`${NUM}\\s*(anos luz|ano luz|light years?|ly)\\b`), "length", (n) => n * LIGHT_YEAR);
  add(new RegExp(`${NUM}\\s*(ua|unidades astronomicas|au)\\b`), "length", (n) => n * AU);
  add(new RegExp(`${NUM}\\s*(millones de km|millones de kilometros|million km)`), "length", (n) => n * 1e9);
  add(new RegExp(`${NUM}\\s*(km|kilometros|kilometers)\\b(?!\\s*(/|por))`), "length", (n) => n * 1000);
  add(new RegExp(`${NUM}\\s*(metros|meters|m)\\b(?!\\s*(/|por))`), "length", (n) => n);
  // times
  add(new RegExp(`${NUM}\\s*(anos|ano|years?)\\b(?!\\s*luz)`), "time", (n) => n * YEAR);
  add(new RegExp(`${NUM}\\s*(dias|dia|days?)\\b`), "time", (n) => n * DAY);
  add(new RegExp(`${NUM}\\s*(horas|hora|hours?|h)\\b`), "time", (n) => n * HOUR);
  // angles
  add(new RegExp(`${NUM}\\s*(grados|degrees|deg|°)`), "angle", (n) => n);
  // acceleration in g
  add(new RegExp(`${NUM}\\s*(g|ges)\\b(?:(?<=(acelera|acceler).*)|(?=.*(acelera|acceler|empuje|thrust)))`), "acceleration-g", (n) => n);
  // factors
  add(new RegExp(`${NUM}\\s*(veces|times)\\s*(mas|more)?`), "factor", (n) => n);
  add(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(%|por ciento)(?!\\s*(de la )?(velocidad de la luz|de c))`), "percent", (n) => n / 100);
  // dedupe by index (prefer the first matcher that matched at an index)
  const seen = new Set<number>();
  return out
    .filter((q) => Number.isFinite(q.value))
    .sort((a, b) => a.index - b.index)
    .filter((q) => (seen.has(q.index) ? false : (seen.add(q.index), true)));
}

const FACTOR_WORDS: [RegExp, number][] = [
  [/\b(el doble|doble|duplic\w*|dos veces|twice|double)\b/, 2],
  [/\b(el triple|triple|tripl\w*|tres veces|triple)\b/, 3],
  [/\b(la mitad|mitad|half|a la mitad)\b/, 0.5],
  [/\b(un tercio|a third)\b/, 1 / 3],
  [/\b(un cuarto|a quarter)\b/, 0.25],
  [/\b(diez veces|ten times)\b/, 10],
  [/\b(cien veces|hundred times)\b/, 100],
];

/** A multiplicative factor expressed in words ("el doble", "la mitad") or "N veces". */
export function extractFactor(t: string, quantities: Quantity[]): number | undefined {
  const q = quantities.find((x) => x.kind === "factor");
  if (q) return q.value;
  for (const [re, f] of FACTOR_WORDS) if (re.test(t)) return f;
  return undefined;
}

export interface EntityMatch {
  id: string;
  index: number;
  alias: string;
}

/** Catalog entities mentioned in the text, ordered by position. */
export function findEntities(t: string): EntityMatch[] {
  const found: EntityMatch[] = [];
  for (const b of CATALOG) {
    for (const alias of b.names) {
      const re = new RegExp(`(^|[^a-z])${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^a-z])`, "g");
      let m: RegExpExecArray | null;
      while ((m = re.exec(t))) {
        const idx = m.index + m[1].length;
        // "sol" inside "dos soles" is handled by the binary-star rule; "luna" in "lunas" is excluded by the boundary
        found.push({ id: b.id, index: idx, alias });
      }
    }
  }
  found.sort((a, b) => a.index - b.index || b.alias.length - a.alias.length);
  // remove overlapping and duplicate ids (keep first mention)
  const out: EntityMatch[] = [];
  const ids = new Set<string>();
  let lastEnd = -1;
  for (const f of found) {
    if (f.index < lastEnd) continue;
    lastEnd = f.index + f.alias.length;
    if (ids.has(f.id)) continue;
    ids.add(f.id);
    out.push(f);
  }
  // "mundo" alone is too vague unless nothing else matched
  return out.length > 1 ? out.filter((e) => e.alias !== "mundo") : out;
}

export const SPEED_OF_LIGHT = C;

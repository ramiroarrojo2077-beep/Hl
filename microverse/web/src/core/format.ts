import { AU, DAY, HOUR, LIGHT_YEAR, MEGATON, YEAR } from "./constants";

const nf = (digits: number) =>
  new Intl.NumberFormat("es-AR", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

/** Format a number with a sensible number of significant digits; scientific notation when huge/tiny. */
export function fmtNum(x: number, sig = 3): string {
  if (!Number.isFinite(x)) return "—";
  if (x === 0) return "0";
  const ax = Math.abs(x);
  if (ax >= 1e7 || ax < 1e-3) {
    const exp = Math.floor(Math.log10(ax));
    const mant = x / Math.pow(10, exp);
    return `${nf(sig - 1).format(mant)}×10${superscript(exp)}`;
  }
  const digits = Math.max(0, sig - 1 - Math.floor(Math.log10(ax)));
  return nf(Math.min(digits, 6)).format(x);
}

const SUP: Record<string, string> = {
  "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
};
export const superscript = (n: number) => String(n).split("").map((c) => SUP[c] ?? c).join("");

export function fmtDistance(m: number): string {
  const a = Math.abs(m);
  if (a >= 0.05 * LIGHT_YEAR) return `${fmtNum(m / LIGHT_YEAR)} años luz`;
  if (a >= 0.01 * AU) return `${fmtNum(m / AU)} UA`;
  if (a >= 1000) return `${fmtNum(m / 1000, 4)} km`;
  return `${fmtNum(m)} m`;
}

export function fmtSpeed(ms: number): string {
  const a = Math.abs(ms);
  if (a >= 1000) return `${fmtNum(ms / 1000, 4)} km/s`;
  return `${fmtNum(ms)} m/s`;
}

export function fmtMass(kg: number): string {
  return `${fmtNum(kg)} kg`;
}

export function fmtEnergy(j: number): string {
  const mt = j / MEGATON;
  if (mt >= 0.01) return `${fmtNum(j)} J (≈ ${fmtNum(mt)} Mt TNT)`;
  return `${fmtNum(j)} J`;
}

/** Duration in a human readable way: 4 d 19 h 12 min. */
export function fmtDuration(s: number): string {
  if (!Number.isFinite(s)) return "—";
  const sign = s < 0 ? "−" : "";
  let a = Math.abs(s);
  if (a >= 2 * YEAR) return `${sign}${fmtNum(a / YEAR, 4)} años`;
  if (a >= 2 * DAY) {
    const d = Math.floor(a / DAY);
    a -= d * DAY;
    const h = Math.floor(a / HOUR);
    return `${sign}${d} d ${h} h`;
  }
  if (a >= HOUR) {
    const h = Math.floor(a / HOUR);
    a -= h * HOUR;
    const m = Math.floor(a / 60);
    return `${sign}${h} h ${m} min`;
  }
  if (a >= 60) {
    const m = Math.floor(a / 60);
    const sec = Math.round(a - m * 60);
    return `${sign}${m} min ${sec} s`;
  }
  return `${sign}${fmtNum(a, 3)} s`;
}

export function fmtTemp(k: number): string {
  return `${fmtNum(k, 3)} K (${fmtNum(k - 273.15, 3)} °C)`;
}

/** Spanish article for a body name in running text: "la Luna", "el Sol", "un asteroide de 10 km", "Marte". */
export function art(name: string): string {
  if (name === "Tierra" || name === "Luna") return `la ${name}`;
  if (/^Sol( [AB])?$/.test(name)) return `el ${name}`;
  if (/^(Cometa|Impactor)\b/.test(name)) return `el ${name[0].toLowerCase()}${name.slice(1)}`;
  if (/^(Asteroide|Objeto|Planeta|Satélite|Cuerpo|Proyectil|Meteorito)\b/.test(name)) return `un ${name[0].toLowerCase()}${name.slice(1)}`;
  if (/^(Segunda|Estrella|Luna|Roca)\b/.test(name)) return `una ${name[0].toLowerCase()}${name.slice(1)}`;
  return name;
}
/** Same as art() at the start of a sentence. */
export const Art = (name: string) => {
  const s = art(name);
  return s[0].toUpperCase() + s.slice(1);
};

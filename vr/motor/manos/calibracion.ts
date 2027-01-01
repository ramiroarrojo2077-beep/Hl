import { Quaternion, Vector3 } from "three";
import { posicionOjos } from "../nucleo/cabeza.ts";
import { centroPalma, INDICE, medirPalma, ubicarMano, type Punto, type Rasgos } from "./geometria.ts";

// Lo que se aprende de cada persona en la calibración guiada. Son cuentas puras, para poder probarlas.

/** Un rasgo del pellizco: cuánto vale con los dedos separados y juntos, y cuánto confiar en él. */
export interface Escala {
  abierto: number;
  cerrado: number;
  peso: number;
}
export interface Calibracion {
  espacio: Escala; // separación de las yemas en 3D
  foto: Escala; // separación vista en la foto
  /** Por debajo de este estiramiento del índice es un puño, no un pellizco. */
  puno: number;
  /** Tamaño de la palma (m), izquierda y derecha. 0 = aprenderlo sobre la marcha. */
  palma: [number, number];
  /** Corrimiento de la cámara respecto de los ojos (m): derecha y arriba. */
  desfase: [number, number];
  /** Cuándo se hizo, en ms. 0 = de fábrica. */
  fecha: number;
}

export const DE_FABRICA: Calibracion = {
  espacio: { abierto: 0.95, cerrado: 0.22, peso: 0.6 },
  foto: { abierto: 0.8, cerrado: 0.14, peso: 0.4 },
  puno: 0.4,
  palma: [0, 0],
  desfase: [0, 0],
  fecha: 0,
};

/** Acepta una calibración guardada solo si todos sus valores tienen sentido. */
export function validarCalibracion(x: unknown): Calibracion {
  const c = x as Calibracion;
  const num = (v: unknown, min: number, max: number) => typeof v === "number" && v >= min && v <= max;
  const escala = (e: Escala) => !!e && num(e.abierto, 0.2, 3) && num(e.cerrado, 0, 1.5) && num(e.peso, 0, 1) && e.abierto - e.cerrado > 0.08;
  const par = (p: unknown, min: number, max: number) => Array.isArray(p) && p.length === 2 && p.every((v) => num(v, min, max));
  const bien = !!c && typeof c === "object" && escala(c.espacio) && escala(c.foto) && num(c.puno, 0, 1.2) && par(c.palma, 0, 0.2) && par(c.desfase, -0.1, 0.1) && num(c.fecha, 0, 1e14);
  return structuredClone(bien ? c : DE_FABRICA);
}

/** 0 = dedos separados, 1 = pellizco completo (según cómo pellizca esta persona). */
export function cierrePellizco(r: Rasgos, c: Calibracion): number {
  const de = (v: number, e: Escala) => Math.min(1.3, Math.max(-0.3, (e.abierto - v) / (e.abierto - e.cerrado)));
  return (de(r.espacio, c.espacio) * c.espacio.peso + de(r.foto, c.foto) * c.foto.peso) / (c.espacio.peso + c.foto.peso);
}

/**
 * Decide si está pellizcando. Un pellizco claro cuenta enseguida; uno dudoso tiene que repetirse en dos fotos
 * seguidas. Soltar cuesta más que empezar, así no se corta en el medio de un arrastre.
 */
export class Pellizco {
  apretando = false;
  private dudas = 0;

  actualizar(cierre: number, r: Rasgos, c: Calibracion, sensibilidad: number): boolean {
    const entra = 1 - 0.2 * sensibilidad;
    const sale = entra - 0.24;
    const puno = !this.apretando && r.indice < c.puno;
    const quiere = this.apretando ? cierre > sale : cierre > entra && !puno;
    if (quiere === this.apretando) this.dudas = 0;
    else {
      const claro = this.apretando ? cierre < sale - 0.16 : cierre > entra + 0.1;
      if (claro || ++this.dudas >= 2) {
        this.apretando = quiere;
        this.dudas = 0;
      }
    }
    return this.apretando;
  }

  soltar(): void {
    this.apretando = false;
    this.dudas = 0;
  }
}

export const percentil = (v: readonly number[], p: number): number => {
  const o = [...v].sort((a, b) => a - b);
  const i = (o.length - 1) * p;
  return o[Math.floor(i)] + (o[Math.ceil(i)] - o[Math.floor(i)]) * (i % 1);
};

/**
 * Aprende el pellizco a partir de muestras con los dedos separados, juntos y en puño. Devuelve también qué tan
 * bien se distinguen (más de 2 es bueno), o null si no alcanza para confiar.
 */
export function aprenderPellizco(abiertas: readonly Rasgos[], juntas: readonly Rasgos[], punos: readonly Rasgos[]): { espacio: Escala; foto: Escala; puno: number; claridad: number } | null {
  if (abiertas.length < 8 || juntas.length < 8) return null;
  const medir = (k: "espacio" | "foto") => {
    const a = abiertas.map((r) => r[k]);
    const j = juntas.map((r) => r[k]);
    const abierto = percentil(a, 0.3);
    const cerrado = percentil(j, 0.65);
    const ruido = (percentil(a, 0.8) - percentil(a, 0.2) + percentil(j, 0.8) - percentil(j, 0.2)) / 2 + 0.03;
    return { abierto, cerrado, claridad: Math.max(0, (abierto - cerrado) / ruido) };
  };
  const e = medir("espacio");
  const f = medir("foto");
  const sirve = (m: typeof e) => m.abierto - m.cerrado > 0.12;
  const pe = sirve(e) ? e.claridad ** 2 : 0;
  const pf = sirve(f) ? f.claridad ** 2 : 0;
  const claridad = Math.hypot(sirve(e) ? e.claridad : 0, sirve(f) ? f.claridad : 0);
  if (claridad < 1.2) return null;
  const armar = (m: typeof e, peso: number, fabrica: Escala): Escala => (peso > 0 ? { abierto: m.abierto, cerrado: m.cerrado, peso } : { ...fabrica, peso: 0 });
  let puno = DE_FABRICA.puno;
  if (punos.length >= 8) {
    const conPuno = percentil(punos.map((r) => r.indice), 0.75);
    const conPinza = percentil(juntas.map((r) => r.indice), 0.15);
    puno = conPinza - conPuno > 0.08 ? (conPuno + conPinza) / 2 : Math.min(puno, conPinza * 0.85); // si se parecen, que nunca trabe un pellizco real
  }
  return { espacio: armar(e, pe / (pe + pf), DE_FABRICA.espacio), foto: armar(f, pf / (pe + pf), DE_FABRICA.foto), puno, claridad };
}

/** Una foto tomada con la mano quieta mientras se gira la cabeza. */
export interface MuestraGiro {
  imagen: readonly Punto[];
  mundo: readonly Punto[];
  ancho: number;
  alto: number;
  /** Orientación de la cabeza para cada retraso posible: RETRASOS[i] ms antes de que llegara la foto. */
  giros: readonly Quaternion[];
}
export const RETRASOS = Array.from({ length: 23 }, (_, i) => i * 10);

/** Dónde queda la palma, en el espacio del jugador, si la cámara tuviera ese ángulo. */
function palmaEn(m: MuestraGiro, campo: number, retraso: number, desfase: Vector3, salida: Vector3): Vector3 | null {
  const lugar = ubicarMano(m.imagen, m.mundo, m.ancho, m.alto, (campo * Math.PI) / 180);
  if (!lugar) return null;
  const c = centroPalma(m.mundo);
  const q = m.giros[Math.round(retraso / 10)];
  return salida.set(c.x + lugar.x, -(c.y + lugar.y), -(c.z + lugar.z)).add(desfase).applyQuaternion(q).add(posicionOjos(q, aux));
}
const aux = new Vector3();

/**
 * Con la mano quieta, al girar la cabeza la mano calculada no se tiene que mover. Busca el ángulo de la cámara y
 * el retraso que mejor lo cumplen. Devuelve null si no se giró bastante o si el resultado no es claro.
 */
export function aprenderCamara(muestras: readonly MuestraGiro[], desfase: Vector3, campoActual: number, retrasoActual: number): { campo: number; retraso: number; error: number; antes: number } | null {
  if (muestras.length < 30) return null;
  const frente = muestras.map((m) => new Vector3(0, 0, -1).applyQuaternion(m.giros[0]));
  const rango = Math.max(...frente.map((f) => f.angleTo(frente[0])));
  if (rango < 0.2) return null;
  const costo = (campo: number, retraso: number): number => {
    const puntos: Vector3[] = [];
    for (const m of muestras) {
      const p = palmaEn(m, campo, retraso, desfase, new Vector3());
      if (p) puntos.push(p);
    }
    if (puntos.length < muestras.length * 0.8) return Infinity;
    const medio = new Vector3(percentil(puntos.map((p) => p.x), 0.5), percentil(puntos.map((p) => p.y), 0.5), percentil(puntos.map((p) => p.z), 0.5));
    // La profundidad es lo menos confiable: pesa poco. Y se descarta el 15 % peor.
    const d = puntos.map((p) => Math.hypot(p.x - medio.x, p.y - medio.y, (p.z - medio.z) * 0.3)).sort((a, b) => a - b);
    const sirven = d.slice(0, Math.ceil(d.length * 0.85));
    return Math.sqrt(sirven.reduce((s, v) => s + v * v, 0) / sirven.length);
  };
  let mejor = { campo: campoActual, retraso: Math.round(retrasoActual / 10) * 10, error: Infinity };
  const probar = (campo: number, retraso: number) => {
    const error = costo(campo, retraso);
    if (error < mejor.error) mejor = { campo, retraso, error };
  };
  const antes = costo(campoActual, mejor.retraso);
  for (let campo = 46; campo <= 118; campo += 6) for (const r of RETRASOS) if (r % 20 === 0) probar(campo, r);
  const centro = { ...mejor };
  for (let c = -5; c <= 5; c++) for (let r = -20; r <= 20; r += 10) if (RETRASOS.includes(centro.retraso + r)) probar(centro.campo + c, centro.retraso + r);
  // Si movió la mano, el "mejor" no significa nada.
  if (!(mejor.error < 0.03) || mejor.campo <= 42 || mejor.campo >= 122) return null;
  return { ...mejor, antes };
}

/** Yema del índice respecto de los ojos (m, a la derecha y arriba) mientras se tapa un punto que está justo al frente. */
export function yemaIndice(imagen: readonly Punto[], mundo: readonly Punto[], ancho: number, alto: number, campo: number): [number, number] | null {
  const lugar = ubicarMano(imagen, mundo, ancho, alto, (campo * Math.PI) / 180);
  return lugar && [mundo[INDICE].x + lugar.x, -(mundo[INDICE].y + lugar.y)];
}

/**
 * La cámara del teléfono no está entre los ojos. Como la yema debería estar justo al frente, lo que se aleje de ahí
 * es el corrimiento. Se promedian las dos manos: cada brazo tiende a desviarse para su lado.
 */
export function aprenderDesfase(porMano: readonly (readonly [number, number])[][]): [number, number] | null {
  const medias = porMano.filter((m) => m.length >= 8).map((m) => [percentil(m.map((p) => p[0]), 0.5), percentil(m.map((p) => p[1]), 0.5)]);
  if (!medias.length) return null;
  const r = [0, 1].map((k) => -medias.reduce((s, m) => s + m[k], 0) / medias.length) as [number, number];
  return Math.hypot(...r) > 0.16 ? null : (r.map((v) => Math.min(0.1, Math.max(-0.1, v))) as [number, number]);
}

export const aprenderPalma = (mundos: readonly (readonly Punto[])[]): number => (mundos.length < 8 ? 0 : percentil(mundos.map(medirPalma), 0.5));

import { encuadre, LADO, type Juicio } from "../juicio.ts";
import type { Punto } from "../geometria.ts";

// La red propia: mira un recorte de la mano y dice si se ve la palma, si es la derecha y si es una mano.
// Se entrenó aparte con fotos reales; acá solo se usa. Ver red/LEEME.md.

interface Exportado {
  memory: WebAssembly.Memory;
  reservar(bytes: number): number;
  red(plan: number, pesos: number, entrada: number, a: number, b: number, lado: number, salidas: number): number;
}

/** Cada recorte se lleva a la misma luz: promedio 0 y contraste 1. Recibe RGBA y deja RGB. */
export function emparejar(rgba: Uint8ClampedArray, salida: Float32Array): void {
  const n = rgba.length / 4;
  let s = 0, s2 = 0;
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 3; c++) {
      const v = rgba[i * 4 + c] / 255;
      salida[i * 3 + c] = v;
      s += v;
      s2 += v * v;
    }
  const media = s / (n * 3);
  const k = 1 / (Math.sqrt(Math.max(0, s2 / (n * 3) - media * media)) + 0.03);
  for (let i = 0; i < n * 3; i++) salida[i] = (salida[i] - media) * k;
}

export class RedPropia {
  private readonly x: Exportado;
  private readonly plan: number;
  private readonly pesos: number;
  private readonly entrada: number;
  private readonly a: number;
  private readonly b: number;

  /** @param datos [cantidad de capas, (entrada, salida, paso) por capa] en enteros de 32 bits y después los pesos */
  constructor(x: Exportado, datos: ArrayBuffer) {
    this.x = x;
    const capas = new Int32Array(datos, 0, 1)[0];
    const cabeza = 4 + capas * 12;
    const plan = new Int32Array(datos, 0, 1 + capas * 3);
    const ancho = Math.max(...plan.subarray(1));
    this.plan = x.reservar(cabeza);
    this.pesos = x.reservar(datos.byteLength - cabeza);
    this.entrada = x.reservar(LADO * LADO * 12);
    // Lo más grande que se guarda: los 27 vecinos de la primera capa, o dos capas intermedias juntas.
    const lugar = (LADO / 2) ** 2 * Math.max(27, ancho) * 2 * 4;
    this.a = x.reservar(lugar);
    this.b = x.reservar(lugar);
    new Uint8Array(x.memory.buffer, this.plan, cabeza).set(new Uint8Array(datos, 0, cabeza));
    new Uint8Array(x.memory.buffer, this.pesos, datos.byteLength - cabeza).set(new Uint8Array(datos, cabeza));
  }

  static async cargar(base: string): Promise<RedPropia> {
    const [w, d] = await Promise.all(["red.wasm", "red.bin"].map(async (n) => {
      const r = await fetch(base + n);
      if (!r.ok) throw new Error(`${n}: ${r.status}`);
      return r.arrayBuffer();
    }));
    const { instance } = await WebAssembly.instantiate(w, {});
    return new RedPropia(instance.exports as unknown as Exportado, d);
  }

  private pasar(): [number, number, number] {
    const p = this.x.red(this.plan, this.pesos, this.entrada, this.a, this.b, LADO, 3);
    const s = new Float32Array(this.x.memory.buffer, p, 3);
    return [s[0], s[1], s[2]];
  }

  /**
   * Mira el recorte y su espejo, y promedia: así un error tiene que repetirse dos veces para colarse.
   * En una mano que ya se venía siguiendo alcanza con una mirada por foto, alternando, que es la mitad de trabajo.
   */
  opinar(rgba: Uint8ClampedArray, mirada: "ambas" | "normal" | "espejo" = "ambas"): Juicio {
    const e = new Float32Array(this.x.memory.buffer, this.entrada, LADO * LADO * 3);
    emparejar(rgba, e);
    const u = mirada === "espejo" ? null : this.pasar();
    if (mirada === "normal") return { palma: u![0], derecha: u![1], mano: u![2] };
    espejar(e);
    const v = this.pasar();
    // En el espejo la derecha se ve como izquierda.
    return u ? { palma: (u[0] + v[0]) / 2, derecha: (u[1] - v[1]) / 2, mano: (u[2] + v[2]) / 2 } : { palma: v[0], derecha: -v[1], mano: v[2] };
  }
}

function espejar(e: Float32Array): void {
  for (let f = 0; f < LADO; f++)
    for (let i = f * LADO * 3, j = (f * LADO + LADO - 1) * 3; i < j; i += 3, j -= 3)
      for (let c = 0; c < 3; c++) {
        const t = e[i + c];
        e[i + c] = e[j + c];
        e[j + c] = t;
      }
}

/** Recorta la mano de la foto, derecha y siempre del mismo tamaño. */
export class Recortador {
  private readonly c = new OffscreenCanvas(LADO, LADO).getContext("2d", { willReadFrequently: true })!;

  recortar(foto: CanvasImageSource & { width: number; height: number }, imagen: readonly Punto[]): Uint8ClampedArray {
    const { c } = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#000";
    c.fillRect(0, 0, LADO, LADO);
    c.imageSmoothingQuality = "medium";
    c.setTransform(...encuadre(imagen, foto.width, foto.height));
    c.drawImage(foto, 0, 0);
    return c.getImageData(0, 0, LADO, LADO).data;
  }
}

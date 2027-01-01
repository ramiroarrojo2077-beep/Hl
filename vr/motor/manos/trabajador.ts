import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import type { Punto } from "./geometria.ts";
import { decidir, giroPalma, type Juicio } from "./juicio.ts";
import { Recortador, RedPropia } from "./red/red.ts";
import { desarmar, lienzo, VISTAS } from "./vistas.ts";

// Corre en un hilo aparte: detectar manos tarda 15-40 ms y trabaría la imagen del visor.

export interface ManoDetectada {
  derecha: boolean;
  /** Qué tan seguro está el detector, 0 a 1. */
  confianza: number;
  imagen: Punto[];
  mundo: Punto[];
  /** Lo que opina la red propia. null si no se pudo cargar. */
  juicio?: Juicio | null;
  /** Los dedos venían cambiados de lugar y se acomodaron por simetría: la forma es aproximada. */
  reparada?: boolean;
}
export type Aviso = { tipo: "listo"; gpu: boolean } | { tipo: "error"; mensaje: string } | { tipo: "manos"; manos: ManoDetectada[]; ms: number; brillo: number };

const responder = (a: Aviso) => (self as unknown as Worker).postMessage(a);
let detector: HandLandmarker | null = null;
let ultimo = 0;
let red: RedPropia | null = null;
let recortador: Recortador | null = null;
/** Cuántas manos había en la foto anterior, y cuál de las dos miradas de la red toca. */
let anteriores = 0;
let par = false;

async function preparar(base: string, forzarCpu: boolean): Promise<void> {
  const wasm = await FilesetResolver.forVisionTasks(`${base}wasm`);
  const crear = (delegate: "GPU" | "CPU") =>
    HandLandmarker.createFromOptions(wasm, {
      baseOptions: { modelAssetPath: `${base}hand_landmarker.task`, delegate },
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      // Un poco permisivo para no perder manos borrosas o de costado; lo que no parece una mano se descarta después.
      minHandPresenceConfidence: 0.4,
      minTrackingConfidence: 0.4,
    });
  let gpu = !forzarCpu;
  if (gpu) {
    try {
      detector = await crear("GPU");
    } catch (e) {
      console.warn("Manos: sin GPU, sigo por CPU", e);
      gpu = false;
    }
  }
  detector ??= await crear("CPU");
  try {
    red = await RedPropia.cargar(base);
    recortador = new Recortador();
  } catch (e) {
    console.warn("Manos: sin la red propia, sigo solo con el detector", e);
  }
  responder({ tipo: "listo", gpu });
}

// ---- Poca luz: se aclara la foto antes de buscar manos ----
// Se mide la parte más clara de la foto y no el promedio: con fondo negro y la mano
// iluminada el promedio es bajo, y aclarar quemaría justo la mano.
const OSCURO = 110;
const TAPADA = 12;
const chica = new OffscreenCanvas(32, 24).getContext("2d", { willReadFrequently: true });
let grande: OffscreenCanvasRenderingContext2D | null = null;
let brillo = 200;
let cuadros = 0;
let vacios = 0; // fotos seguidas sin manos

// ---- Con qué vista se le muestra la foto al detector ----
// Cuando pone los dedos al revés insiste con el mismo error foto tras foto, porque sigue a partir de la anterior.
// Mostrarle la misma foto espejada o girada lo obliga a empezar de nuevo, y dos de cada tres veces ahí acierta.
let vista = 0;
let errores = 0;
let desdeCambio = 0;
let espera = 12;

function revisarVista(manos: readonly ManoDetectada[], ancho: number, alto: number): void {
  desdeCambio++;
  const mal = manos.some((m) => {
    if (!m.juicio) return false;
    const v = decidir(m.derecha, giroPalma(m.imagen, ancho, alto), m.juicio, 0);
    return v.volteada && v.ventaja > 0.3;
  });
  errores = mal ? errores + 1 : Math.max(0, errores - 1);
  if (!errores && desdeCambio > 60) espera = 12;
  if (errores >= 3 && desdeCambio > espera) {
    vista = (vista + 1) % VISTAS.length;
    errores = desdeCambio = 0;
    // Si ya se probaron todas y ninguna sirvió, se insiste cada vez menos.
    if (!vista) espera = Math.min(120, espera * 2);
    // Una foto vacía hace que se olvide de la mano: si no, seguiría desde los mismos puntos equivocados.
    detector!.detectForVideo(new ImageData(32, 32), ++ultimo);
  }
}

function medirLuz(foto: ImageBitmap): void {
  if (!chica || cuadros++ % 5) return;
  chica.drawImage(foto, 0, 0, 32, 24);
  const { data } = chica.getImageData(0, 0, 32, 24);
  const luces = Array.from({ length: data.length / 4 }, (_, i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11).sort((x, y) => x - y);
  brillo = luces[Math.floor(luces.length * 0.93)];
}

/** La foto tal como la va a ver el detector: aclarada si hace falta y en la vista que toca. */
function preparada(foto: ImageBitmap): ImageBitmap | OffscreenCanvas {
  medirLuz(foto);
  // Si aclarada no aparece nada, también se prueba tal cual.
  const oscura = brillo < OSCURO && brillo >= TAPADA && vacios % 6 <= 2;
  if (!oscura && !vista) return foto;
  if (!grande || grande.canvas.width !== foto.width || grande.canvas.height !== foto.height) grande = new OffscreenCanvas(foto.width, foto.height).getContext("2d");
  if (!grande) return foto;
  // El suavizado importa más que el brillo: lo que confunde al detector es el grano de la foto oscura.
  grande.filter = oscura ? `blur(${((2 * foto.width) / 640).toFixed(1)}px) brightness(${Math.min(6, 170 / brillo).toFixed(2)})` : "none";
  grande.setTransform(1, 0, 0, 1, 0, 0);
  if (vista) grande.clearRect(0, 0, foto.width, foto.height);
  grande.setTransform(...lienzo(VISTAS[vista], foto.width, foto.height));
  grande.drawImage(foto, 0, 0);
  return grande.canvas;
}

self.onmessage = (e: MessageEvent<{ base: string; cpu: boolean } | { foto: ImageBitmap; t: number }>) => {
  if ("base" in e.data) {
    preparar(e.data.base, e.data.cpu).catch((err: unknown) => responder({ tipo: "error", mensaje: String((err as Error)?.message ?? err) }));
    return;
  }
  const { foto } = e.data;
  const inicio = performance.now();
  const manos: ManoDetectada[] = [];
  try {
    ultimo = Math.max(ultimo + 1, e.data.t); // MediaPipe exige que el tiempo siempre avance
    const r = detector!.detectForVideo(preparada(foto), ultimo);
    const mirada = r.landmarks.length > anteriores ? "ambas" : (par = !par) ? "normal" : "espejo";
    anteriores = r.landmarks.length;
    r.landmarks.forEach((imagen, i) => {
      const copiar = (p: Punto): Punto => ({ x: p.x, y: p.y, z: p.z });
      const lado = r.handedness[i]?.[0];
      const d = desarmar({ derecha: lado?.categoryName === "Right", confianza: lado?.score ?? 0, imagen: imagen.map(copiar), mundo: r.worldLandmarks[i].map(copiar) }, VISTAS[vista], foto.width, foto.height);
      manos.push({ ...d, juicio: red && recortador ? red.opinar(recortador.recortar(foto, d.imagen), mirada) : null });
    });
    revisarVista(manos, foto.width, foto.height);
  } catch (err) {
    console.warn("Manos: cuadro perdido", err);
  }
  vacios = manos.length ? 0 : vacios + 1;
  // La otra vista era para una mano puntual: sin manos se vuelve a la foto entera, que es la que más encuentra.
  if (vacios > 1) vista = 0;
  foto.close();
  responder({ tipo: "manos", manos, ms: performance.now() - inicio, brillo });
};

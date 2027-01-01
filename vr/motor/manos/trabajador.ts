import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import type { Punto } from "./geometria.ts";

// Corre en un hilo aparte: detectar manos tarda 15-40 ms y trabaría la imagen del visor.

export interface ManoDetectada {
  derecha: boolean;
  /** Qué tan seguro está el detector, 0 a 1. */
  confianza: number;
  imagen: Punto[];
  mundo: Punto[];
}
export type Aviso = { tipo: "listo"; gpu: boolean } | { tipo: "error"; mensaje: string } | { tipo: "manos"; manos: ManoDetectada[]; ms: number; brillo: number };

const responder = (a: Aviso) => (self as unknown as Worker).postMessage(a);
let detector: HandLandmarker | null = null;
let ultimo = 0;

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

function aclarar(foto: ImageBitmap): ImageBitmap | OffscreenCanvas {
  if (chica && cuadros++ % 5 === 0) {
    chica.drawImage(foto, 0, 0, 32, 24);
    const { data } = chica.getImageData(0, 0, 32, 24);
    const luces = Array.from({ length: data.length / 4 }, (_, i) => data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11).sort((x, y) => x - y);
    brillo = luces[Math.floor(luces.length * 0.93)];
  }
  if (brillo >= OSCURO || brillo < TAPADA) return foto;
  if (vacios % 6 > 2) return foto; // si aclarada no aparece nada, también se prueba tal cual
  if (!grande || grande.canvas.width !== foto.width || grande.canvas.height !== foto.height) grande = new OffscreenCanvas(foto.width, foto.height).getContext("2d");
  if (!grande) return foto;
  // El suavizado importa más que el brillo: lo que confunde al detector es el grano de la foto oscura.
  grande.filter = `blur(${((2 * foto.width) / 640).toFixed(1)}px) brightness(${Math.min(6, 170 / brillo).toFixed(2)})`;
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
    const r = detector!.detectForVideo(aclarar(foto), ultimo);
    r.landmarks.forEach((imagen, i) => {
      const copiar = (p: Punto): Punto => ({ x: p.x, y: p.y, z: p.z });
      const lado = r.handedness[i]?.[0];
      manos.push({ derecha: lado?.categoryName === "Right", confianza: lado?.score ?? 0, imagen: imagen.map(copiar), mundo: r.worldLandmarks[i].map(copiar) });
    });
  } catch (err) {
    console.warn("Manos: cuadro perdido", err);
  }
  vacios = manos.length ? 0 : vacios + 1;
  foto.close();
  responder({ tipo: "manos", manos, ms: performance.now() - inicio, brillo });
};

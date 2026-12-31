import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
import type { Punto } from "./geometria.ts";

// Corre en un hilo aparte: detectar manos tarda 15-40 ms y trabaría la imagen del visor.

export interface ManoDetectada {
  derecha: boolean;
  imagen: Punto[];
  mundo: Punto[];
}
export type Aviso = { tipo: "listo"; gpu: boolean } | { tipo: "error"; mensaje: string } | { tipo: "manos"; manos: ManoDetectada[]; ms: number };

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
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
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
    const r = detector!.detectForVideo(foto, ultimo);
    r.landmarks.forEach((imagen, i) => {
      const copiar = (p: Punto): Punto => ({ x: p.x, y: p.y, z: p.z });
      manos.push({ derecha: r.handedness[i]?.[0]?.categoryName === "Right", imagen: imagen.map(copiar), mundo: r.worldLandmarks[i].map(copiar) });
    });
  } catch (err) {
    console.warn("Manos: cuadro perdido", err);
  }
  foto.close();
  responder({ tipo: "manos", manos, ms: performance.now() - inicio });
};

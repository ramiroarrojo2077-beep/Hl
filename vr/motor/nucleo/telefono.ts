// Puente con la parte Android (ver MainActivity.java). Todo son pedidos al servidor interno de la app.

export interface Sistema {
  anchoMm: number;
  altoMm: number;
  camara: boolean;
  microfono: boolean;
  galeria: boolean;
  voz: boolean;
  bateria: number;
}
export interface EstadoWeb {
  url: string;
  titulo: string;
  progreso: number;
  atras: boolean;
  adelante: boolean;
  campo: boolean;
  error: string;
  planB: boolean;
}
export interface Medio {
  id: number;
  nombre: string;
  ancho: number;
  alto: number;
  segundos: number;
}

const direccion = (ruta: string, p: Record<string, string | number> = {}): string => {
  const q = new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)]));
  return `api/${ruta}${q.size ? `?${q}` : ""}`;
};

async function pedir<T>(ruta: string, p?: Record<string, string | number>): Promise<T> {
  const r = await fetch(direccion(ruta, p));
  if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
  return r.json() as Promise<T>;
}

// Las acciones salen de a una y en orden: un "levantar" nunca puede llegar antes que su "apoyar".
let cola: Promise<unknown> = Promise.resolve();
export function mandar(ruta: string, p?: Record<string, string | number>): Promise<void> {
  const envio = cola.then(async () => {
    await fetch(direccion(ruta, p), { method: "POST" });
  });
  cola = envio.catch((e: unknown) => console.warn("Teléfono:", ruta, e));
  return envio;
}

export const sistema = () => pedir<Sistema>("sistema");
export const estadoWeb = () => pedir<EstadoWeb>("nav/estado");
export const escuchar = () => pedir<{ texto?: string; error?: string }>("voz");
export const listarMedios = (tipo: "video" | "foto") => pedir<Medio[]>("medios/lista", { tipo });
export const urlMedio = (tipo: "video" | "foto", id: number) => direccion("medios/archivo", { tipo, id });
export const urlMiniatura = (tipo: "video" | "foto", id: number) => direccion("medios/mini", { tipo, id });
export const leerAjustes = () => pedir<unknown>("ajustes");
export const guardarAjustes = (datos: unknown) => fetch("api/ajustes", { method: "POST", body: JSON.stringify(datos) });

/** Espera el próximo cuadro del navegador; null si la página no cambió. */
export async function cuadroWeb(visto: number, corte: AbortSignal): Promise<{ foto: ImageBitmap; numero: number } | null> {
  const r = await fetch(direccion("nav/cuadro", { visto }), { signal: corte });
  if (r.status === 204) return null;
  if (!r.ok) throw new Error(`cuadro: ${r.status}`);
  const foto = await createImageBitmap(await r.blob(), { imageOrientation: "flipY" });
  return { foto, numero: Number(r.headers.get("X-Cuadro")) };
}

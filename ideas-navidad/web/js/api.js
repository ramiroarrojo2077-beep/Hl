import { API_URL } from "./config.js";

const TIEMPO_PEDIDO_MS = 25000;
const ESPERA_MAXIMA_MS = 100000;

export class ErrorApi extends Error {
  constructor(mensaje, estado, datos) {
    super(mensaje);
    this.estado = estado;
    this.datos = datos;
  }
}

async function pedir(ruta, init = {}) {
  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), TIEMPO_PEDIDO_MS);
  try {
    const r = await fetch(API_URL + ruta, { ...init, signal: control.signal });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) throw new ErrorApi(datos.error ?? `Error ${r.status}`, r.status, datos);
    return datos;
  } finally {
    clearTimeout(corte);
  }
}

/** Reintenta mientras el servidor gratis se despierta (errores de red o 5xx). */
async function conReintentos(hacer, alEsperar) {
  const inicio = Date.now();
  let intento = 0;
  for (;;) {
    try {
      return await hacer();
    } catch (err) {
      const reintentable = !(err instanceof ErrorApi) || err.estado >= 500;
      if (!reintentable || Date.now() - inicio > ESPERA_MAXIMA_MS) throw err;
      intento++;
      alEsperar?.(intento);
      await new Promise((r) => setTimeout(r, Math.min(1000 * 2 ** intento, 8000)));
    }
  }
}

export const estado = (alEsperar) => conReintentos(() => pedir("/api/estado"), alEsperar);

export const mandarIdea = (texto, nombre, alEsperar) =>
  conReintentos(
    () =>
      pedir("/api/ideas", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texto, nombre }),
      }),
    alEsperar,
  );

export const leerIdeas = (clave, alEsperar) =>
  conReintentos(() => pedir("/api/ideas", { headers: { "x-clave": clave } }), alEsperar);

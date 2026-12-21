import type http from "node:http";
import { timingSafeEqual, createHash } from "node:crypto";
import type { Almacen } from "./almacen.ts";

export const MAX_TEXTO = 500;
export const MAX_NOMBRE = 40;
const MAX_CUERPO_BYTES = 8 * 1024;
const LIMITE_ENVIOS = 10;
const VENTANA_MS = 10 * 60 * 1000;

export interface OpcionesManejador {
  almacen: Almacen;
  clave: string;
  abreEn: Date;
  origen: string;
  ahora?: () => Date;
}

class ErrorPedido extends Error {
  readonly estado: number;
  constructor(estado: number, mensaje: string) {
    super(mensaje);
    this.estado = estado;
  }
}

function claveValida(recibida: string | undefined, esperada: string): boolean {
  if (!recibida || !esperada) return false;
  // Se comparan hashes para que el largo no filtre información.
  const a = createHash("sha256").update(recibida).digest();
  const b = createHash("sha256").update(esperada).digest();
  return timingSafeEqual(a, b);
}

function ipDe(req: http.IncomingMessage): string {
  const reenviada = req.headers["x-forwarded-for"];
  const primera = (Array.isArray(reenviada) ? reenviada[0] : reenviada)?.split(",")[0]?.trim();
  return primera || req.socket.remoteAddress || "desconocida";
}

async function leerJson(req: http.IncomingMessage): Promise<unknown> {
  let total = 0;
  const partes: Buffer[] = [];
  for await (const parte of req) {
    total += parte.length;
    if (total > MAX_CUERPO_BYTES) throw new ErrorPedido(413, "La idea es demasiado larga.");
    partes.push(parte);
  }
  try {
    return JSON.parse(Buffer.concat(partes).toString("utf8"));
  } catch {
    throw new ErrorPedido(400, "Pedido inválido.");
  }
}

function validarIdea(cuerpo: unknown): { texto: string; nombre: string | null } {
  const { texto, nombre } = (cuerpo ?? {}) as Record<string, unknown>;
  if (typeof texto !== "string" || !texto.trim()) throw new ErrorPedido(400, "Escribí tu idea.");
  const limpio = texto.trim();
  if ([...limpio].length > MAX_TEXTO) throw new ErrorPedido(400, `La idea puede tener hasta ${MAX_TEXTO} caracteres.`);
  const nombreLimpio = typeof nombre === "string" ? [...nombre.trim()].slice(0, MAX_NOMBRE).join("") : "";
  return { texto: limpio, nombre: nombreLimpio || null };
}

export function crearManejador(opts: OpcionesManejador): http.RequestListener {
  const ahora = opts.ahora ?? (() => new Date());
  const envios = new Map<string, number[]>();

  function permitirEnvio(ip: string): boolean {
    const t = ahora().getTime();
    const recientes = (envios.get(ip) ?? []).filter((x) => t - x < VENTANA_MS);
    if (recientes.length >= LIMITE_ENVIOS) {
      envios.set(ip, recientes);
      return false;
    }
    recientes.push(t);
    envios.set(ip, recientes);
    return true;
  }

  return async (req, res) => {
    const responder = (estado: number, cuerpo?: unknown) => {
      res.writeHead(estado, {
        "Access-Control-Allow-Origin": opts.origen,
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "content-type, x-clave",
        "Access-Control-Max-Age": "86400",
        Vary: "Origin",
        "Cache-Control": "no-store",
        ...(cuerpo === undefined ? {} : { "Content-Type": "application/json; charset=utf-8" }),
      });
      res.end(cuerpo === undefined ? undefined : JSON.stringify(cuerpo));
    };

    try {
      const ruta = new URL(req.url ?? "/", "http://x").pathname;
      if (req.method === "OPTIONS") return responder(204);

      if (ruta === "/api/estado" && req.method === "GET") {
        return responder(200, {
          cantidad: await opts.almacen.contar(),
          abreEn: opts.abreEn.toISOString(),
          abierta: ahora() >= opts.abreEn,
          ultima: await opts.almacen.ultima(),
        });
      }

      if (ruta === "/api/ideas" && req.method === "POST") {
        const idea = validarIdea(await leerJson(req));
        if (!permitirEnvio(ipDe(req))) throw new ErrorPedido(429, "Mandaste muchas ideas seguidas. Probá en un rato.");
        await opts.almacen.agregar(idea);
        return responder(201, { cantidad: await opts.almacen.contar() });
      }

      if (ruta === "/api/ideas" && req.method === "GET") {
        const clave = req.headers["x-clave"];
        if (!claveValida(Array.isArray(clave) ? clave[0] : clave, opts.clave)) {
          throw new ErrorPedido(401, "Link inválido.");
        }
        if (ahora() < opts.abreEn) {
          return responder(423, { error: "Todavía no es Navidad.", abreEn: opts.abreEn.toISOString() });
        }
        return responder(200, { ideas: await opts.almacen.listar() });
      }

      throw new ErrorPedido(404, "No existe.");
    } catch (err) {
      if (err instanceof ErrorPedido) return responder(err.estado, { error: err.message });
      console.error(err);
      return responder(500, { error: "Error del servidor. Probá de nuevo." });
    }
  };
}

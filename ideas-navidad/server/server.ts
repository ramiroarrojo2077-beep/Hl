import http from "node:http";
import { crearManejador } from "./app.ts";
import { crearAlmacenMemoria, crearAlmacenPg } from "./almacen.ts";

const puerto = Number(process.env.PORT ?? 3001);
const clave = process.env.CLAVE ?? "";
const abreEn = new Date(process.env.ABRE_EN ?? "2026-12-25T00:00:00-03:00");
const origen = process.env.ORIGEN_PAGINA ?? "*";
const url = process.env.DATABASE_URL;

if (!clave) console.warn("Aviso: falta CLAVE; nadie va a poder leer las ideas.");
if (Number.isNaN(abreEn.getTime())) throw new Error("ABRE_EN no es una fecha válida.");

const almacen = url ? await crearAlmacenPg(url) : crearAlmacenMemoria();
if (!url) console.warn("Aviso: sin DATABASE_URL las ideas se guardan solo en memoria.");

http
  .createServer(crearManejador({ almacen, clave, abreEn, origen }))
  .listen(puerto, () => console.log(`API de ideas en el puerto ${puerto}, abre ${abreEn.toISOString()}`));

import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { crearManejador } from "./app.ts";
import { crearAlmacenMemoria } from "./almacen.ts";

const ABRE_EN = new Date("2026-12-25T00:00:00-03:00");
const ANTES = new Date("2026-12-24T23:59:00-03:00");
const DESPUES = new Date("2026-12-25T00:00:01-03:00");
const CLAVE = "clave-secreta-de-prueba";
const ORIGEN = "https://ideas.example";

async function levantar(ahora: Date) {
  const reloj = { ahora };
  const servidor = http.createServer(
    crearManejador({ almacen: crearAlmacenMemoria(), clave: CLAVE, abreEn: ABRE_EN, origen: ORIGEN, ahora: () => reloj.ahora }),
  );
  await new Promise<void>((r) => servidor.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  return {
    reloj,
    pedir: (ruta: string, init?: RequestInit) => fetch(base + ruta, init),
    mandar: (cuerpo: unknown, ip = "1.1.1.1") =>
      fetch(base + "/api/ideas", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify(cuerpo),
      }),
    cerrar: () => new Promise<void>((r) => servidor.close(() => r())),
  };
}

test("estado inicial", async () => {
  const s = await levantar(ANTES);
  const r = await s.pedir("/api/estado");
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { cantidad: 0, abreEn: ABRE_EN.toISOString(), abierta: false, ultima: null });
  assert.equal(r.headers.get("access-control-allow-origin"), ORIGEN);
  await s.cerrar();
});

test("estado abierta después de la hora", async () => {
  const s = await levantar(DESPUES);
  const r = await s.pedir("/api/estado");
  assert.equal((await r.json()).abierta, true);
  await s.cerrar();
});

test("mandar una idea válida suma una", async () => {
  const s = await levantar(ANTES);
  const r = await s.mandar({ texto: "  Un juego de naves  ", nombre: "Juli" });
  assert.equal(r.status, 201);
  assert.deepEqual(await r.json(), { cantidad: 1 });
  assert.equal((await (await s.pedir("/api/estado")).json()).cantidad, 1);
  await s.cerrar();
});

test("texto vacío o solo espacios: 400", async () => {
  const s = await levantar(ANTES);
  assert.equal((await s.mandar({ texto: "" })).status, 400);
  assert.equal((await s.mandar({ texto: "   \n " })).status, 400);
  assert.equal((await s.mandar({})).status, 400);
  assert.equal((await s.mandar({ texto: 42 })).status, 400);
  await s.cerrar();
});

test("JSON inválido: 400", async () => {
  const s = await levantar(ANTES);
  const r = await s.pedir("/api/ideas", { method: "POST", headers: { "content-type": "application/json" }, body: "{nope" });
  assert.equal(r.status, 400);
  await s.cerrar();
});

test("texto de 501 caracteres: 400; de 500: 201", async () => {
  const s = await levantar(ANTES);
  assert.equal((await s.mandar({ texto: "a".repeat(501) })).status, 400);
  assert.equal((await s.mandar({ texto: "a".repeat(500) })).status, 201);
  await s.cerrar();
});

test("nombre largo se recorta a 40 y vacío queda null", async () => {
  const s = await levantar(DESPUES);
  await s.mandar({ texto: "uno", nombre: "n".repeat(41) });
  await s.mandar({ texto: "dos", nombre: "   " });
  const { ideas } = await (await s.pedir("/api/ideas", { headers: { "x-clave": CLAVE } })).json();
  assert.equal(ideas[0].nombre, "n".repeat(40));
  assert.equal(ideas[1].nombre, null);
  await s.cerrar();
});

test("leer sin clave: 401 (antes y después)", async () => {
  const s = await levantar(ANTES);
  assert.equal((await s.pedir("/api/ideas")).status, 401);
  s.reloj.ahora = DESPUES;
  assert.equal((await s.pedir("/api/ideas")).status, 401);
  await s.cerrar();
});

test("clave incorrecta después de abrir: 401 y sin ideas", async () => {
  const s = await levantar(DESPUES);
  await s.mandar({ texto: "secreta" });
  const r = await s.pedir("/api/ideas", { headers: { "x-clave": "otra" } });
  assert.equal(r.status, 401);
  assert.ok(!JSON.stringify(await r.json()).includes("secreta"));
  await s.cerrar();
});

test("clave correcta un minuto antes: 423 con abreEn", async () => {
  const s = await levantar(ANTES);
  await s.mandar({ texto: "todavía no" });
  const r = await s.pedir("/api/ideas", { headers: { "x-clave": CLAVE } });
  assert.equal(r.status, 423);
  const cuerpo = await r.json();
  assert.equal(cuerpo.abreEn, ABRE_EN.toISOString());
  assert.equal(cuerpo.ideas, undefined);
  await s.cerrar();
});

test("clave correcta después: 200 con las ideas", async () => {
  const s = await levantar(ANTES);
  await s.mandar({ texto: "<b>hola</b>", nombre: "Juli" });
  s.reloj.ahora = DESPUES;
  const r = await s.pedir("/api/ideas", { headers: { "x-clave": CLAVE } });
  assert.equal(r.status, 200);
  const { ideas } = await r.json();
  assert.equal(ideas.length, 1);
  assert.equal(ideas[0].texto, "<b>hola</b>");
  assert.equal(ideas[0].nombre, "Juli");
  assert.equal(typeof ideas[0].id, "number");
  assert.ok(!Number.isNaN(Date.parse(ideas[0].creada)));
  await s.cerrar();
});

test("después del 25 se puede seguir mandando", async () => {
  const s = await levantar(DESPUES);
  assert.equal((await s.mandar({ texto: "tarde pero seguro" })).status, 201);
  await s.cerrar();
});

test("límite: el 11.º envío del mismo IP en 10 minutos da 429", async () => {
  const s = await levantar(ANTES);
  for (let i = 0; i < 10; i++) assert.equal((await s.mandar({ texto: `idea ${i}` }, "9.9.9.9")).status, 201);
  assert.equal((await s.mandar({ texto: "una más" }, "9.9.9.9")).status, 429);
  assert.equal((await s.mandar({ texto: "otro IP" }, "8.8.8.8")).status, 201);
  s.reloj.ahora = new Date(ANTES.getTime() + 10 * 60 * 1000 + 1);
  assert.equal((await s.mandar({ texto: "ya pasó" }, "9.9.9.9")).status, 201);
  await s.cerrar();
});

test("preflight OPTIONS: 204 con CORS", async () => {
  const s = await levantar(ANTES);
  const r = await s.pedir("/api/ideas", { method: "OPTIONS" });
  assert.equal(r.status, 204);
  assert.equal(r.headers.get("access-control-allow-origin"), ORIGEN);
  assert.match(r.headers.get("access-control-allow-headers") ?? "", /x-clave/);
  assert.match(r.headers.get("access-control-allow-headers") ?? "", /content-type/);
  await s.cerrar();
});

test("ruta desconocida: 404", async () => {
  const s = await levantar(ANTES);
  assert.equal((await s.pedir("/nada")).status, 404);
  await s.cerrar();
});

test("estado informa cuándo llegó la última idea, sin su contenido", async () => {
  const s = await levantar(ANTES);
  await s.mandar({ texto: "secreto" });
  const e = await (await s.pedir("/api/estado")).json();
  assert.ok(!Number.isNaN(Date.parse(e.ultima)));
  assert.ok(!JSON.stringify(e).includes("secreto"));
  await s.cerrar();
});

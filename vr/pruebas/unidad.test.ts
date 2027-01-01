import test from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { campoVisual, distorsionar, medidasPantalla } from "../motor/nucleo/optica.ts";
import { FiltroEuro } from "../motor/nucleo/filtro.ts";
import { Cabeza, inclinacion, orientacion, rumbo } from "../motor/nucleo/cabeza.ts";
import { apertura, asignarManos, pellizca, ubicarMano, type Punto } from "../motor/manos/geometria.ts";
import { acotar, combinar, POR_DEFECTO } from "../motor/nucleo/ajustes.ts";
import { componer } from "../motor/apps/partitura.ts";
import { avanzar, lanzamiento } from "../motor/apps/tiro.ts";
import { acelerar, LARGO, VIAS } from "../motor/apps/recorrido.ts";
import { destino, mostrarUrl } from "../motor/ui/direccion.ts";
import { adivinarFormato, reloj } from "../motor/apps/formatos.ts";

const cerca = (a: number, b: number, tol: number, que = "") => assert.ok(Math.abs(a - b) <= tol, `${que} ${a} vs ${b}`);

test("óptica: la corrección crece hacia los bordes y se puede apagar", () => {
  assert.equal(distorsionar(0.5, 0), 0.5);
  assert.ok(distorsionar(0.9, 1) / 0.9 > distorsionar(0.3, 1) / 0.3);
  const visor = { anchoMm: 150, altoMm: 68, separacionMm: 62, distanciaMm: 42, curvatura: 1 };
  const { tanX, tanY } = campoVisual(visor);
  assert.ok(tanX > tanY && tanX <= 1.25 && tanY > 0.8);
  assert.ok(campoVisual({ ...visor, distanciaMm: 55 }).tanY < tanY, "pantalla más lejos, menos campo");
});

test("medidas de pantalla: usa las reales si son creíbles", () => {
  assert.deepEqual(medidasPantalla({ anchoMm: 151, altoMm: 68 }, 915, 412), { anchoMm: 151, altoMm: 68 });
  cerca(medidasPantalla({ anchoMm: 40, altoMm: 20 }, 915, 412).anchoMm, 145, 1);
  cerca(medidasPantalla({}, 412, 915).anchoMm, 145, 1);
});

// Mano sintética de forma irregular, en metros.
const forma: Punto[] = Array.from({ length: 21 }, (_, i) => ({ x: Math.sin(i * 1.7) * 0.05, y: Math.cos(i * 2.3) * 0.08, z: Math.sin(i * 0.9) * 0.03 }));
const proyectar = (t: Punto, ancho: number, alto: number, campo: number) => {
  const f = (0.5 * Math.max(ancho, alto)) / Math.tan(campo / 2);
  return forma.map((p) => ({ x: ((p.x + t.x) / (p.z + t.z)) * (f / ancho) + 0.5, y: ((p.y + t.y) / (p.z + t.z)) * (f / alto) + 0.5, z: 0 }));
};

test("ubicarMano recupera la posición exacta, apaisado y vertical", () => {
  const campo = (66 * Math.PI) / 180;
  for (const [w, h] of [[640, 480], [480, 640]])
    for (const t of [{ x: 0, y: 0, z: 0.4 }, { x: 0.2, y: -0.1, z: 0.6 }, { x: -0.15, y: 0.12, z: 0.3 }]) {
      const r = ubicarMano(proyectar(t, w, h, campo), forma, w, h, campo)!;
      cerca(r.x, t.x, 1e-6); cerca(r.y, t.y, 1e-6); cerca(r.z, t.z, 1e-6);
    }
});

test("ubicarMano tolera ruido y descarta lo imposible", () => {
  const campo = 1.15;
  const t = { x: 0.1, y: 0.05, z: 0.5 };
  const ruidosa = proyectar(t, 640, 480, campo).map((p, i) => ({ ...p, x: p.x + Math.sin(i * 7) * 0.004, y: p.y + Math.cos(i * 5) * 0.004 }));
  const r = ubicarMano(ruidosa, forma, 640, 480, campo)!;
  cerca(r.z, t.z, 0.03); cerca(r.x, t.x, 0.01);
  assert.equal(ubicarMano(forma.map(() => ({ x: 0.5, y: 0.5, z: 0 })), forma, 640, 480, campo), null);
});

test("pellizco con histéresis", () => {
  assert.equal(pellizca(0.4, false, 1), false);
  assert.equal(pellizca(0.3, false, 1), true);
  assert.equal(pellizca(0.4, true, 1), true);
  assert.equal(pellizca(0.6, true, 1), false);
  const mano = forma.map((p) => ({ ...p }));
  mano[4] = { ...mano[8] };
  assert.equal(apertura(mano), 0);
});

test("asignarManos no cruza las manos por una etiqueta equivocada", () => {
  const izq = { lado: "izquierda" as const, x: 0.3, y: 0.5 };
  const der = { lado: "derecha" as const, x: 0.7, y: 0.5 };
  assert.deepEqual(asignarManos([], [null, null]), [-1, -1]);
  assert.deepEqual(asignarManos([der, izq], [null, null]), [1, 0]);
  assert.deepEqual(asignarManos([der], [null, null]), [-1, 0]);
  assert.deepEqual(asignarManos([{ ...izq, lado: "derecha" }, der], [{ x: 0.31, y: 0.5 }, { x: 0.69, y: 0.5 }]), [0, 1]);
  assert.deepEqual(asignarManos([{ ...izq, lado: "derecha" }], [{ x: 0.31, y: 0.5 }, null]), [0, -1]);
});

test("filtro: quieto suaviza, en movimiento sigue de cerca", () => {
  const f = new FiltroEuro(1, 1.6, 9);
  let salida = 0;
  let maximo = 0;
  for (let i = 0; i < 90; i++) {
    salida = f.aplicar([0.5 + (i % 2 ? 0.003 : -0.003)], 1 / 30)[0];
    if (i > 10) maximo = Math.max(maximo, Math.abs(salida - 0.5));
  }
  assert.ok(maximo < 0.002, `temblor ${maximo}`);
  const g = new FiltroEuro(1, 1.6, 9);
  for (let i = 0; i <= 30; i++) salida = g.aplicar([i / 30], 1 / 30)[0]; // 1 m/s
  assert.ok(1 - salida < 0.05, `retraso ${1 - salida}`);
});

test("cabeza: teléfono apaisado en el visor mira al horizonte y gira para el lado correcto", () => {
  const q = new Quaternion();
  const mira = (a: number, b: number, g: number, p: number) => new Vector3(0, 0, -1).applyQuaternion(orientacion(a, b, g, p, q));
  // Apaisado y vertical: gamma ±90 según el lado.
  for (const [g, p] of [[-90, 90], [90, 270]]) {
    const f = mira(0, 0, g + (g < 0 ? 0.01 : -0.01), p);
    cerca(f.y, 0, 0.01, "horizonte");
    const arriba = new Vector3(0, 1, 0).applyQuaternion(q);
    cerca(arriba.y, 1, 0.01, "derecho");
    const antes = rumbo(q);
    mira(20, 0, g + (g < 0 ? 0.01 : -0.01), p); // alfa crece girando a la izquierda
    const giro = Math.atan2(Math.sin(rumbo(q) - antes), Math.cos(rumbo(q) - antes));
    cerca(giro, (20 * Math.PI) / 180, 0.01, "giro");
  }
});

test("ajustes guardados: se acotan y se ignora la basura", () => {
  assert.deepEqual(combinar(null), POR_DEFECTO);
  const a = combinar({ separacion: 900, distancia: "x", calidad: "ultra", puntero: "mirada", recientes: ["a", 3], records: { sables: 10, x: "y" }, otra: 1 });
  assert.equal(a.separacion, 74);
  assert.equal(a.distancia, POR_DEFECTO.distancia);
  assert.equal(a.calidad, "auto");
  assert.equal(a.puntero, "mirada");
  assert.deepEqual(a.recientes, ["a"]);
  assert.deepEqual(a.records, { sables: 10 });
  assert.equal(acotar("volumen", 0.1 + 0.2), 0.3);
});

test("barra del navegador: distingue direcciones de búsquedas", () => {
  assert.equal(destino("clima mañana"), "https://www.google.com/search?hl=es&q=clima%20ma%C3%B1ana");
  assert.equal(destino(" infobae.com "), "https://infobae.com");
  assert.equal(destino("es.wikipedia.org/wiki/Mate"), "https://es.wikipedia.org/wiki/Mate");
  assert.equal(destino("http://a.com/x"), "http://a.com/x");
  for (const q of ["3.14", "hola.", "quién ganó?", "javascript:alert(1)"]) assert.ok(destino(q).startsWith("https://www.google.com/search"), q);
  assert.equal(mostrarUrl("https://www.google.com/search?q=mate+amargo"), "mate amargo");
  assert.equal(mostrarUrl("https://m.youtube.com/"), "youtube.com");
});

test("cine: formato según nombre y proporción", () => {
  for (const [nombre, w, h, f] of [["VID_2024.mp4", 1920, 1080, "plana"], ["buceo_360.mp4", 3840, 1920, "360"], ["clip 360p.mp4", 640, 360, "plana"], ["montaña_180_LR.mp4", 5760, 2880, "180-3d"], ["avatar.3D.SBS.mkv", 1920, 1080, "plana3d"], ["insta.mp4", 3840, 1920, "360"], ["playa-360-lr.mp4", 3840, 1920, "360-3d"]] as const)
    assert.equal(adivinarFormato(nombre, w, h), f, nombre);
  assert.equal(reloj(3725), "1:02:05");
  assert.equal(reloj(NaN), "0:00");
});

test("sables: la canción se puede jugar", () => {
  for (const semilla of [1, 2, 3, 99]) {
    const b = componer(semilla);
    assert.ok(b.length > 70 && b.length < 220, `${b.length} bloques`);
    const vistos = new Set<string>();
    b.forEach((x, i) => {
      if (i) assert.ok(x.pulso >= b[i - 1].pulso, "en orden");
      const clave = `${x.pulso}-${x.columna}-${x.fila}`;
      assert.ok(!vistos.has(clave), "sin bloques encimados");
      vistos.add(clave);
      const misma = b.filter((y) => y !== x && y.mano === x.mano && Math.abs(y.pulso - x.pulso) < 0.5);
      assert.equal(misma.length, 0, "una mano nunca tiene dos bloques a la vez");
    });
  }
});

test("básquet: el tiro ideal entra desde donde sea, y uno malo no", () => {
  const tirar = (p: { x: number; y: number; z: number }, fuerza: number, desvio: number) => {
    const pos = { ...p };
    const v = lanzamiento(pos, fuerza, desvio);
    for (let i = 0; i < 180 * 4; i++) if (avanzar(pos, v, 1 / 180) === "gol") return true;
    return false;
  };
  for (const p of [{ x: 0, y: 1.4, z: -0.4 }, { x: 0.35, y: 1.1, z: -0.5 }, { x: -0.4, y: 1.7, z: -0.3 }]) assert.ok(tirar(p, 1, 0), JSON.stringify(p));
  assert.ok(tirar({ x: 0, y: 1.4, z: -0.4 }, 1.02, 0.02), "tolera un pequeño error");
  assert.ok(!tirar({ x: 0, y: 1.4, z: -0.4 }, 1, 0.25));
  assert.ok(!tirar({ x: 0, y: 1.4, z: -0.4 }, 0.8, 0));
});

test("montaña rusa: da la vuelta completa, sin trabarse ni volar", () => {
  let u = 0, v = 0, s = 0, maxima = 0;
  while (u < 1 && s < 300) {
    v = acelerar(v, u, VIAS.getTangentAt(u).y, 1 / 60);
    maxima = Math.max(maxima, v);
    u += v / 60 / LARGO;
    s += 1 / 60;
  }
  assert.ok(u >= 1 && s > 30 && s < 90, `${s.toFixed(0)} s`);
  assert.ok(maxima > 15, `máxima ${maxima.toFixed(1)} m/s`);
  for (let i = 0; i < 1000; i++) {
    assert.ok(VIAS.getPointAt(i / 1000).y > 0, "nunca toca el agua");
    assert.ok(Math.abs(VIAS.getTangentAt(i / 1000).y) < 0.93, "sin tramos verticales");
  }
});

test("sin visor, centrar descuenta la inclinación con que se sostiene el celular", () => {
  const oyentes: ((e: object) => void)[] = [];
  Object.assign(globalThis, { window: { addEventListener: (_: string, f: (e: object) => void) => oyentes.push(f) }, screen: { orientation: { angle: 90 } } });
  const c = new Cabeza();
  c.iniciar();
  for (const gama of [-60, -50]) {
    oyentes.forEach((f) => f({ alpha: 200, beta: 0, gamma: gama }));
    for (let i = 0; i < 200; i++) c.actualizar(0.016, i);
  }
  assert.ok(Math.abs(inclinacion(c.q)) > 0.3, "el celular está inclinado");
  c.centrar(true);
  c.actualizar(0.016, 1);
  assert.ok(Math.abs(inclinacion(c.q)) < 0.01 && Math.abs(rumbo(c.q)) < 0.01);
  c.arrastrar(0.4, 0.2);
  c.actualizar(0.016, 2);
  assert.ok(Math.abs(rumbo(c.q) - 0.4) < 0.01 && Math.abs(inclinacion(c.q) - 0.2) < 0.01, "el dedo también gira la vista");
  for (let i = 0; i < 2; i++) {
    c.alternar();
    c.actualizar(0.016, 3 + i);
    assert.ok(Math.abs(rumbo(c.q) - 0.4) < 0.01, "cambiar de modo no hace saltar la vista");
  }
});

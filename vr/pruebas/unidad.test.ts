import test from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { campoVisual, distorsionar, medidasPantalla } from "../motor/nucleo/optica.ts";
import { FiltroEuro } from "../motor/nucleo/filtro.ts";
import { Cabeza, inclinacion, orientacion, posicionOjos, rumbo } from "../motor/nucleo/cabeza.ts";
import { asignarManos, esMano, sinRepetidas, ubicarMano, type Punto, type Rasgos } from "../motor/manos/geometria.ts";
import { aprenderCamara, aprenderDesfase, aprenderPellizco, cierrePellizco, DE_FABRICA, Pellizco, RETRASOS, validarCalibracion, type MuestraGiro } from "../motor/manos/calibracion.ts";
import { acostumbrar, darVueltaProfundidad, decidir, desvoltear, encuadre, giroPalma, LADO } from "../motor/manos/juicio.ts";
import { desarmar, lienzo, VISTAS } from "../motor/manos/vistas.ts";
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

// ---- Calibración de las manos ----
const MANO: Punto[] = ([[0,.09,0],[.03,.07,-.01],[.05,.045,-.015],[.062,.02,-.02],[.07,0,-.02],[.025,0,0],[.028,-.035,-.005],[.03,-.055,-.01],[.03,-.075,-.012],[0,-.005,0],[0,-.045,-.005],[0,-.07,-.01],[0,-.09,-.012],[-.02,0,0],[-.022,-.035,-.005],[-.023,-.06,-.01],[-.024,-.078,-.012],[-.04,.01,0],[-.045,-.018,-.005],[-.048,-.036,-.008],[-.05,-.05,-.01]] as const).map(([x, y, z]) => ({ x: -x, y, z }));
function ruido(semilla: number): () => number {
  let s = semilla;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return () => Math.sqrt(-2 * Math.log(r())) * Math.cos(6.283 * r());
}

test("girando la cabeza con la mano quieta se descubren el ángulo y el retraso de la cámara", () => {
  for (const [campo, retraso] of [[78, 120], [60, 50]]) {
    const g = ruido(campo);
    const foco = 320 / Math.tan((campo * Math.PI) / 360);
    const desfase = new Vector3(0.03, -0.01, -0.06);
    const giro = (t: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.sin(t * 1.9) * 0.34).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.sin(t * 1.3) * 0.2));
    const muestras: MuestraGiro[] = [];
    for (let t = 1; t < 7; t += 1 / 25) {
      const q = giro(t - retraso / 1000);
      // la mano "quieta" de una persona se mueve un centímetro
      const donde = new Vector3(0.04 + Math.sin(t) * 0.006, 1.52 + Math.cos(t * 1.7) * 0.006, -0.45);
      const local = donde.sub(posicionOjos(q, new Vector3())).applyQuaternion(q.clone().invert()).sub(desfase);
      const imagen = MANO.map((p) => { const z = p.z - local.z; return { x: (((p.x + local.x) / z) * foco + g() * 1.2) / 640 + 0.5, y: (((p.y - local.y) / z) * foco + g() * 1.2) / 480 + 0.5, z: 0 }; });
      const escala = 1 + g() * 0.02;
      muestras.push({ imagen, mundo: MANO.map((p) => ({ x: p.x * escala + g() * 0.002, y: p.y * escala + g() * 0.002, z: p.z * escala + g() * 0.003 })), ancho: 640, alto: 480, giros: RETRASOS.map((r) => giro(t - r / 1000)) });
    }
    const r = aprenderCamara(muestras, desfase, 66, 70);
    assert.ok(r, "tiene que llegar a un resultado");
    assert.ok(Math.abs(r.campo - campo) <= 4, `ángulo ${r.campo}, era ${campo}`);
    assert.ok(Math.abs(r.retraso - retraso) <= 20, `retraso ${r.retraso}, era ${retraso}`);
    assert.ok(r.error < r.antes);
    assert.equal(aprenderCamara(muestras.map((m) => ({ ...m, giros: RETRASOS.map(() => new Quaternion()) })), desfase, 66, 70), null, "sin mover la cabeza no se aprende nada");
  }
});

test("el pellizco se aprende de cada persona y no se confunde con el puño", () => {
  const g = ruido(5);
  const r = (espacio: number, foto: number, indice: number): Rasgos => ({ espacio: espacio + g() * 0.06, foto: foto + g() * 0.04, indice: indice + g() * 0.04 });
  // Alguien cuyas yemas no llegan a verse juntas: con los valores de fábrica no se detecta.
  const abiertas = Array.from({ length: 40 }, () => r(1.15, 0.95, 1));
  const juntas = Array.from({ length: 40 }, () => r(0.52, 0.36, 0.85));
  const punos = Array.from({ length: 40 }, () => r(0.5, 0.35, 0.35));
  const aprendido = aprenderPellizco(abiertas, juntas, punos)!;
  const c = { ...DE_FABRICA, ...aprendido };
  const detecta = (cal: typeof DE_FABRICA, muestras: Rasgos[]) => muestras.filter((m) => { const p = new Pellizco(); p.actualizar(cierrePellizco(m, cal), m, cal, 1); return p.actualizar(cierrePellizco(m, cal), m, cal, 1); }).length / muestras.length;
  assert.ok(detecta(DE_FABRICA, juntas) < 0.1);
  assert.ok(detecta(c, juntas) > 0.85, `pellizcos ${detecta(c, juntas)}`);
  assert.equal(detecta(c, abiertas), 0);
  assert.ok(detecta(c, punos) < 0.05, `puños ${detecta(c, punos)}`);
  assert.equal(aprenderPellizco(abiertas, abiertas, []), null, "si no pellizcó, no se aprende");
});

test("un pellizco dudoso de una sola foto no hace clic", () => {
  const p = new Pellizco();
  const estirado: Rasgos = { espacio: 0, foto: 0, indice: 1 };
  assert.equal(p.actualizar(0.84, estirado, DE_FABRICA, 1), false);
  assert.equal(p.actualizar(0.2, estirado, DE_FABRICA, 1), false);
  assert.equal(p.actualizar(0.95, estirado, DE_FABRICA, 1), true, "uno claro cuenta enseguida");
  assert.equal(p.actualizar(0.5, estirado, DE_FABRICA, 1), true, "no se corta por una foto mala");
  assert.equal(p.actualizar(0.1, estirado, DE_FABRICA, 1), false);
});

test("se corrige la posición de la cámara y se ignoran datos absurdos", () => {
  const quieta = (x: number, y: number): [number, number][] => Array.from({ length: 20 }, () => [x, y]);
  const r = aprenderDesfase([quieta(-0.06, 0.02), quieta(-0.04, 0.02)])!;
  assert.ok(Math.abs(r[0] - 0.05) < 1e-9 && Math.abs(r[1] + 0.02) < 1e-9);
  assert.equal(aprenderDesfase([[], []]), null);
  assert.deepEqual(validarCalibracion({ espacio: { abierto: 1, cerrado: 1, peso: 1 } }), DE_FABRICA);
  assert.deepEqual(combinar({ calibracion: { ...DE_FABRICA, desfase: [0.03, 0] } }).calibracion.desfase, [0.03, 0]);
});

test("se descartan manos repetidas e imposibles", () => {
  const en = (x: number, confianza: number) => ({ imagen: MANO.map((p) => ({ x: p.x * 1.5 + x, y: p.y * 2 + 0.5, z: 0 })), confianza });
  assert.deepEqual(sinRepetidas([en(0.4, 0.7), en(0.42, 0.9), en(0.75, 0.8)]).map((m) => m.confianza), [0.9, 0.8]);
  assert.ok(esMano(MANO));
  assert.ok(!esMano(MANO.map((p) => ({ x: p.x * 0.2, y: p.y * 0.2, z: p.z }))));
  assert.ok(!esMano(MANO.map((p, i) => (i === 8 ? { x: 0.5, y: 0, z: 0 } : p))));
});

// Mano derecha con los dedos hacia arriba y la palma a cámara: el pulgar y el índice quedan a la derecha de la foto.
const palmaDerecha: Punto[] = [[0, 0.09, 0], [-0.03, 0.07, -0.01], [-0.05, 0.045, -0.02], [-0.065, 0.025, -0.03], [-0.075, 0.005, -0.035], ...[-0.027, -0.005, 0.015, 0.035].flatMap((x, d) => [0, -0.04, -0.065, -0.085].map((y, k) => [x * (1 + k * 0.15), y + Math.abs(d - 1) * 0.008, -k * 0.012]))].map(([x, y, z]) => ({ x: -x, y, z }));
const enFoto = (m: readonly Punto[], ancho = 640, alto = 480) => m.map((p) => ({ x: 0.5 + (p.x * 1100) / ancho, y: 0.5 + (p.y * 1100) / alto, z: p.z }));
const reflejar = (m: readonly Punto[]) => m.map((p) => ({ ...p, x: -p.x }));

test("giroPalma distingue palma de dorso y la mano de canto da casi 0", () => {
  assert.ok(giroPalma(enFoto(palmaDerecha), 640, 480) < -0.3);
  assert.ok(giroPalma(enFoto(reflejar(palmaDerecha)), 640, 480) > 0.3);
  cerca(giroPalma(enFoto(palmaDerecha.map((p) => ({ ...p, x: p.x * 0.03 }))), 640, 480), 0, 0.05);
});

test("decidir: sin motivos le cree al detector, y lo corrige cuando la piel dice otra cosa", () => {
  const nada = { palma: 0, derecha: 0, mano: 3 };
  for (const etiqueta of [true, false]) for (const giro of [-0.7, 0.7]) {
    const v = decidir(etiqueta, giro, nada, 0);
    assert.deepEqual([v.derecha, v.volteada], [etiqueta, false]);
  }
  // Giro negativo con etiqueta derecha = palma. La red ve clarísimo un dorso: entonces es la izquierda.
  assert.deepEqual({ ...decidir(true, -0.7, { palma: -3, derecha: -1, mano: 3 }, 0), ventaja: 0 }, { derecha: false, volteada: false, ventaja: 0 });
  // Lo mismo, pero ya se sabe que es la derecha: lo que está mal son los dedos.
  assert.deepEqual({ ...decidir(true, -0.7, { palma: -4, derecha: 2, mano: 3 }, 3), ventaja: 0 }, { derecha: true, volteada: true, ventaja: 0 });
  // De canto la red no alcanza para dar vuelta nada.
  assert.equal(decidir(true, -0.03, { palma: -4, derecha: 1, mano: 3 }, 1).volteada, false);
});

test("una duda pasajera no da vuelta una mano que ya se venía siguiendo; un error claro sí se corrige", () => {
  let c = 0;
  for (let i = 0; i < 15; i++) c = acostumbrar(c, false);
  assert.equal(decidir(true, -0.3, { palma: -1.5, derecha: 1, mano: 3 }, 3, c).volteada, false);
  assert.equal(decidir(true, -0.3, { palma: -1.5, derecha: 1, mano: 3 }, 3).volteada, true, "sin historia alcanza con menos");
  assert.equal(decidir(true, -0.7, { palma: -5, derecha: 1, mano: 3 }, 3, c).volteada, true);
  assert.equal(acostumbrar(c, true), 0.35);
});

test("decidir es simétrico entre las dos manos", () => {
  for (const [g, p, d, e] of [[-0.6, -2, 1, 0.5], [0.4, 3, -2, 1], [0.8, -1, 0.2, -2]]) {
    const a = decidir(true, g, { palma: p, derecha: d, mano: 2 }, e), b = decidir(false, -g, { palma: p, derecha: -d, mano: 2 }, -e);
    assert.equal(a.derecha, !b.derecha);
    assert.equal(a.volteada, b.volteada);
    cerca(a.ventaja, b.ventaja, 1e-9);
  }
});

test("desvoltear cambia palma por dorso sin mover la muñeca, y dos veces deja todo igual", () => {
  const f = enFoto(palmaDerecha), v = desvoltear(f, 640, 480);
  assert.deepEqual([v[0].x, v[0].y], [f[0].x, f[0].y]);
  assert.ok(giroPalma(v, 640, 480) > 0.3);
  assert.ok(v[4].x < 0.5 && f[4].x > 0.5, "el pulgar pasa al otro lado");
  desvoltear(v, 640, 480).forEach((p, i) => { cerca(p.x, f[i].x, 1e-9); cerca(p.y, f[i].y, 1e-9); });
  assert.deepEqual(darVueltaProfundidad(darVueltaProfundidad(palmaDerecha)).map((p) => p.z), palmaDerecha.map((p) => p.z));
});

test("encuadre deja la mano derecha y centrada aunque esté girada", () => {
  for (const a of [0, 0.9, 2.5, -1.6]) {
    const girada = palmaDerecha.map((p) => ({ x: p.x * Math.cos(a) - p.y * Math.sin(a) + 0.05, y: p.x * Math.sin(a) + p.y * Math.cos(a), z: 0 }));
    const f = enFoto(girada), m = encuadre(f, 640, 480);
    const r = f.map((p) => [m[0] * p.x * 640 + m[2] * p.y * 480 + m[4], m[1] * p.x * 640 + m[3] * p.y * 480 + m[5]]);
    assert.ok(r.flat().every((v) => v > 5 && v < LADO - 5), "entra entera");
    cerca(r[9][0], r[0][0], 0.01, "los nudillos justo arriba de la muñeca");
    assert.ok(r[9][1] < r[0][1] - 15);
  }
});

test("las vistas del detector se deshacen exactamente", () => {
  const f = enFoto(palmaDerecha.map((p) => ({ ...p, x: p.x + 0.04 })));
  for (const v of VISTAS) {
    const m = lienzo(v, 640, 480);
    const e = v.espejo ? -1 : 1, c = Math.cos(v.giro), s = Math.sin(v.giro);
    const vista = f.map((p) => ({ x: (m[0] * p.x * 640 + m[2] * p.y * 480 + m[4]) / 640, y: (m[1] * p.x * 640 + m[3] * p.y * 480 + m[5]) / 480, z: p.z * v.escala }));
    const mundo = palmaDerecha.map((p) => ({ x: c * e * p.x - s * p.y, y: s * e * p.x + c * p.y, z: p.z }));
    const r = desarmar({ derecha: !v.espejo, imagen: vista, mundo }, v, 640, 480);
    assert.equal(r.derecha, true);
    r.imagen.forEach((p, i) => { cerca(p.x, f[i].x, 1e-9); cerca(p.y, f[i].y, 1e-9); cerca(p.z, f[i].z, 1e-9); });
    r.mundo.forEach((p, i) => { cerca(p.x, palmaDerecha[i].x, 1e-9); cerca(p.y, palmaDerecha[i].y, 1e-9); });
  }
});

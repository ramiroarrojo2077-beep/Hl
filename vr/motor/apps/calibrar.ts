import { Group, Mesh, MeshBasicMaterial, Quaternion, RingGeometry, SphereGeometry, Vector3 } from "three";
import { aprenderCamara, aprenderDesfase, aprenderPalma, aprenderPellizco, RETRASOS, yemaIndice, type MuestraGiro } from "../manos/calibracion.ts";
import { HUESOS, rasgos, ubicarMano, type Punto, type Rasgos } from "../manos/geometria.ts";
import type { Captura } from "../manos/rastreador.ts";
import type { ManoDetectada } from "../manos/trabajador.ts";
import type { App, Fabrica } from "../nucleo/nucleo.ts";
import { COLOR, Panel, TITULO, type Pluma } from "../ui/panel.ts";

type Lado = 0 | 1;
type Vistas = readonly { lado: Lado; dato: ManoDetectada }[];

interface Paso {
  titulo: string;
  texto: string;
  /** Qué mano dibujar: 0 abierta, 1 pellizco, 2 puño. Recibe los segundos desde que empezó el paso. */
  gesto: (t: number) => { cierre: number; puno: number; x?: number; giro?: number; una?: boolean };
  entrar?: () => void;
  /** Recibe cada foto. Devuelve lo que falta corregir, o "" si está bien. */
  foto: (v: Vistas, f: Captura) => string;
  avance: () => number;
  salir?: () => void;
}

// ---- La mano de muestra: el dorso de una mano derecha, como se la ve uno mismo ----
const ABIERTA: [number, number][] = [[0, 0], [-2.6, 1.6], [-4.6, 3.6], [-6, 5.6], [-7.2, 7.2], [-2.5, 8.6], [-3, 12], [-3.3, 14.2], [-3.5, 16.2], [0, 9], [0, 12.9], [0, 15.4], [0, 17.5], [2.2, 8.6], [2.6, 12], [2.9, 14.3], [3.1, 16.2], [4.2, 7.6], [5.1, 10.2], [5.7, 12], [6.2, 13.6]];
const PELLIZCO: [number, number][] = [[0, 0], [-2.6, 1.6], [-4.8, 3.8], [-5.8, 6.6], [-5.6, 9.4], [-2.5, 8.6], [-4.4, 11.8], [-5.6, 11.4], [-5.9, 9.8], ...ABIERTA.slice(9)];
const PUNO: [number, number][] = [[0, 0], [-2.6, 1.6], [-4, 3.8], [-3.6, 5.8], [-1.6, 6.2], [-2.5, 8.6], [-2.9, 10], [-2.7, 8.2], [-2.3, 7], [0, 9], [0, 10.6], [0, 8.6], [0, 7.2], [2.2, 8.6], [2.4, 10], [2.2, 8.2], [2, 7], [4.2, 7.6], [4.6, 8.8], [4.2, 7.3], [3.8, 6.3]];

function dibujarMano(g: Pluma, x: number, y: number, s: number, espejo: boolean, cierre: number, puno: number, color: string): void {
  const { c } = g;
  const p = ABIERTA.map(([ax, ay], i) => {
    const mezcla = (k: 0 | 1, a: number) => a + (PELLIZCO[i][k] - a) * cierre + (PUNO[i][k] - a) * puno;
    return [mezcla(0, ax) * (espejo ? -1 : 1) * s + x, y - mezcla(1, ay) * s] as const;
  });
  c.save();
  c.lineCap = "round";
  c.strokeStyle = color;
  for (const [a, b, r] of HUESOS) {
    c.lineWidth = r * 175 * s;
    c.beginPath();
    c.moveTo(...p[a]);
    c.lineTo(...p[b]);
    c.stroke();
  }
  c.fillStyle = COLOR.ambar;
  for (const i of [4, 8]) {
    c.beginPath();
    c.arc(...p[i], s * (1 + cierre * 0.35), 0, 7);
    c.fill();
  }
  c.restore();
}

const COMPAS = 1.15; // segundos para juntar o separar
const REPETICIONES = 5;
const BLANCOS: [number, number][] = [[-20, 6], [16, -8], [0, 13], [-13, -10], [22, 7], [0, 0]]; // grados: derecha, arriba

export const calibrar: Fabrica = (n) => {
  const grupo = new Group();
  const a = n.ajustes;
  const antes = { calibracion: structuredClone(a.calibracion), campoCamara: a.campoCamara, retrasoCamara: a.retrasoCamara };
  let guardado = false;
  n.pedirManos();

  let etapa: "inicio" | "paso" | "prueba" | "final" = "inicio";
  let numero = 0;
  let reloj = 0;
  let aviso = "";
  let sinVer = 0; // segundos sin poder avanzar
  const informe: [string, string, boolean][] = [];

  const radianes = () => (a.campoCamara * Math.PI) / 180;
  const medir = (d: ManoDetectada, f: Captura): Rasgos | null => {
    const lugar = ubicarMano(d.imagen, d.mundo, f.ancho, f.alto, radianes());
    return lugar && rasgos(d.imagen, d.mundo, f.ancho, f.alto, radianes(), lugar.z);
  };
  const enBorde = (d: ManoDetectada) => d.imagen.some((p) => p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1);

  // ---- Lo que se junta ----
  let mundos: [Punto[][], Punto[][]] = [[], []];
  let abiertas: Rasgos[] = [];
  let juntas: Rasgos[] = [];
  let punos: Rasgos[] = [];
  let yemas: [[number, number][], [number, number][]] = [[], []];
  let giros: MuestraGiro[] = [];
  let recorrido = { izq: 0, der: 0, arr: 0, aba: 0 };
  let compas = -1;
  let buenos = new Set<number>();
  let intentos = 0;

  const PASOS: Record<string, Paso> = {
    mostrar: {
      titulo: "Mostrá las dos manos",
      texto: "Abiertas, con el dorso hacia vos, a unos 40 centímetros de la cara. Si tenés una sola libre, alcanza.",
      gesto: () => ({ cierre: 0, puno: 0 }),
      entrar: () => { mundos = [[], []]; abiertas = []; },
      foto: (v, f) => {
        if (!v.length) return "No veo tus manos: subilas un poco.";
        let bien = 0;
        for (const { lado, dato } of v) {
          const r = medir(dato, f);
          if (!r || enBorde(dato) || r.indice < 0.6) continue;
          bien++;
          if (mundos[lado].length < 90) mundos[lado].push(dato.mundo);
          abiertas.push(r);
        }
        if (!bien) return "Que entre toda la mano, con los dedos estirados.";
        return v.length < 2 ? "Muy bien. Falta la otra mano." : "";
      },
      // Con una sola mano también se puede, pero tarda más.
      avance: () => Math.max(Math.min(mundos[0].length, mundos[1].length) / 30, Math.max(mundos[0].length, mundos[1].length) / 90),
      salir: () => {
        const palma = ([0, 1] as const).map((k) => aprenderPalma(mundos[k])) as [number, number];
        // Las dos manos de una persona miden casi lo mismo.
        if (palma[0] && palma[1]) palma[0] = palma[1] = (palma[0] + palma[1]) / 2;
        else palma[0] = palma[1] = palma[0] || palma[1];
        a.calibracion.palma = palma;
        if (palma[0]) informe.push(["Tamaño de tus manos", "medido", true]);
      },
    },
    pellizco: {
      titulo: "Pellizcá al ritmo",
      texto: "Con una mano o con las dos: juntá el pulgar con el índice cuando se juntan en el dibujo, y separalos cuando se separan.",
      gesto: (t) => ({ cierre: Math.floor(t / COMPAS) % 2 ? Math.min(1, (t % COMPAS) * 5) : Math.max(0, 1 - (t % COMPAS) * 5), puno: 0 }),
      entrar: () => { juntas = []; buenos = new Set(); compas = -1; },
      foto: (v, f) => {
        if (!v.length) return "No veo tus manos: subilas un poco.";
        const fase = (reloj % COMPAS) / COMPAS;
        // Se mira solo el final de cada compás, cuando los dedos ya llegaron.
        if (fase < 0.5 || fase > 0.97) return "";
        const junta = Math.floor(reloj / COMPAS) % 2 === 1;
        for (const { dato } of v) {
          const r = medir(dato, f);
          if (!r) continue;
          (junta ? juntas : abiertas).push(r);
          if (junta) buenos.add(compas);
        }
        return "";
      },
      avance: () => buenos.size / REPETICIONES,
    },
    puno: {
      titulo: "Cerrá el puño",
      texto: "Una mano o las dos. Así aprendo a no confundirlo con un pellizco.",
      gesto: (t) => ({ cierre: 0, puno: Math.min(1, t * 1.6) }),
      entrar: () => { punos = []; },
      foto: (v, f) => {
        if (!v.length) return "No veo tus manos: subilas un poco.";
        let cerrado = false;
        for (const { dato } of v) {
          const r = medir(dato, f);
          if (!r || r.indice > 0.75) continue;
          cerrado = true;
          punos.push(r);
        }
        return cerrado ? "" : "Cerrá bien los dedos.";
      },
      avance: () => punos.length / 45,
      salir: () => {
        const r = aprenderPellizco(abiertas, juntas, punos);
        if (r) {
          const { claridad, ...resto } = r;
          Object.assign(a.calibracion, resto);
          informe.push(["Pellizco", claridad > 4 ? "se distingue muy bien" : claridad > 2 ? "se distingue bien" : "se distingue apenas: probá con más luz", claridad > 2]);
        } else informe.push(["Pellizco", "no se distinguió: quedó como estaba", false]);
      },
    },
    punto: {
      titulo: "Tapá el punto con el índice",
      texto: "Estirá un brazo y poné la yema justo sobre el punto, como si lo tocaras. Después, con la otra mano.",
      gesto: () => ({ cierre: 0, puno: 0, una: true }),
      entrar: () => { yemas = [[], []]; },
      foto: (v, f) => {
        if (!v.length) return "No veo tu mano: llevala hacia el punto.";
        let bien = false;
        for (const { lado, dato } of v) {
          const y = yemaIndice(dato.imagen, dato.mundo, f.ancho, f.alto, a.campoCamara);
          // Solo sirve quieta y cerca del centro; si pasa de largo todavía está llegando.
          if (!y || Math.hypot(...y) > 0.17) continue;
          const previas = yemas[lado];
          bien = true;
          if (previas.length >= 40) continue; // esta mano ya está
          const ultima = previas[previas.length - 1];
          if (ultima && Math.hypot(y[0] - ultima[0], y[1] - ultima[1]) > 0.02) previas.length = 0;
          previas.push(y);
        }
        if (!bien) return "Más al centro, justo sobre el punto.";
        const listas = yemas.filter((y) => y.length >= 40).length;
        return listas === 1 ? "¡Listo! Ahora con la otra mano." : "Dejala quieta…";
      },
      avance: () => yemas.reduce((s, y) => s + Math.min(1, y.length / 40), 0) / 2,
      salir: () => {
        const r = aprenderDesfase(yemas);
        if (r) a.calibracion.desfase = r;
        informe.push(["Posición de la cámara", r ? `corregida ${Math.round(Math.hypot(...r) * 100)} cm` : "quedó como estaba", !!r]);
      },
    },
    cabeza: {
      titulo: "Mano quieta, mové la cabeza",
      texto: "Dejá una mano quieta al frente. Mirá despacio a la izquierda, a la derecha, arriba y abajo, sin perderla de vista.",
      gesto: (t) => ({ cierre: 0, puno: 0, una: true, giro: Math.sin(t * 1.6) }),
      entrar: () => { giros = []; recorrido = { izq: 0, der: 0, arr: 0, aba: 0 }; centro = null; },
      foto: (v, f) => {
        const d = v[0]?.dato;
        if (!d) return "Perdí la mano: volvé a mirarla.";
        const frente = new Vector3(0, 0, -1).applyQuaternion(f.q);
        centro ??= frente.clone();
        const x = Math.atan2(frente.x, -frente.z) - Math.atan2(centro.x, -centro.z);
        const y = Math.asin(frente.y) - Math.asin(centro.y);
        recorrido = { izq: Math.max(recorrido.izq, -x), der: Math.max(recorrido.der, x), arr: Math.max(recorrido.arr, y), aba: Math.max(recorrido.aba, -y) };
        giros.push({ imagen: d.imagen, mundo: d.mundo, ancho: f.ancho, alto: f.alto, giros: RETRASOS.map((r) => n.cabeza.en(f.t - r, new Quaternion())) });
        if (giros.length > 260) giros.shift();
        const falta = recorrido.izq < 0.2 ? "izquierda" : recorrido.der < 0.2 ? "derecha" : recorrido.arr < 0.11 ? "arriba" : recorrido.aba < 0.11 ? "abajo" : "";
        return falta ? `Mirá un poco más hacia ${falta}.` : "";
      },
      avance: () => Math.min(1, (Math.min(1, recorrido.izq / 0.2) + Math.min(1, recorrido.der / 0.2) + Math.min(1, recorrido.arr / 0.11) + Math.min(1, recorrido.aba / 0.11)) / 4) * 0.6 + Math.min(1, giros.length / 130) * 0.4,
      salir: () => {
        // La mano del tamaño ya medido: si no, la distancia baila y ensucia la cuenta.
        const palma = a.calibracion.palma[0];
        const muestras = giros.map((m) => {
          const e = palma ? palma / aprenderPalmaDe(m.mundo) : 1;
          return { ...m, mundo: m.mundo.map((p) => ({ x: p.x * e, y: p.y * e, z: p.z * e })) };
        });
        const desfase = new Vector3(a.calibracion.desfase[0], a.calibracion.desfase[1], n.rastreador.desfase.z);
        const r = aprenderCamara(muestras, desfase, a.campoCamara, a.retrasoCamara);
        if (r) {
          a.campoCamara = r.campo;
          a.retrasoCamara = r.retraso;
        }
        informe.push(["Cámara", r ? `ángulo ${r.campo}°, retraso ${r.retraso} ms` : "quedó como estaba", !!r]);
      },
    },
  };
  let centro: Vector3 | null = null;
  const aprenderPalmaDe = (m: readonly Punto[]) => aprenderPalma(Array.from({ length: 8 }, () => m));
  // Los dos pasos de la cámara necesitan el visor puesto: con el celular en la mano no hay una posición fija.
  const orden = ["mostrar", "pellizco", "puno", ...(n.sinVisor ? [] : ["punto", ...(n.cabeza.conSensor ? ["cabeza"] : [])])].map((k) => PASOS[k]);

  // ---- Prueba final ----
  const blanco = new Mesh(new SphereGeometry(0.055, 24, 16), new MeshBasicMaterial({ color: COLOR.ambar, toneMapped: false }));
  blanco.visible = false;
  let cual = 0;
  let errores: number[] = [];
  let errados = 0;
  const ubicarBlanco = () => {
    const [x, y] = BLANCOS[cual].map((v) => (v * Math.PI) / 180);
    blanco.position.set(Math.sin(x) * Math.cos(y), Math.sin(y), -Math.cos(x) * Math.cos(y)).multiplyScalar(1.7).add(new Vector3(0, 1.6, 0));
  };
  const empezarPrueba = () => {
    etapa = "prueba";
    app.calibrando = false;
    cual = errados = 0;
    errores = [];
    blanco.visible = true;
    ubicarBlanco();
    reloj = 0;
  };

  // ---- El punto al frente, pegado a la vista ----
  const punto = new Group();
  punto.add(
    new Mesh(new SphereGeometry(0.014, 16, 12), new MeshBasicMaterial({ color: COLOR.ambar, depthTest: false, toneMapped: false })),
    new Mesh(new RingGeometry(0.05, 0.058, 40), new MeshBasicMaterial({ color: COLOR.crema, transparent: true, opacity: 0.8, depthTest: false, toneMapped: false })),
  );
  punto.children.forEach((m) => (m.renderOrder = 40));
  punto.position.set(0, 0, -1.4);
  punto.visible = false;
  n.cabezaObj.add(punto);

  /** Durante los pasos el panel sube, para que las manos no tapen las instrucciones. */
  const acomodar = () => {
    const y = etapa === "paso" ? (orden[numero] === PASOS.punto ? 2.5 : 2.28) : etapa === "prueba" ? 2.5 : 1.62;
    // En la pantalla del celular entra menos mundo: ahí sube menos y se achica.
    const chico = n.sinVisor && etapa !== "final";
    panel.ubicar(0, chico ? 2.06 : y, -2.05, 0, 1.6, 0);
    panel.malla.scale.setScalar(chico ? 0.8 : 1);
  };
  const empezar = () => {
    informe.length = 0;
    a.calibracion = { ...structuredClone(antes.calibracion), desfase: [0, 0] };
    intentos = 0;
    numero = -1;
    siguiente();
  };
  const siguiente = () => {
    if (etapa === "paso" && numero >= 0) {
      const p = orden[numero];
      p.salir?.();
      n.sonido.acierto();
    }
    numero++;
    reloj = sinVer = 0;
    aviso = "";
    if (numero >= orden.length) {
      a.calibracion.fecha = Date.now();
      empezarPrueba();
    } else {
      etapa = "paso";
      app.calibrando = true;
      orden[numero].entrar?.();
    }
    const enPunto = etapa === "paso" && orden[numero] === PASOS.punto;
    punto.visible = enPunto;
    app.sinManos = enPunto; // si viera la mano dibujada apuntaría con ella, y justo eso es lo que se mide
    acomodar();
    panel.ensuciar();
  };
  const terminar = () => {
    etapa = "final";
    acomodar();
    blanco.visible = false;
    if (errores.length) {
      const medio = errores.reduce((s, v) => s + v, 0) / errores.length;
      informe.push(["Puntería", `${medio.toFixed(1)}° de error, ${errores.length} de ${errores.length + errados} al primer intento`, medio < 2.5 && errados < 3]);
    }
    n.sonido.acierto();
    panel.ensuciar();
  };

  const panel = new Panel(1240, 720, 1.95, (g) => {
    g.fondo();
    const salirBoton = (x: number, y: number) => g.boton("salir", x, y, 230, 90, { texto: "Salir", px: 34, accion: () => n.ir("ajustes") });
    if (etapa === "inicio") {
      const r = n.rastreador;
      g.texto("Ajustar tus manos", 60, 118, { px: 72, peso: 700, familia: TITULO });
      let y = g.texto("Vas a hacer unos movimientos para que la app aprenda cómo son tus manos y tu cámara. Dura un minuto. Sentate derecho, con luz adelante y sin nada que te tape.", 60, 190, { px: 36, ancho: 1120, maximo: 4, color: COLOR.suave });
      const tapada = r.brillo < 12;
      const oscuro = r.brillo < 80;
      const listo = r.estado === "listo";
      const estado = !listo ? r.detalle || (n.sistema.camara ? "Preparando la cámara…" : "Falta el permiso de cámara: activalo en la portada.")
        : tapada ? "La cámara está tapada: abrí la tapa del visor."
        : oscuro ? "Hay poca luz. Prendé una lámpara o usá la luz del teléfono."
        : `Cámara lista · luz ${r.brillo < 130 ? "justa" : "buena"} · ${Math.round(r.ritmo)} fotos por segundo`;
      y = Math.max(y + 30, 440);
      g.texto(estado, 60, y, { px: 36, peso: 650, ancho: 1120, maximo: 2, color: !listo || tapada || oscuro ? COLOR.ambar : COLOR.agua });
      g.boton("empezar", 60, 570, 460, 100, { texto: "Empezar", px: 42, color: COLOR.ambar, apagado: !listo || tapada, accion: empezar });
      if (r.tieneLuz) g.boton("luz", 540, 570, 400, 100, { texto: a.luz ? "Apagar la luz" : "Prender la luz", px: 34, activo: a.luz, accion: () => { a.luz = !a.luz; r.aplicarLuz(); n.guardar(); } });
      return salirBoton(960, 575);
    }
    if (etapa === "paso") {
      const p = orden[numero];
      const { cierre, puno, giro = 0, una } = p.gesto(reloj);
      g.caja(40, 40, 470, 560, 40, COLOR.noche);
      const s = una ? 20 : 13.5;
      g.c.save();
      g.c.beginPath();
      g.c.rect(44, 44, 462, 552);
      g.c.clip();
      if (una) dibujarMano(g, 275 - giro * 90, 510, s, false, cierre, puno, "#cfe9ec");
      else {
        dibujarMano(g, 168, 440, s, true, cierre, puno, "#f3dcd0");
        dibujarMano(g, 382, 440, s, false, cierre, puno, "#cfe9ec");
      }
      g.c.restore();
      g.texto(`Paso ${numero + 1} de ${orden.length}`, 560, 96, { px: 30, color: COLOR.suave });
      const y = g.texto(p.titulo, 560, 168, { px: 60, peso: 700, familia: TITULO, ancho: 630, maximo: 2, interlineado: 1.08 });
      g.texto(p.texto, 560, y + 4, { px: 35, ancho: 630, maximo: 5 });
      if (aviso) g.texto(aviso, 560, 560, { px: 35, peso: 650, ancho: 630, maximo: 2, color: COLOR.ambar });
      g.caja(40, 632, 700, 40, 20, COLOR.elevado);
      const k = Math.min(1, p.avance());
      if (k > 0.03) g.caja(40, 632, 700 * k, 40, 20, COLOR.agua);
      g.boton("saltar", 764, 612, 200, 80, { texto: "Saltar", px: 32, activo: sinVer > 12, accion: siguiente });
      g.boton("salir", 980, 612, 210, 80, { texto: "Salir", px: 32, accion: () => n.ir("ajustes") });
      return;
    }
    if (etapa === "prueba") {
      g.texto("Probemos", 60, 118, { px: 72, peso: 700, familia: TITULO });
      g.texto("Apuntá a cada esfera con la mano y pellizcá para reventarla.", 60, 190, { px: 38, ancho: 1120, color: COLOR.suave });
      g.texto(`${cual} de ${BLANCOS.length}`, 60, 330, { px: 64, peso: 700, familia: TITULO, color: COLOR.ambar });
      g.boton("saltar", 764, 612, 200, 80, { texto: "Saltar", px: 32, activo: reloj > 40, accion: terminar });
      return;
    }
    g.texto("Listo", 60, 118, { px: 72, peso: 700, familia: TITULO });
    informe.forEach(([que, como, bien], i) => {
      const y = 200 + i * 66;
      g.caja(64, y - 26, 26, 26, 13, bien ? COLOR.verde : COLOR.coral);
      g.texto(que, 112, y, { px: 36, peso: 650 });
      g.texto(como, 500, y, { px: 34, color: COLOR.suave, ancho: 690, maximo: 1 });
    });
    if (!informe.length) g.texto("No se midió nada: quedó todo como estaba.", 60, 210, { px: 36, color: COLOR.suave });
    g.boton("guardar", 60, 575, 460, 100, { texto: "Guardar", px: 42, color: COLOR.ambar, apagado: !informe.some((x) => x[2]), accion: () => { guardado = true; n.guardar(); n.ir("inicio"); } });
    g.boton("repetir", 540, 575, 400, 100, { texto: "Repetir", px: 36, accion: empezar });
    salirBoton(960, 580);
  }).ubicar(0, 1.62, -2.05, 0, 1.6, 0);
  n.interfaz.agregar(grupo, panel);
  grupo.add(blanco);

  n.rastreador.escucha = (todas, f) => {
    if (etapa !== "paso") return;
    const v = todas.filter((m) => !m.dato.reparada); // para medir solo sirven las que salieron bien de entrada
    const p = orden[numero];
    aviso = p.foto(v, f);
    sinVer = aviso ? sinVer : 0;
    if (p.avance() < 1) return;
    // Si al terminar de pellizcar no se nota la diferencia, conviene repetirlo una vez antes de seguir.
    if (p === PASOS.pellizco && !aprenderPellizco(abiertas, juntas, []) && intentos++ < 1) {
      reloj = 0;
      p.entrar!();
      abiertas = [];
      n.sonido.error();
      return;
    }
    siguiente();
  };

  let pintado = 0;
  const app: App = {
    grupo,
    noche: 0.6,
    calibrando: true,
    sinManos: false,
    actualizar(dt) {
      reloj += dt;
      pintado += dt;
      if (etapa === "paso") {
        sinVer += dt;
        // Si no llegan fotos con manos, el detector no llama a la escucha: se avisa desde acá.
        if (!n.rastreador.manos.some((m) => m.visible) && performance.now() - Math.max(...n.rastreador.manos.map((m) => m.ultimaVez)) > 700) aviso ||= "No veo tus manos: subilas un poco.";
        if (orden[numero] === PASOS.pellizco) {
          const nuevo = Math.floor(reloj / COMPAS);
          if (nuevo !== compas) {
            compas = nuevo;
            n.sonido.tono(compas % 2 ? { hz: 660, s: 0.12, vol: 0.16 } : { hz: 440, s: 0.12, vol: 0.1 });
          }
        }
      }
      if (etapa === "prueba") {
        blanco.scale.setScalar(1 + Math.sin(reloj * 5) * 0.08);
        for (const p of n.punteros) {
          if (p.tipo !== "mano" || !p.activo || !p.inicio || p.tomada) continue;
          const error = (p.dir.angleTo(new Vector3().subVectors(blanco.position, p.origen)) * 180) / Math.PI;
          if (error > 12) continue; // estaba apuntando a otra cosa, por ejemplo a Saltar
          if (error > 4.5) {
            errados++;
            n.sonido.error();
            continue;
          }
          errores.push(error);
          n.sonido.acierto(blanco.position);
          if (++cual >= BLANCOS.length) return terminar();
          ubicarBlanco();
        }
      }
      if (pintado > (etapa === "paso" ? 0.07 : 0.4) && etapa !== "final") {
        pintado = 0;
        panel.ensuciar();
      }
    },
    salir() {
      n.rastreador.escucha = null;
      if (!guardado) Object.assign(a, antes);
      punto.removeFromParent();
      n.interfaz.quitar(panel);
    },
  };
  return app;
};

import { Quaternion, Vector3 } from "three";
import { FiltroEuro } from "../nucleo/filtro.ts";
import { ALTURA, posicionOjos, type Cabeza } from "../nucleo/cabeza.ts";
import type { Ajustes } from "../nucleo/ajustes.ts";
import { cierrePellizco, Pellizco } from "./calibracion.ts";
import { asignarManos, centroPalma, esMano, INDICE, INDICE_BASE, MEDIO_BASE, medirPalma, MUNECA, PULGAR, rasgos, sinRepetidas, ubicarMano, type Rasgos } from "./geometria.ts";
import { acostumbrar, darVueltaProfundidad, decidir, desvoltear, giroPalma } from "./juicio.ts";
import type { Aviso, ManoDetectada } from "./trabajador.ts";

const TOLERANCIA_MS = 320; // si la mano desaparece menos que esto, se la sigue mostrando donde estaba
const ANCLA = new Vector3(0, ALTURA - 0.075, 0.08); // la base del cuello no se mueve al girar la cabeza
const ADELANTO_MAX = 0.11; // s

/** Cuándo y con qué orientación de la cabeza se sacó una foto. */
export interface Captura {
  /** Llegada de la foto, ms. */
  t: number;
  /** Momento en que se sacó, ms. */
  sacada: number;
  q: Quaternion;
  ancho: number;
  alto: number;
}

/** Una mano, en metros y en el espacio del jugador (el origen es el piso bajo sus pies). */
export class Mano {
  visible = false;
  readonly puntos = Array.from({ length: 21 }, () => new Vector3());
  /** Punto entre pulgar e índice: con eso se apunta y se agarra. */
  readonly pinza = new Vector3();
  readonly velocidad = new Vector3();
  apretando = false;
  /** 0 abierta, 1 pellizcando: anima el cursor. */
  cierre = 0;
  readonly lado: 0 | 1;
  ultimaVez = -1e9;
  centroFoto: { x: number; y: number } | null = null;
  rasgos: Rasgos = { espacio: 1, foto: 1, indice: 1 };
  /** Cuántas fotos seguidas el detector dijo que era la otra mano. */
  dudaLado = 0;
  /** Lo que se fue juntando sobre qué mano es: positivo = derecha. Una mano no cambia de lado de una foto a otra. */
  evidencia = 0;
  /** Promedio corto de la red sobre si se ve la palma, mientras la mano no se da vuelta. Evita que parpadee. */
  palmaVista = 0;
  giro = 0;
  /** Cuánto hace que se decide lo mismo sobre sus dedos. */
  costumbre = 0;

  // La mano se descompone en dónde está (dirección y distancia desde el cuello) y qué forma tiene. Cada parte
  // tiene su propio ruido: la distancia es lo que peor mide una sola cámara, así que se filtra mucho más.
  private readonly fDireccion = new FiltroEuro(3, 0.8, 32);
  private readonly fDistancia = new FiltroEuro(1, 0.7, 5);
  private readonly fForma = new FiltroEuro(63, 1, 6);
  private readonly crudaDir = new Float64Array(3);
  private readonly crudaDist = new Float64Array(1);
  private readonly crudaForma = new Float64Array(63);
  private readonly centro = new Vector3();
  private readonly velCentro = new Vector3();
  private readonly forma = Array.from({ length: 21 }, () => new Vector3());
  private readonly pinzaPrevia = new Vector3();
  private readonly pellizco = new Pellizco();
  private medidaPrevia = 0;
  private sacada = 0;
  private palma = 0;
  private cierreMedido = 0;

  constructor(lado: 0 | 1) {
    this.lado = lado;
  }

  recibir(d: ManoDetectada, foto: Captura, a: Ajustes, desfase: Vector3): void {
    // El tamaño de la mano no cambia de una foto a otra: fijarlo es lo que más estabiliza la distancia.
    const medida = medirPalma(d.mundo);
    const nueva = !this.visible;
    this.palma = a.calibracion.palma[this.lado] || (this.palma ? this.palma + (medida - this.palma) * 0.03 : medida);
    const escala = Math.min(1.4, Math.max(0.7, this.palma / medida));
    const mundo = d.mundo.map((p) => ({ x: p.x * escala, y: p.y * escala, z: p.z * escala }));
    const campo = (a.campoCamara * Math.PI) / 180;
    const lugar = ubicarMano(d.imagen, mundo, foto.ancho, foto.alto, campo);
    if (!lugar) return;
    const { q } = foto;
    const medio = centroPalma(mundo);

    // Cámara: x derecha, y abajo, z adelante. Escena: x derecha, y arriba, z atrás.
    const v = new Vector3(medio.x + lugar.x, -(medio.y + lugar.y), -(medio.z + lugar.z)).add(desfase).applyQuaternion(q).add(posicionOjos(q, new Vector3())).sub(ANCLA);
    this.crudaDist[0] = v.length();
    v.normalize().toArray(this.crudaDir);
    mundo.forEach((p, i) => v.set(p.x - medio.x, -(p.y - medio.y), -(p.z - medio.z)).applyQuaternion(q).toArray(this.crudaForma, i * 3));

    const dt = (foto.sacada - this.sacada) / 1000;
    if (nueva) for (const f of [this.fDireccion, this.fDistancia, this.fForma]) f.reiniciar();
    const dir = this.fDireccion.aplicar(this.crudaDir, dt);
    const dist = this.fDistancia.aplicar(this.crudaDist, dt)[0];
    const forma = this.fForma.aplicar(this.crudaForma, dt);
    this.forma.forEach((o, i) => o.fromArray(forma, i * 3));
    v.fromArray(dir).normalize().multiplyScalar(dist).add(ANCLA);
    if (nueva) this.velCentro.set(0, 0, 0);
    else if (dt > 0.001) this.velCentro.lerp(new Vector3().subVectors(v, this.centro).divideScalar(dt).clampLength(0, 4), 0.8);
    this.centro.copy(v);

    v.addVectors(this.forma[PULGAR], this.forma[INDICE]).multiplyScalar(0.5).add(this.centro);
    if (nueva) {
      this.velocidad.set(0, 0, 0);
      this.puntos.forEach((p, i) => p.copy(this.forma[i]).add(this.centro));
    } else if (dt > 0.001) this.velocidad.lerp(new Vector3().subVectors(v, this.pinzaPrevia).divideScalar(dt), 0.6);
    this.pinzaPrevia.copy(v);

    this.sacada = foto.sacada;
    this.medidaPrevia = foto.t;
    this.ultimaVez = foto.t;
    this.visible = true;
    this.rasgos = rasgos(d.imagen, mundo, foto.ancho, foto.alto, campo, lugar.z);
    this.cierreMedido = cierrePellizco(this.rasgos, a.calibracion);
    // Con los dedos puestos a ojo no se puede saber si pellizca: sigue como estaba.
    if (!d.reparada) this.apretando = this.pellizco.actualizar(this.cierreMedido, this.rasgos, a.calibracion, a.sensibilidad);
    this.centroFoto = { x: d.imagen[MEDIO_BASE].x, y: d.imagen[MEDIO_BASE].y };
  }

  actualizar(dt: number, ahora: number): void {
    if (this.visible && ahora - this.ultimaVez > TOLERANCIA_MS) this.perder();
    if (!this.visible) return;
    // La foto muestra dónde estaba la mano hace casi una décima de segundo. Si se mueve, se la adelanta hasta ahora;
    // si está quieta no, porque adelantar también agranda el temblor.
    const rapidez = this.velCentro.length();
    const confianza = Math.min(1, Math.max(0, (rapidez - 0.13) / 0.3)) * (ahora - this.medidaPrevia > 120 ? 0 : 1);
    const adelanto = Math.min(ADELANTO_MAX, Math.max(0, (ahora - this.sacada) / 1000)) * confianza;
    const k = 1 - Math.exp(-dt * (26 + 50 * confianza));
    const v = new Vector3();
    this.puntos.forEach((p, i) => p.lerp(v.copy(this.velCentro).multiplyScalar(adelanto).add(this.centro).add(this.forma[i]), k));
    this.pinza.addVectors(this.puntos[PULGAR], this.puntos[INDICE]).multiplyScalar(0.5);
    this.cierre += (Math.min(1, Math.max(0, this.cierreMedido)) - this.cierre) * k;
  }

  /** Pasa el seguimiento de la otra mano a esta (el detector las había confundido). */
  tomarDe(otra: Mano): void {
    this.centroFoto = otra.centroFoto;
    this.evidencia = otra.evidencia;
    this.palmaVista = otra.palmaVista;
    this.giro = otra.giro;
    this.costumbre = otra.costumbre;
    otra.perder();
  }

  perder(): void {
    this.visible = false;
    this.apretando = false;
    this.pellizco.soltar();
    this.centroFoto = null;
    this.dudaLado = 0;
    this.evidencia = this.palmaVista = this.giro = this.costumbre = 0;
    this.velocidad.set(0, 0, 0);
  }

  /** Hacia dónde "sale" la mano: de la muñeca a los nudillos. */
  direccion(salida: Vector3): Vector3 {
    return salida.addVectors(this.puntos[MEDIO_BASE], this.puntos[INDICE_BASE]).multiplyScalar(0.5).sub(this.puntos[MUNECA]).normalize();
  }
}

const acotarEvidencia = (v: number) => Math.min(4, Math.max(-4, v));

export type EstadoManos = "apagado" | "cargando" | "listo" | "error";

export class Rastreador {
  readonly manos = [new Mano(0), new Mano(1)] as const;
  readonly video = document.createElement("video");
  estado: EstadoManos = "apagado";
  detalle = "";
  camaras: { id: string; nombre: string }[] = [];
  /** Fotos procesadas por segundo, para mostrar en Ajustes. */
  ritmo = 0;
  private trabajador: Worker | null = null;
  private listo = false;
  private ocupado = false;
  private pendiente: Captura | null = null;
  /** Corrimiento de la cámara respecto de los ojos, en metros: derecha, arriba, atrás. */
  readonly desfase = new Vector3();
  /** Brillo medio de la imagen, 0 a 255. */
  brillo = 128;
  /** La calibración escucha acá las manos tal como salen del detector. */
  escucha: ((manos: readonly { lado: 0 | 1; dato: ManoDetectada }[], foto: Captura) => void) | null = null;
  private flujo: MediaStream | null = null;
  private vuelta = 0;
  private readonly cabeza: Cabeza;
  private readonly ajustes: Ajustes;

  constructor(cabeza: Cabeza, ajustes: Ajustes) {
    this.cabeza = cabeza;
    this.ajustes = ajustes;
    this.video.muted = true;
    this.video.playsInline = true;
  }

  async iniciar(): Promise<void> {
    this.detener();
    const vuelta = ++this.vuelta;
    this.estado = "cargando";
    this.detalle = "Abriendo la cámara…";
    try {
      const flujo = await this.abrirCamara();
      if (vuelta !== this.vuelta) return flujo.getTracks().forEach((p) => p.stop());
      this.flujo = flujo;
      // Android puede cortar la cámara (llamada, otra app). Se vuelve a abrir sola.
      flujo.getVideoTracks()[0].addEventListener("ended", () => {
        if (vuelta === this.vuelta) setTimeout(() => vuelta === this.vuelta && !document.hidden && void this.iniciar(), 1500);
      });
      this.video.srcObject = flujo;
      this.aplicarLuz();
      await this.video.play();
      const dispositivos = await navigator.mediaDevices.enumerateDevices();
      this.camaras = dispositivos
        .filter((d) => d.kind === "videoinput" && !/front|user|frontal/i.test(d.label))
        .map((d, i) => ({ id: d.deviceId, nombre: `Cámara ${i + 1}` }));
      this.detalle = "Cargando el detector de manos…";
      await this.cargarDetector();
      if (vuelta !== this.vuelta) return;
      this.estado = "listo";
      this.detalle = "";
      this.mirar(vuelta);
    } catch (e) {
      if (vuelta !== this.vuelta) return;
      this.estado = "error";
      const nombre = (e as Error).name;
      this.detalle =
        nombre === "NotAllowedError" ? "Falta el permiso de cámara." : nombre === "NotFoundError" ? "No se encontró una cámara." : nombre === "NotReadableError" ? "Otra app está usando la cámara." : "No se pudo iniciar la detección de manos.";
      console.warn("Manos:", nombre, (e as Error).message);
    }
  }

  /** ¿Se puede prender la luz del teléfono para ver las manos a oscuras? */
  get tieneLuz(): boolean {
    const pista = this.flujo?.getVideoTracks()[0];
    return !!(pista?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch;
  }

  aplicarLuz(): void {
    if (!this.tieneLuz) return;
    const pedido = { advanced: [{ torch: this.ajustes.luz }] } as unknown as MediaTrackConstraints;
    this.flujo!.getVideoTracks()[0].applyConstraints(pedido).catch((e: Error) => console.warn("Luz:", e.message));
  }

  private async abrirCamara(): Promise<MediaStream> {
    if (!navigator.mediaDevices) throw new Error("sin cámara");
    // 4:3 usa el sensor completo: más alto de imagen, más lugar para las manos.
    const base = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } };
    if (this.ajustes.camara) {
      try {
        return await navigator.mediaDevices.getUserMedia({ video: { ...base, deviceId: { exact: this.ajustes.camara } } });
      } catch (e) {
        if ((e as Error).name === "NotAllowedError") throw e;
      }
    }
    return navigator.mediaDevices.getUserMedia({ video: { ...base, facingMode: { ideal: "environment" } } });
  }

  private cargarDetector(): Promise<void> {
    if (this.listo) return Promise.resolve();
    this.trabajador?.terminate();
    return new Promise((resolver, rechazar) => {
      const w = new Worker("trabajador.js");
      this.trabajador = w;
      w.onerror = (e) => rechazar(new Error(e.message || "el detector no arrancó"));
      w.onmessage = (e: MessageEvent<Aviso>) => {
        const a = e.data;
        if (a.tipo === "listo") {
          this.listo = true;
          resolver();
        } else if (a.tipo === "error") rechazar(new Error(a.mensaje));
        else {
          this.brillo += (a.brillo - this.brillo) * 0.2;
          this.recibir(a.manos);
        }
      };
      w.postMessage({ base: new URL(".", location.href).href, cpu: new URLSearchParams(location.search).has("cpu") });
    });
  }

  detener(): void {
    this.vuelta++;
    this.flujo?.getTracks().forEach((p) => p.stop());
    this.flujo = null;
    this.video.srcObject = null;
    this.estado = "apagado";
    this.manos.forEach((m) => m.perder());
  }

  private mirar(vuelta: number): void {
    const alLlegar = (ahora: number, meta?: VideoFrameCallbackMetadata) => {
      if (vuelta !== this.vuelta) return;
      this.video.requestVideoFrameCallback(alLlegar);
      if (this.ocupado || !this.video.videoWidth) return;
      this.ocupado = true;
      // La foto se sacó hace un rato; la mano va donde miraba la cabeza en ese momento.
      // Si el teléfono informa cuándo llegó al sistema se parte de ahí, que es más parejo (55 ms es lo que suele tardar).
      const t = meta?.captureTime && ahora - meta.captureTime < 400 ? meta.captureTime + 55 : ahora;
      const sacada = t - this.ajustes.retrasoCamara;
      createImageBitmap(this.video).then(
        (foto) => {
          this.pendiente = { t, sacada, q: this.cabeza.en(sacada, new Quaternion()), ancho: foto.width, alto: foto.height };
          this.trabajador!.postMessage({ foto, t: ahora }, [foto]);
        },
        () => (this.ocupado = false),
      );
    };
    this.ocupado = false;
    this.video.requestVideoFrameCallback(alLlegar);
  }

  private ultimaFoto = 0;
  private recibir(todas: ManoDetectada[]): void {
    const p = this.pendiente;
    this.ocupado = false;
    if (!p || this.estado !== "listo") return;
    this.ritmo += (1000 / Math.max(1, p.t - this.ultimaFoto) - this.ritmo) * 0.1;
    this.ultimaFoto = p.t;
    const detectadas = sinRepetidas(todas.filter((d) => esMano(d.mundo))).flatMap((d) => this.juzgar(d, p) ?? []);
    const lugares = asignarManos(
      detectadas.map((d) => ({ lado: d.derecha ? "derecha" : "izquierda", x: d.imagen[MEDIO_BASE].x, y: d.imagen[MEDIO_BASE].y })),
      this.manos.map((m) => m.centroFoto),
    );
    // Si entró con la etiqueta equivocada y el detector insiste en que es la otra, se corrige.
    for (const lugar of [0, 1] as const) {
      const i = lugares[lugar];
      const mano = this.manos[lugar];
      if (i < 0) continue;
      mano.dudaLado = detectadas[i].derecha === (lugar === 1) ? 0 : mano.dudaLado + 1;
      const otro = (1 - lugar) as 0 | 1;
      if (mano.dudaLado > 4 && lugares[otro] < 0 && !mano.apretando) {
        this.manos[otro].tomarDe(mano);
        lugares[otro] = i;
        lugares[lugar] = -1;
        break;
      }
    }
    lugares.forEach((i, lugar) => {
      if (i < 0) return;
      const { juicio, derecha } = detectadas[i];
      const mano = this.manos[lugar];
      mano.evidencia = acotarEvidencia(mano.evidencia * 0.96 + (juicio ? 0.35 * juicio.derecha * Math.min(1, 1.5 * Math.abs(juicio.palma)) : 0) + (derecha ? 0.25 : -0.25));
      mano.recibir(detectadas[i], p, this.ajustes, this.desfase);
    });
    this.escucha?.(lugares.flatMap((i, lugar) => (i >= 0 ? [{ lado: lugar as 0 | 1, dato: detectadas[i] }] : [])), p);
  }

  /**
   * Arregla lo que el detector confundió (qué mano es, palma por dorso, dedos al revés) con lo que opina la red
   * propia y lo que ya se sabía de esa mano. Devuelve null si no es una mano.
   */
  private juzgar(d: ManoDetectada, foto: Captura): ManoDetectada | null {
    if (!d.juicio) return d;
    const c = d.imagen[MEDIO_BASE];
    let previa: Mano | null = null, cerca = 0.18;
    for (const m of this.manos) {
      const e = m.centroFoto ? Math.hypot(m.centroFoto.x - c.x, m.centroFoto.y - c.y) : 1;
      if (e < cerca) [previa, cerca] = [m, e];
    }
    // A una mano que ya se venía siguiendo se le perdona una foto mala.
    if (d.juicio.mano < (previa ? -2.5 : -1)) return null;
    // Con el visor puesto, la derecha casi siempre está a la derecha.
    const lugar = this.desfase.z ? (c.x - 0.5) * 1.6 : 0;
    const giro = giroPalma(d.imagen, foto.ancho, foto.alto);
    const sigue = !!previa && previa.giro * giro > 0;
    const palma = previa && sigue ? previa.palmaVista + (d.juicio.palma - previa.palmaVista) * 0.4 : d.juicio.palma;
    const v = decidir(d.derecha, giro, { ...d.juicio, palma }, (previa?.evidencia ?? 0) + lugar, previa?.costumbre);
    if (previa) [previa.palmaVista, previa.giro, previa.costumbre] = [palma, giro, acostumbrar(previa.costumbre, v.volteada)];
    let { imagen, mundo } = d;
    if (v.volteada) {
      imagen = desvoltear(imagen, foto.ancho, foto.alto);
      mundo = desvoltear(mundo);
    }
    // Cambiar de mano o cambiar los dedos invierte la profundidad; si pasan las dos cosas se compensan.
    if (v.volteada !== (v.derecha !== d.derecha)) mundo = darVueltaProfundidad(mundo);
    return { ...d, imagen, mundo, derecha: v.derecha, reparada: v.volteada };
  }

  actualizar(dt: number, ahora: number): void {
    for (const m of this.manos) m.actualizar(dt, ahora);
  }
}

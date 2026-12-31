import { Quaternion, Vector3 } from "three";
import { FiltroEuro } from "../nucleo/filtro.ts";
import type { Cabeza } from "../nucleo/cabeza.ts";
import type { Ajustes } from "../nucleo/ajustes.ts";
import { apertura, asignarManos, INDICE, INDICE_BASE, MEDIO_BASE, MUNECA, pellizca, PULGAR, ubicarMano } from "./geometria.ts";
import type { Aviso, ManoDetectada } from "./trabajador.ts";

const TOLERANCIA_MS = 260; // si la mano desaparece menos que esto, se la sigue mostrando donde estaba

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
  private readonly objetivo = Array.from({ length: 21 }, () => new Vector3());
  private readonly filtro = new FiltroEuro(63, 1.6, 9);
  private readonly crudo = new Float64Array(63);
  private readonly pinzaPrevia = new Vector3();
  private medidaPrevia = 0;
  private cerca = 1;

  constructor(lado: 0 | 1) {
    this.lado = lado;
  }

  recibir(d: ManoDetectada, origen: Vector3, q: Quaternion, t: number, foto: { ancho: number; alto: number }, a: Ajustes): void {
    const lugar = ubicarMano(d.imagen, d.mundo, foto.ancho, foto.alto, (a.campoCamara * Math.PI) / 180);
    if (!lugar) return;
    const nueva = !this.visible;
    const v = new Vector3();
    d.mundo.forEach((p, i) => {
      // Cámara: x derecha, y abajo, z adelante. Escena: x derecha, y arriba, z atrás.
      v.set(p.x + lugar.x, -(p.y + lugar.y), -(p.z + lugar.z)).applyQuaternion(q).add(origen);
      v.toArray(this.crudo, i * 3);
    });
    const dt = (t - this.medidaPrevia) / 1000;
    if (nueva) this.filtro.reiniciar();
    const f = this.filtro.aplicar(this.crudo, dt);
    this.objetivo.forEach((o, i) => o.fromArray(f, i * 3));
    v.addVectors(this.objetivo[PULGAR], this.objetivo[INDICE]).multiplyScalar(0.5);
    if (nueva) {
      this.velocidad.set(0, 0, 0);
      this.puntos.forEach((p, i) => p.copy(this.objetivo[i]));
    } else if (dt > 0.001) {
      this.velocidad.lerp(v.clone().sub(this.pinzaPrevia).divideScalar(dt), 0.6);
    }
    this.pinzaPrevia.copy(v);
    this.medidaPrevia = t;
    this.ultimaVez = t;
    this.visible = true;
    this.cerca = apertura(d.mundo);
    this.apretando = pellizca(this.cerca, this.apretando, a.sensibilidad);
    this.centroFoto = { x: d.imagen[MEDIO_BASE].x, y: d.imagen[MEDIO_BASE].y };
  }

  actualizar(dt: number, ahora: number): void {
    if (this.visible && ahora - this.ultimaVez > TOLERANCIA_MS) this.perder();
    if (!this.visible) return;
    // Entre foto y foto (~30 por segundo) se interpola para que se mueva a 60.
    const k = 1 - Math.exp(-dt * 32);
    this.puntos.forEach((p, i) => p.lerp(this.objetivo[i], k));
    this.pinza.addVectors(this.puntos[PULGAR], this.puntos[INDICE]).multiplyScalar(0.5);
    this.cierre += (Math.min(1, Math.max(0, (0.95 - this.cerca) / 0.6)) - this.cierre) * k;
  }

  perder(): void {
    this.visible = false;
    this.apretando = false;
    this.centroFoto = null;
    this.velocidad.set(0, 0, 0);
  }

  /** Hacia dónde "sale" la mano: de la muñeca a los nudillos. */
  direccion(salida: Vector3): Vector3 {
    return salida.addVectors(this.puntos[MEDIO_BASE], this.puntos[INDICE_BASE]).multiplyScalar(0.5).sub(this.puntos[MUNECA]).normalize();
  }
}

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
  private pendiente: { t: number; q: Quaternion; ancho: number; alto: number } | null = null;
  private flujo: MediaStream | null = null;
  private vuelta = 0;
  private readonly cabeza: Cabeza;
  private readonly ajustes: Ajustes;
  private readonly origen: Vector3;

  constructor(cabeza: Cabeza, ajustes: Ajustes, origen: Vector3) {
    this.cabeza = cabeza;
    this.ajustes = ajustes;
    this.origen = origen;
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
        else this.recibir(a.manos);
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
      const captura = meta?.captureTime && ahora - meta.captureTime < 400 ? meta.captureTime - 15 : ahora - this.ajustes.retrasoCamara;
      createImageBitmap(this.video).then(
        (foto) => {
          this.pendiente = { t: ahora, q: this.cabeza.en(captura, new Quaternion()), ancho: foto.width, alto: foto.height };
          this.trabajador!.postMessage({ foto, t: ahora }, [foto]);
        },
        () => (this.ocupado = false),
      );
    };
    this.ocupado = false;
    this.video.requestVideoFrameCallback(alLlegar);
  }

  private ultimaFoto = 0;
  private recibir(detectadas: ManoDetectada[]): void {
    const p = this.pendiente;
    this.ocupado = false;
    if (!p || this.estado !== "listo") return;
    this.ritmo += (1000 / Math.max(1, p.t - this.ultimaFoto) - this.ritmo) * 0.1;
    this.ultimaFoto = p.t;
    const lugares = asignarManos(
      detectadas.map((d) => ({ lado: d.derecha ? "derecha" : "izquierda", x: d.imagen[MEDIO_BASE].x, y: d.imagen[MEDIO_BASE].y })),
      this.manos.map((m) => m.centroFoto),
    );
    lugares.forEach((i, lugar) => {
      if (i >= 0) this.manos[lugar].recibir(detectadas[i], this.origen, p.q, p.t, p, this.ajustes);
    });
  }

  actualizar(dt: number, ahora: number): void {
    for (const m of this.manos) m.actualizar(dt, ahora);
  }
}

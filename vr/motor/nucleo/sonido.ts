import type { Object3D, Vector3 } from "three";
import { Vector3 as V3 } from "three";

/** Todos los sonidos se sintetizan en el momento: no hay archivos de audio. */
export class Sonido {
  readonly ctx = new AudioContext({ latencyHint: "interactive" });
  readonly salida: GainNode;
  private readonly ruidoBlanco: AudioBuffer;
  private ultimoRoce = 0;

  constructor() {
    const limite = this.ctx.createDynamicsCompressor();
    this.salida = this.ctx.createGain();
    this.salida.connect(limite).connect(this.ctx.destination);
    this.ruidoBlanco = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const datos = this.ruidoBlanco.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
  }

  volumen(v: number): void {
    this.salida.gain.value = v;
  }

  /** Reloj musical en segundos; sigue andando aunque el audio esté bloqueado. */
  ahora(): number {
    return this.ctx.state === "running" ? this.ctx.currentTime : performance.now() / 1000;
  }

  /** Orienta los "oídos" con la cabeza. */
  oyente(cabeza: Object3D): void {
    const l = this.ctx.listener;
    const p = cabeza.getWorldPosition(new V3());
    const f = new V3(0, 0, -1).transformDirection(cabeza.matrixWorld);
    const u = new V3(0, 1, 0).transformDirection(cabeza.matrixWorld);
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z;
      l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z;
    }
  }

  private destino(donde?: Vector3): AudioNode {
    if (!donde) return this.salida;
    const p = new PannerNode(this.ctx, { panningModel: "HRTF", distanceModel: "inverse", refDistance: 2.5, positionX: donde.x, positionY: donde.y, positionZ: donde.z });
    p.connect(this.salida);
    return p;
  }

  tono(o: { hz: number; a?: number; s?: number; vol?: number; tipo?: OscillatorType; t?: number; donde?: Vector3; corte?: number }): void {
    if (this.ctx.state !== "running") return;
    const t = Math.max(this.ctx.currentTime, o.t ?? 0);
    const s = o.s ?? 0.12;
    const osc = new OscillatorNode(this.ctx, { type: o.tipo ?? "sine", frequency: o.hz });
    if (o.a) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.a), t + s);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.vol ?? 0.15, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + s);
    let nodo: AudioNode = osc;
    if (o.corte) nodo = nodo.connect(new BiquadFilterNode(this.ctx, { type: "lowpass", frequency: o.corte }));
    nodo.connect(g).connect(this.destino(o.donde));
    osc.start(t);
    osc.stop(t + s + 0.02);
  }

  ruido(o: { s?: number; vol?: number; hz?: number; a?: number; tipo?: BiquadFilterType; q?: number; t?: number; donde?: Vector3 }): void {
    if (this.ctx.state !== "running") return;
    const t = Math.max(this.ctx.currentTime, o.t ?? 0);
    const s = o.s ?? 0.15;
    const f = new BiquadFilterNode(this.ctx, { type: o.tipo ?? "bandpass", frequency: o.hz ?? 1200, Q: o.q ?? 0.8 });
    if (o.a) f.frequency.exponentialRampToValueAtTime(o.a, t + s);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(o.vol ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + s);
    const n = new AudioBufferSourceNode(this.ctx, { buffer: this.ruidoBlanco });
    n.connect(f).connect(g).connect(this.destino(o.donde));
    n.start(t, Math.random() * 0.5, s + 0.02);
  }

  /** Sonido continuo (viento) cuyo volumen y tono se manejan en vivo. */
  viento(): { fuerza: (v: number) => void; parar: () => void } {
    const n = new AudioBufferSourceNode(this.ctx, { buffer: this.ruidoBlanco, loop: true });
    const f = new BiquadFilterNode(this.ctx, { type: "bandpass", frequency: 300, Q: 0.6 });
    const g = new GainNode(this.ctx, { gain: 0 });
    n.connect(f).connect(g).connect(this.salida);
    n.start();
    return {
      fuerza: (v) => {
        g.gain.setTargetAtTime(v * 0.5, this.ctx.currentTime, 0.12);
        f.frequency.setTargetAtTime(250 + v * 1100, this.ctx.currentTime, 0.12);
      },
      parar: () => {
        g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
        n.stop(this.ctx.currentTime + 0.6);
      },
    };
  }

  roce(): void {
    if (this.ahora() - this.ultimoRoce < 0.05) return;
    this.ultimoRoce = this.ahora();
    this.tono({ hz: 1900, s: 0.025, vol: 0.035 });
  }
  clic(): void {
    this.tono({ hz: 620, a: 980, s: 0.07, vol: 0.16, tipo: "triangle" });
  }
  acierto(donde?: Vector3): void {
    this.tono({ hz: 660, s: 0.14, vol: 0.2, tipo: "triangle", donde });
    this.tono({ hz: 990, s: 0.2, vol: 0.18, tipo: "triangle", t: this.ctx.currentTime + 0.07, donde });
  }
  error(donde?: Vector3): void {
    this.tono({ hz: 180, a: 90, s: 0.25, vol: 0.25, tipo: "sawtooth", corte: 700, donde });
  }
  explosion(donde?: Vector3): void {
    this.ruido({ s: 0.45, vol: 0.6, hz: 1400, a: 90, tipo: "lowpass", donde });
    this.tono({ hz: 160, a: 40, s: 0.35, vol: 0.35, donde });
  }
  laser(donde?: Vector3): void {
    this.tono({ hz: 1500, a: 240, s: 0.14, vol: 0.12, tipo: "sawtooth", corte: 3000, donde });
  }
}

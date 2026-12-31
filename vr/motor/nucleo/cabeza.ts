import { Euler, MathUtils, Quaternion, Vector3 } from "three";

const AJUSTE_PANTALLA = new Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2); // la cámara mira por la espalda del teléfono
const EJE_Z = new Vector3(0, 0, 1);
const EJE_Y = new Vector3(0, 1, 0);
const HISTORIA = 64;

/** Pasa los ángulos del giroscopio (grados) a la orientación de la cabeza, según cómo esté girada la pantalla. */
export function orientacion(alfa: number, beta: number, gama: number, pantalla: number, salida: Quaternion): Quaternion {
  const euler = new Euler(MathUtils.degToRad(beta), MathUtils.degToRad(alfa), -MathUtils.degToRad(gama), "YXZ");
  return salida
    .setFromEuler(euler)
    .multiply(AJUSTE_PANTALLA)
    .multiply(new Quaternion().setFromAxisAngle(EJE_Z, -MathUtils.degToRad(pantalla)));
}

/** Giro horizontal de una orientación. Sirve también si se está mirando muy arriba o muy abajo. */
export function rumbo(q: Quaternion): number {
  const f = new Vector3(0, 0, -1).applyQuaternion(q);
  if (Math.abs(f.y) > 0.9) f.copy(new Vector3(0, f.y > 0 ? -1 : 1, 0).applyQuaternion(q));
  return Math.atan2(-f.x, -f.z);
}

/** Orientación de la cabeza, con historia para saber hacia dónde miraba cuando se sacó cada foto de la cámara. */
export class Cabeza {
  readonly q = new Quaternion();
  conSensor = false;
  private readonly cruda = new Quaternion();
  private readonly suave = new Quaternion();
  private readonly giro = new Quaternion();
  private readonly historia = Array.from({ length: HISTORIA }, () => ({ t: -1, q: new Quaternion() }));
  private indice = 0;
  // Sin giroscopio (PC), se mira arrastrando.
  private manualX = 0;
  private manualY = 0;

  iniciar(): void {
    window.addEventListener("deviceorientation", (e) => {
      if (e.alpha == null || e.beta == null || e.gamma == null) return;
      orientacion(e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? 0, this.cruda);
      if (!this.conSensor) {
        this.conSensor = true;
        this.suave.copy(this.cruda);
        this.centrar();
      }
    });
  }

  arrastrar(dx: number, dy: number): void {
    if (this.conSensor) return;
    this.manualX += dx;
    this.manualY = MathUtils.clamp(this.manualY + dy, -1.5, 1.5);
  }

  centrar(): void {
    if (this.conSensor) this.giro.setFromAxisAngle(EJE_Y, -rumbo(this.cruda));
    else this.manualX = 0;
    for (const h of this.historia) h.t = -1;
  }

  actualizar(dt: number, ahora: number): void {
    if (this.conSensor) {
      // Suaviza el temblor del sensor con la cabeza quieta; en movimiento sigue al instante.
      const angulo = this.suave.angleTo(this.cruda);
      this.suave.slerp(this.cruda, Math.min(1, dt * (30 + angulo * 1500)));
      this.q.multiplyQuaternions(this.giro, this.suave);
    } else {
      this.q.setFromEuler(new Euler(this.manualY, this.manualX, 0, "YXZ"));
    }
    this.indice = (this.indice + 1) % HISTORIA;
    this.historia[this.indice].t = ahora;
    this.historia[this.indice].q.copy(this.q);
  }

  /** Orientación que tenía la cabeza en el instante `t`. */
  en(t: number, salida: Quaternion): Quaternion {
    let despues = this.historia[this.indice];
    if (despues.t <= t) return salida.copy(this.q);
    for (let i = 1; i < HISTORIA; i++) {
      const antes = this.historia[(this.indice - i + HISTORIA) % HISTORIA];
      if (antes.t < 0) break;
      if (antes.t <= t) return salida.slerpQuaternions(antes.q, despues.q, (t - antes.t) / (despues.t - antes.t || 1));
      despues = antes;
    }
    return salida.copy(despues.q);
  }
}

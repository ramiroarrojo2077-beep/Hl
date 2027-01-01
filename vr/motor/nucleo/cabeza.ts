import { Euler, MathUtils, Quaternion, Vector3 } from "three";

const AJUSTE_PANTALLA = new Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2); // la cámara mira por la espalda del teléfono
const EJE_Z = new Vector3(0, 0, 1);
const EJE_Y = new Vector3(0, 1, 0);
const EJE_X = new Vector3(1, 0, 0);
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

/** Cuánto mira hacia arriba (positivo) o hacia abajo, en radianes. */
export const inclinacion = (q: Quaternion): number => Math.asin(MathUtils.clamp(new Vector3(0, 0, -1).applyQuaternion(q).y, -1, 1));

export const ALTURA = 1.6;
const CUELLO = new Vector3(0, ALTURA - 0.075, 0.08);
/** Los ojos están adelante del cuello: al girar la cabeza se trasladan un poco, y eso da sensación de volumen. */
export const posicionOjos = (q: Quaternion, salida: Vector3): Vector3 => salida.set(0, 0.075, -0.08).applyQuaternion(q).add(CUELLO);

/** Orientación de la cabeza, con historia para saber hacia dónde miraba cuando se sacó cada foto de la cámara. */
export class Cabeza {
  readonly q = new Quaternion();
  conSensor = false;
  private readonly cruda = new Quaternion();
  private readonly suave = new Quaternion();
  private readonly giro = new Quaternion();
  private readonly extra = new Quaternion();
  private readonly historia = Array.from({ length: HISTORIA }, () => ({ t: -1, q: new Quaternion() }));
  private indice = 0;
  /** Falso: el celular puede estar quieto o acostado y se mira arrastrando el dedo. */
  seguir = true;
  // Lo que se giró arrastrando. Con giroscopio se suma a lo que marca el sensor.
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

  private get usaSensor(): boolean {
    return this.conSensor && this.seguir;
  }

  arrastrar(dx: number, dy: number): void {
    this.manualX += dx;
    this.manualY = MathUtils.clamp(this.manualY + dy, -1.5, 1.5);
  }

  /**
   * Lo que se tiene enfrente pasa a ser el centro. Con el celular en la mano también se descuenta la
   * inclinación: se sostiene apuntando un poco al piso, y así el menú queda derecho.
   */
  centrar(conInclinacion = false): void {
    this.manualX = this.manualY = 0;
    if (this.usaSensor) {
      this.giro.setFromAxisAngle(EJE_Y, -rumbo(this.cruda));
      if (conInclinacion) this.manualY = -inclinacion(this.cruda);
    }
    for (const h of this.historia) h.t = -1;
  }

  /** Cambia entre mirar moviendo el celular o con el dedo, sin que salte la vista. */
  alternar(): void {
    const x = rumbo(this.q);
    const y = inclinacion(this.q);
    this.seguir = !this.seguir;
    if (this.usaSensor) {
      this.centrar(true);
      this.manualX = x;
    } else {
      this.manualX = x;
      this.manualY = y;
    }
  }

  actualizar(dt: number, ahora: number): void {
    if (this.usaSensor) {
      // Suaviza el temblor del sensor con la cabeza quieta; en movimiento sigue al instante.
      const angulo = this.suave.angleTo(this.cruda);
      this.suave.slerp(this.cruda, Math.min(1, dt * (30 + angulo * 1500)));
      this.q.setFromAxisAngle(EJE_Y, this.manualX).multiply(this.giro).multiply(this.suave);
      if (this.manualY) this.q.multiply(this.extra.setFromAxisAngle(EJE_X, this.manualY));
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

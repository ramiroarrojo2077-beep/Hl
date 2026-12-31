import { Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, OctahedronGeometry, Vector3 } from "three";
import type { Nucleo } from "../nucleo/nucleo.ts";
import { COLOR, Panel, TITULO } from "../ui/panel.ts";

/** Chispas de explosiones y cortes: un solo dibujo para todas. */
export class Chispas {
  readonly malla = new InstancedMesh(new OctahedronGeometry(1), new MeshBasicMaterial({ toneMapped: false }), 260);
  private readonly items = Array.from({ length: 260 }, () => ({ p: new Vector3(), v: new Vector3(), vida: 0, total: 1, r: 0.02 }));
  private proxima = 0;
  private readonly m = new Matrix4();
  private readonly gravedad: number;

  constructor(gravedad = 5) {
    this.gravedad = gravedad;
    this.malla.frustumCulled = false;
    const nada = new Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < 260; i++) {
      this.malla.setMatrixAt(i, nada);
      this.malla.setColorAt(i, new Color());
    }
  }

  lanzar(donde: Vector3, color: string, cuantas: number, fuerza = 2.5, r = 0.025): void {
    const c = new Color(color);
    for (let k = 0; k < cuantas; k++) {
      const i = this.proxima++ % this.items.length;
      const x = this.items[i];
      x.p.copy(donde);
      x.v.randomDirection().multiplyScalar(fuerza * (0.4 + Math.random()));
      x.vida = x.total = 0.35 + Math.random() * 0.45;
      x.r = r * (0.5 + Math.random());
      this.malla.setColorAt(i, c);
    }
    this.malla.instanceColor!.needsUpdate = true;
  }

  actualizar(dt: number): void {
    this.items.forEach((x, i) => {
      if (x.vida <= 0) return;
      x.vida -= dt;
      x.v.y -= this.gravedad * dt;
      x.p.addScaledVector(x.v, dt);
      const s = Math.max(0, x.vida / x.total) * x.r;
      this.malla.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(x.p));
    });
    this.malla.instanceMatrix.needsUpdate = true;
  }

  soltar(): void {
    this.malla.geometry.dispose();
    this.malla.dispose();
  }
}

/** Cartel de inicio y de resultado que comparten los juegos. */
export class Cartel {
  readonly panel: Panel;
  private titulo = "";
  private detalle = "";
  private boton = "";
  private alSeguir: () => void = () => {};
  private readonly n: Nucleo;

  constructor(n: Nucleo, padre: Group) {
    this.n = n;
    this.panel = new Panel(900, 560, 1.35, (g) => {
      g.fondo();
      g.texto(this.titulo, g.w / 2, 128, { px: 82, peso: 700, familia: TITULO, alinear: "center" });
      g.texto(this.detalle, g.w / 2, 206, { px: 36, alinear: "center", ancho: g.w - 110, maximo: 4, color: COLOR.suave });
      g.boton("seguir", 60, 410, 480, 106, { texto: this.boton, px: 42, color: COLOR.ambar, accion: () => { this.panel.malla.visible = false; this.alSeguir(); } });
      g.boton("salir", 560, 410, 280, 106, { texto: "Menú", px: 38, accion: () => this.n.ir("inicio") });
    });
    this.panel.ubicar(0, 1.6, -1.8, 0, 1.6, 0);
    this.panel.malla.renderOrder = 12;
    n.interfaz.agregar(padre, this.panel);
  }

  get abierto(): boolean {
    return this.panel.malla.visible;
  }

  mostrar(titulo: string, detalle: string, boton: string, alSeguir: () => void): void {
    Object.assign(this, { titulo, detalle, boton, alSeguir });
    this.panel.malla.visible = true;
    this.panel.ensuciar();
  }
}

/** Guarda el puntaje si es récord y arma el texto de resultado. */
export function anotar(n: Nucleo, juego: string, puntos: number): string {
  const antes = n.ajustes.records[juego] ?? 0;
  if (puntos <= antes) return `Tu récord es ${antes}.`;
  n.ajustes.records[juego] = puntos;
  n.guardar();
  return antes ? `¡Nuevo récord! Antes era ${antes}.` : "Primer récord anotado.";
}

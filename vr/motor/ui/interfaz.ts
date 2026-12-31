import { Group, Mesh, MeshBasicMaterial, Quaternion, Raycaster, RingGeometry, CircleGeometry, Vector3, type Object3D, type Scene } from "three";
import type { Mano } from "../manos/rastreador.ts";
import type { Sonido } from "../nucleo/sonido.ts";
import { COLOR, type Panel, type Zona } from "./panel.ts";

const MARGEN_SOLTAR = 45; // px de tolerancia: al abrir los dedos el cursor siempre se corre un poco

/** Algo con lo que se apunta: cada mano, la mirada o el mouse/dedo en modo sin visor. */
export class Puntero {
  readonly tipo: "mano" | "mirada" | "raton";
  readonly mano: Mano | null;
  activo = false;
  readonly origen = new Vector3();
  readonly dir = new Vector3(0, 0, -1);
  apretado = false;
  /** Verdadero solo en el cuadro en que se apretó o soltó. */
  inicio = false;
  fin = false;
  cierre = 0;
  panel: Panel | null = null;
  zona: Zona | null = null;
  readonly punto = new Vector3();
  distancia = 0;
  /** Progreso del clic por mirada fija, 0 a 1. */
  espera = 0;
  private antes = false;
  // Lo que se apretó, para saber dónde termina.
  readonly ancla = { x: 0, y: 0 };
  tomada: { panel: Panel; zona: Zona; x: number; y: number } | null = null;
  bloqueada = "";
  readonly cursor = new Group();
  private readonly aro: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly centro: Mesh<CircleGeometry, MeshBasicMaterial>;
  private readonly progreso: Mesh<RingGeometry, MeshBasicMaterial>;
  private pasoProgreso = -1;

  constructor(tipo: Puntero["tipo"], mano: Mano | null, escena: Scene) {
    this.tipo = tipo;
    this.mano = mano;
    const material = (color: string, opacity: number) => new MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false });
    this.aro = new Mesh(new RingGeometry(0.0095, 0.0125, 32), material(COLOR.crema, 0.95));
    this.centro = new Mesh(new CircleGeometry(0.004, 20), material(COLOR.ambar, 1));
    this.progreso = new Mesh(new RingGeometry(0.0135, 0.0185, 40, 1, Math.PI / 2, 0.001), material(COLOR.ambar, 1));
    this.cursor.add(this.aro, this.centro, this.progreso);
    this.cursor.traverse((o) => (o.renderOrder = 50));
    this.cursor.visible = false;
    escena.add(this.cursor);
  }

  marcarBordes(): void {
    this.inicio = this.apretado && !this.antes;
    this.fin = !this.apretado && this.antes;
    this.antes = this.apretado;
  }

  dibujar(cabeza: Quaternion, mostrar: boolean): void {
    this.cursor.visible = this.activo && mostrar && this.tipo !== "raton";
    if (!this.cursor.visible) return;
    this.cursor.position.copy(this.punto).addScaledVector(this.dir, -0.01);
    this.cursor.quaternion.copy(cabeza);
    this.cursor.scale.setScalar(this.distancia); // mismo tamaño aparente a cualquier distancia
    const s = this.tipo === "mano" ? 1.5 - this.cierre * 0.75 : 0.8;
    this.aro.scale.setScalar(s);
    this.aro.material.color.set(this.apretado ? COLOR.ambar : COLOR.crema);
    this.centro.visible = this.tipo === "mirada" || this.cierre > 0.5;
    const paso = Math.round(this.espera * 24);
    this.progreso.visible = paso > 0;
    if (paso !== this.pasoProgreso && paso > 0) {
      this.progreso.geometry.dispose();
      this.progreso.geometry = new RingGeometry(0.0135, 0.0185, 40, 1, Math.PI / 2, -(paso / 24) * Math.PI * 2);
      this.progreso.material.side = 2;
    }
    this.pasoProgreso = paso;
  }
}

export class Interfaz {
  readonly paneles = new Set<Panel>();
  /** A qué distancia se dibuja el cursor cuando no toca ningún panel. */
  distanciaLibre = 4;
  mostrarCursores = true;
  private readonly rayo = new Raycaster();
  private readonly sonido: Sonido;

  constructor(sonido: Sonido) {
    this.sonido = sonido;
  }

  agregar(padre: Object3D, ...paneles: Panel[]): void {
    for (const p of paneles) {
      padre.add(p.malla);
      this.paneles.add(p);
    }
  }

  quitar(...paneles: Panel[]): void {
    for (const p of paneles) {
      p.malla.removeFromParent();
      this.paneles.delete(p);
      p.soltar();
    }
  }

  actualizar(punteros: readonly Puntero[], dt: number, esperaMirada: number): void {
    const visibles = [...this.paneles].filter((p) => p.visible);
    const sobre = new Map<Panel, Set<string>>();
    const apretadas = new Map<Panel, Set<string>>();
    const anotar = (m: Map<Panel, Set<string>>, p: Panel, id: string) => {
      if (!m.has(p)) m.set(p, new Set());
      m.get(p)!.add(id);
    };
    for (const p of visibles) p.refrescar();

    for (const pt of punteros) {
      if (!pt.activo) {
        if (pt.tomada) this.terminar(pt, 3);
        pt.panel = pt.zona = null;
        pt.espera = 0;
        continue;
      }
      const { x, y } = this.apuntar(pt, visibles);
      const zona = pt.panel?.zonaEn(x, y) ?? null;
      if (zona && zona.id !== pt.zona?.id && !zona.toque && !pt.tomada) this.sonido.roce();
      if (zona?.id !== pt.zona?.id) pt.bloqueada = "";
      pt.zona = zona;

      if (pt.inicio && zona && pt.panel) {
        pt.tomada = { panel: pt.panel, zona, x, y };
        if (zona.tecla) {
          this.sonido.clic();
          zona.accion?.();
        }
        zona.toque?.({ fase: 0, x, y });
      } else if (pt.tomada && pt.apretado && pt.panel === pt.tomada.panel) {
        if (Math.hypot(x - pt.tomada.x, y - pt.tomada.y) > 2) {
          pt.tomada.x = x;
          pt.tomada.y = y;
          pt.tomada.zona.toque?.({ fase: 1, x, y });
        }
      } else if (pt.tomada && pt.fin) {
        this.terminar(pt, 2);
      }

      // Clic por mirada fija
      // Sobre una página hay que clavar la vista en un punto: leer o recorrer no hace clic.
      if (pt.tipo === "mirada" && zona?.toque) {
        const corrido = Math.hypot(x - pt.ancla.x, y - pt.ancla.y);
        if (corrido > (pt.bloqueada ? 90 : 26)) {
          pt.ancla.x = x;
          pt.ancla.y = y;
          pt.espera = -0.25;
          pt.bloqueada = "";
        }
      }
      if (pt.tipo === "mirada" && zona && pt.panel && !pt.apretado && pt.bloqueada !== zona.id) {
        pt.espera += dt / (zona.toque ? esperaMirada * 1.8 : esperaMirada);
        if (pt.espera >= 1) {
          pt.espera = zona.tecla ? -0.6 : 0; // las teclas se repiten (ll, rr) pero con una pausa
          if (!zona.tecla) pt.bloqueada = zona.id;
          this.sonido.clic();
          zona.toque?.({ fase: 0, x, y });
          zona.toque?.({ fase: 2, x, y });
          zona.accion?.();
        }
      } else if (pt.bloqueada || !zona || pt.apretado) pt.espera = 0;

      if (zona && pt.panel) anotar(sobre, pt.panel, zona.id);
      if (pt.tomada) anotar(apretadas, pt.tomada.panel, pt.tomada.zona.id);
    }

    for (const p of this.paneles) {
      if (this.sincronizar(p.sobre, sobre.get(p)) || this.sincronizar(p.apretadas, apretadas.get(p))) p.ensuciar();
    }
  }

  private terminar(pt: Puntero, fase: 2 | 3): void {
    const { panel, zona, x, y } = pt.tomada!;
    pt.tomada = null;
    zona.toque?.({ fase, x, y });
    if (fase === 3 || zona.tecla || !zona.accion) return;
    const dentro = pt.panel === panel && this.ultimo.x >= zona.x - MARGEN_SOLTAR && this.ultimo.x <= zona.x + zona.w + MARGEN_SOLTAR && this.ultimo.y >= zona.y - MARGEN_SOLTAR && this.ultimo.y <= zona.y + zona.h + MARGEN_SOLTAR;
    if (!dentro) return;
    this.sonido.clic();
    zona.accion();
  }

  private readonly ultimo = { x: 0, y: 0 };
  private apuntar(pt: Puntero, visibles: Panel[]): { x: number; y: number } {
    this.rayo.set(pt.origen, pt.dir);
    const golpe = this.rayo.intersectObjects(visibles.map((p) => p.malla), false)[0];
    if (golpe?.uv) {
      pt.panel = golpe.object.userData.panel as Panel;
      pt.punto.copy(golpe.point);
      pt.distancia = golpe.distance;
      this.ultimo.x = golpe.uv.x * pt.panel.px;
      this.ultimo.y = (1 - golpe.uv.y) * pt.panel.py;
    } else {
      pt.panel = null;
      pt.distancia = this.distanciaLibre;
      pt.punto.copy(pt.origen).addScaledVector(pt.dir, this.distanciaLibre);
    }
    return this.ultimo;
  }

  /** Copia `nuevo` en `actual`; devuelve si cambió. */
  private sincronizar(actual: Set<string>, nuevo: Set<string> | undefined): boolean {
    const n = nuevo ?? new Set<string>();
    if (actual.size === n.size && [...actual].every((x) => n.has(x))) return false;
    actual.clear();
    n.forEach((x) => actual.add(x));
    return true;
  }
}

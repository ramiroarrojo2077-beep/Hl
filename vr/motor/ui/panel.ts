import { BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial } from "three";

export const COLOR = {
  noche: "#0b1526", panel: "#101d33", elevado: "#1b2c49", borde: "#33496d", crema: "#f6efe2", suave: "#a9b8d0",
  ambar: "#ffb454", agua: "#5fd0c5", coral: "#ff6f5b", violeta: "#a99bff", verde: "#8fd66f",
} as const;
export const TITULO = "Bricolage, system-ui, sans-serif";
export const CUERPO = "Atkinson, system-ui, sans-serif";

export interface Toque {
  fase: 0 | 1 | 2 | 3; // apoya, mueve, levanta, cancela
  x: number;
  y: number;
}
export interface Zona {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accion?: () => void;
  /** Teclas: responden al apretar y se repiten si se las sigue mirando. */
  tecla?: boolean;
  /** Superficie táctil: recibe el movimiento completo. */
  toque?: (t: Toque) => void;
}

type Icono = (c: CanvasRenderingContext2D, s: number) => void;

/** Dibuja y a la vez registra las zonas que se pueden tocar. */
export class Pluma {
  readonly c: CanvasRenderingContext2D;
  readonly w: number;
  readonly h: number;
  readonly zonas: Zona[] = [];
  private readonly sobre: ReadonlySet<string>;
  private readonly apretadas: ReadonlySet<string>;

  constructor(c: CanvasRenderingContext2D, w: number, h: number, sobre: ReadonlySet<string>, apretadas: ReadonlySet<string>) {
    this.c = c;
    this.w = w;
    this.h = h;
    this.sobre = sobre;
    this.apretadas = apretadas;
  }

  caja(x: number, y: number, w: number, h: number, r: number, color: string, borde?: string, grosor = 3): void {
    const { c } = this;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = color;
    c.fill();
    if (borde) {
      c.strokeStyle = borde;
      c.lineWidth = grosor;
      c.stroke();
    }
  }

  fondo(color: string = COLOR.panel, radio = 44): void {
    this.c.clearRect(0, 0, this.w, this.h);
    this.caja(3, 3, this.w - 6, this.h - 6, radio, color, COLOR.borde);
  }

  fuente(px: number, peso = 500, familia: string = CUERPO): void {
    this.c.font = `${peso} ${px}px ${familia}`;
  }

  /** Corta el texto en renglones que entren en `ancho`; el último lleva "…" si sobra. */
  renglones(texto: string, ancho: number, maximo = 99): string[] {
    const { c } = this;
    const salida: string[] = [];
    for (const parrafo of texto.split("\n")) {
      let actual = "";
      for (const palabra of parrafo.split(" ")) {
        const prueba = actual ? `${actual} ${palabra}` : palabra;
        if (actual && c.measureText(prueba).width > ancho) {
          salida.push(actual);
          actual = palabra;
        } else actual = prueba;
      }
      salida.push(actual);
    }
    const sobra = salida.length > maximo;
    salida.length = Math.min(salida.length, maximo);
    return salida.map((r, i) => {
      const cortar = c.measureText(r).width > ancho || (sobra && i === maximo - 1);
      if (!cortar) return r;
      while (r && c.measureText(`${r}…`).width > ancho) r = r.slice(0, -1);
      return `${r.trimEnd()}…`;
    });
  }

  texto(
    t: string, x: number, y: number,
    o: { px?: number; peso?: number; familia?: string; color?: string; alinear?: CanvasTextAlign; ancho?: number; maximo?: number; interlineado?: number } = {},
  ): number {
    const px = o.px ?? 32;
    this.fuente(px, o.peso, o.familia);
    this.c.fillStyle = o.color ?? COLOR.crema;
    this.c.textAlign = o.alinear ?? "left";
    this.c.textBaseline = "alphabetic";
    const lineas = o.ancho ? this.renglones(t, o.ancho, o.maximo) : [t];
    const paso = px * (o.interlineado ?? 1.28);
    lineas.forEach((l, i) => this.c.fillText(l, x, y + i * paso));
    return y + lineas.length * paso;
  }

  estado(id: string): 0 | 1 | 2 {
    return this.apretadas.has(id) ? 2 : this.sobre.has(id) ? 1 : 0;
  }

  zona(z: Zona): 0 | 1 | 2 {
    this.zonas.push(z);
    return this.estado(z.id);
  }

  boton(
    id: string, x: number, y: number, w: number, h: number,
    o: { texto?: string; icono?: Icono; px?: number; color?: string; activo?: boolean; apagado?: boolean; tecla?: boolean; radio?: number; accion?: () => void },
  ): void {
    const e = o.apagado ? 0 : this.zona({ id, x, y, w, h, accion: o.accion, tecla: o.tecla });
    const fondo = o.activo ? COLOR.ambar : (o.color ?? COLOR.elevado);
    const tinta = o.activo || o.color ? COLOR.noche : o.apagado ? "#5d6f8d" : COLOR.crema;
    const m = e === 2 ? 4 : 0;
    this.caja(x + m, y + m, w - 2 * m, h - 2 * m, o.radio ?? Math.min(26, h / 3), fondo, e ? COLOR.crema : undefined, 6);
    const { c } = this;
    const px = o.px ?? 32;
    const s = Math.min(h * 0.5, px * 1.35);
    this.fuente(px, 650);
    const anchoTexto = o.texto ? c.measureText(o.texto).width : 0;
    let cx = x + w / 2;
    if (o.icono) {
      c.save();
      c.translate(o.texto ? cx - (anchoTexto + 14) / 2 : cx, y + h / 2);
      c.strokeStyle = c.fillStyle = tinta;
      c.lineWidth = s * 0.11;
      c.lineCap = c.lineJoin = "round";
      c.beginPath();
      o.icono(c, s);
      c.restore();
      cx += (s + 14) / 2;
    }
    if (o.texto) {
      c.fillStyle = tinta;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(o.texto, cx, y + h / 2 + px * 0.04);
    }
  }
}

/** Panel flotante, plano o curvado hacia quien mira. El origen es el centro del panel. */
export class Panel {
  readonly malla: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly px: number;
  readonly py: number;
  zonas: Zona[] = [];
  readonly sobre = new Set<string>();
  readonly apretadas = new Set<string>();
  /** Qué dibujar. Se llama solo cuando algo cambió. */
  pintar: (g: Pluma) => void;
  private sucio = true;
  private readonly lienzo = document.createElement("canvas");
  private readonly c: CanvasRenderingContext2D;
  private readonly textura: CanvasTexture;

  constructor(px: number, py: number, anchoM: number, pintar: (g: Pluma) => void, radioCurva = 0) {
    this.px = px;
    this.py = py;
    this.pintar = pintar;
    this.lienzo.width = px;
    this.lienzo.height = py;
    this.c = this.lienzo.getContext("2d")!;
    this.textura = new CanvasTexture(this.lienzo);
    this.textura.minFilter = LinearMipmapLinearFilter;
    this.textura.magFilter = LinearFilter;
    this.textura.anisotropy = 4;
    this.malla = new Mesh(geometriaCurva(anchoM, (anchoM * py) / px, radioCurva), new MeshBasicMaterial({ map: this.textura, transparent: true, toneMapped: false }));
    this.malla.renderOrder = 5;
    this.malla.userData.panel = this;
  }

  get visible(): boolean {
    for (let o: Mesh["parent"] = this.malla; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  ubicar(x: number, y: number, z: number, miraX = 0, miraY = 1.6, miraZ = 0): this {
    this.malla.position.set(x, y, z);
    this.malla.lookAt(miraX, miraY, miraZ);
    return this;
  }

  ensuciar(): void {
    this.sucio = true;
  }

  refrescar(): void {
    if (!this.sucio) return;
    this.sucio = false;
    const g = new Pluma(this.c, this.px, this.py, this.sobre, this.apretadas);
    this.c.setTransform(1, 0, 0, 1, 0, 0);
    this.pintar(g);
    this.zonas = g.zonas;
    this.textura.needsUpdate = true;
  }

  zonaEn(x: number, y: number, margen = 0): Zona | null {
    for (let i = this.zonas.length - 1; i >= 0; i--) {
      const z = this.zonas[i];
      if (x >= z.x - margen && x <= z.x + z.w + margen && y >= z.y - margen && y <= z.y + z.h + margen) return z;
    }
    return null;
  }

  soltar(): void {
    this.textura.dispose();
    this.malla.geometry.dispose();
    this.malla.material.dispose();
  }
}

/** Rectángulo doblado sobre un cilindro (radio 0 = plano). Al frente queda +z. */
export function geometriaCurva(ancho: number, alto: number, radio: number): BufferGeometry {
  const n = radio ? 28 : 1;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = radio ? ((u - 0.5) * ancho) / radio : 0;
    const x = radio ? Math.sin(a) * radio : (u - 0.5) * ancho;
    const z = radio ? (1 - Math.cos(a)) * radio : 0;
    pos.push(x, -alto / 2, z, x, alto / 2, z);
    uv.push(u, 0, u, 1);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

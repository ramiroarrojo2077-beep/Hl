import * as icono from "./iconos.ts";
import { COLOR, Panel, type Pluma } from "./panel.ts";

const LETRAS = ["1234567890", "qwertyuiop", "asdfghjklñ", "⇧zxcvbnm´⌫"];
const SIMBOLOS = ["1234567890", "@#$%&*-+()", "!\"':;/?¿¡=", "⇧_<>[]{}|⌫"];
const TILDES: Record<string, string> = { a: "á", e: "é", i: "í", o: "ó", u: "ú", A: "Á", E: "É", I: "Í", O: "Ó", U: "Ú" };

export type Tecla = { texto: string } | "borrar" | "enter" | "voz";

/** Teclado flotante en español. */
export class Teclado extends Panel {
  escuchando = false;
  conVoz: boolean;
  private mayus = false;
  private tilde = false;
  private simbolos = false;
  private readonly alTocar: (t: Tecla) => void;

  constructor(alTocar: (t: Tecla) => void, conVoz: boolean) {
    super(1180, 560, 1.12, (g) => this.dibujar(g));
    this.alTocar = alTocar;
    this.conVoz = conVoz;
  }

  private letra(k: string): void {
    if (k === "⇧") this.mayus = !this.mayus;
    else if (k === "⌫") {
      this.tilde = false;
      this.alTocar("borrar");
    } else if (k === "´" && !this.simbolos) this.tilde = !this.tilde;
    else {
      let t = this.mayus ? k.toUpperCase() : k;
      if (this.tilde) t = TILDES[t] ?? t;
      this.tilde = this.mayus = false;
      this.alTocar({ texto: t });
    }
    this.ensuciar();
  }

  private dibujar(g: Pluma): void {
    g.fondo(COLOR.noche);
    const m = 26;
    const s = 10;
    const w = (g.w - 2 * m + s) / 10;
    const h = (g.h - 2 * m + s) / 5;
    (this.simbolos ? SIMBOLOS : LETRAS).forEach((fila, j) => {
      [...fila].forEach((k, i) => {
        const especial = k === "⇧" || k === "⌫" || (k === "´" && !this.simbolos);
        g.boton(`t${j}-${i}`, m + i * w, m + j * h, w - s, h - s, {
          texto: k === "⇧" || k === "⌫" ? undefined : this.mayus ? k.toUpperCase() : k,
          icono: k === "⇧" ? icono.mayuscula : k === "⌫" ? icono.borrar : undefined,
          px: 46, radio: 18, tecla: true,
          activo: especial && ((k === "⇧" && this.mayus) || (k === "´" && this.tilde)),
          accion: () => this.letra(k),
        });
      });
    });
    const y = m + 4 * h;
    let x = m;
    const abajo = (id: string, partes: number, o: Parameters<Pluma["boton"]>[5]) => {
      g.boton(id, x, y, w * partes - s, h - s, { px: 36, radio: 18, tecla: true, ...o });
      x += w * partes;
    };
    abajo("simbolos", 1.5, { texto: this.simbolos ? "abc" : "?@#", accion: () => { this.simbolos = !this.simbolos; this.ensuciar(); } });
    if (this.conVoz) abajo("voz", 1.2, { icono: icono.microfono, activo: this.escuchando, accion: () => this.alTocar("voz") });
    abajo("coma", 0.9, { texto: ",", px: 46, accion: () => this.alTocar({ texto: "," }) });
    abajo("espacio", this.conVoz ? 3.3 : 4.5, { texto: this.escuchando ? "Te escucho…" : "espacio", accion: () => this.alTocar({ texto: " " }) });
    abajo("punto", 0.9, { texto: ".", px: 46, accion: () => this.alTocar({ texto: "." }) });
    abajo("enter", 2.2, { texto: "Ir", icono: icono.lupa, color: COLOR.agua, accion: () => this.alTocar("enter") });
  }
}

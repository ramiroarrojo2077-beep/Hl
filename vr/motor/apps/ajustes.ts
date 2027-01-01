import { Group } from "three";
import { acotar, POR_DEFECTO, type Ajustes, type Deslizable } from "../nucleo/ajustes.ts";
import type { Fabrica } from "../nucleo/nucleo.ts";
import { COLOR, Panel, TITULO, type Pluma } from "../ui/panel.ts";

type Fila =
  | { clave: Deslizable; nombre: string; ayuda: string; paso: number; ver: (v: number) => string }
  | { opciones: [string, string][]; nombre: string; ayuda: string; leer: () => string; poner: (v: string) => void };

export const ajustes: Fabrica = (n) => {
  const grupo = new Group();
  const a = n.ajustes;
  let solapa: "lentes" | "manos" | "otros" = n.sinVisor ? "manos" : "lentes"; // sin visor, los lentes no cambian nada

  const porcentaje = (v: number) => `${Math.round(v * 100)} %`;
  const filas = (): Record<typeof solapa, Fila[]> => ({
    lentes: [
      { clave: "separacion", nombre: "Separación", ayuda: "Movela hasta ver una sola cruz, sin esfuerzo", paso: 1, ver: (v) => `${v} mm` },
      { clave: "distancia", nombre: "Tamaño de imagen", ayuda: "Más chico el número, más grande se ve todo", paso: 1, ver: (v) => `${v} mm` },
      { clave: "curvatura", nombre: "Curvatura", ayuda: "Ajustá hasta que la grilla se vea derecha", paso: 0.1, ver: porcentaje },
      { nombre: "Calidad", ayuda: "Automática cuida que no se trabe", opciones: [["auto", "Auto"], ["alta", "Alta"], ["media", "Media"], ["baja", "Baja"]], leer: () => a.calidad, poner: (v) => (a.calidad = v as Ajustes["calidad"]) },
    ],
    manos: [
      { nombre: "Apuntar con", ayuda: "Auto usa la mirada cuando no se ven manos", opciones: [["auto", "Auto"], ["manos", "Manos"], ["mirada", "Mirada"]], leer: () => a.puntero, poner: (v) => (a.puntero = v as Ajustes["puntero"]) },
      { clave: "sensibilidad", nombre: "Pellizco", ayuda: "Más alto: alcanza con acercar los dedos", paso: 0.1, ver: porcentaje },
      { clave: "campoCamara", nombre: "Ángulo de cámara", ayuda: "Subilo si las manos se ven muy al centro", paso: 2, ver: (v) => `${v}°` },
      { clave: "retrasoCamara", nombre: "Retraso de cámara", ayuda: "Subilo si las manos se corren al girar la cabeza", paso: 10, ver: (v) => `${v} ms` },
      ...(n.rastreador.camaras.length > 1
        ? [{ nombre: "Cámara", ayuda: "Si una no ve tus manos, probá otra", opciones: n.rastreador.camaras.slice(0, 4).map((c, i): [string, string] => [c.id, `${i + 1}`]), leer: () => a.camara || n.rastreador.camaras[0].id, poner: (v: string) => { a.camara = v; void n.rastreador.iniciar(); } }]
        : []),
      ...(n.rastreador.tieneLuz ? [{ nombre: "Luz del teléfono", ayuda: "Para ver tus manos a oscuras. Gasta batería", opciones: [["no", "No"], ["si", "Sí"]] as [string, string][], leer: () => (a.luz ? "si" : "no"), poner: (v: string) => { a.luz = v === "si"; n.rastreador.aplicarLuz(); } }] : []),
    ],
    otros: [
      { clave: "volumen", nombre: "Volumen del visor", ayuda: "Efectos y música de los juegos", paso: 0.1, ver: porcentaje },
      { clave: "espera", nombre: "Espera al mirar", ayuda: "Cuánto mirar un botón para apretarlo", paso: 0.1, ver: (v) => `${v.toFixed(1)} s` },
    ],
  });
  const aplicar = () => {
    n.aplicarAjustes();
    n.guardar();
    panel.ensuciar();
  };

  const fila = (g: Pluma, f: Fila, y: number) => {
    g.texto(f.nombre, 50, y + 42, { px: 38, peso: 650 });
    g.texto(f.ayuda, 50, y + 82, { px: 27, color: COLOR.suave, ancho: 620, maximo: 1 });
    if ("clave" in f) {
      const mover = (s: number) => () => {
        a[f.clave] = acotar(f.clave, a[f.clave] + s * f.paso);
        aplicar();
      };
      g.boton(`${f.clave}-`, 700, y + 4, 110, 88, { texto: "−", px: 56, tecla: true, accion: mover(-1) });
      g.texto(f.ver(a[f.clave]), 905, y + 62, { px: 40, peso: 650, alinear: "center" });
      g.boton(`${f.clave}+`, 1000, y + 4, 110, 88, { texto: "+", px: 56, tecla: true, accion: mover(1) });
      return;
    }
    const w = 410 / f.opciones.length;
    f.opciones.forEach(([v, t], i) => g.boton(`${f.nombre}${i}`, 700 + i * w, y + 4, w - 8, 88, { texto: t, px: f.opciones.length > 3 ? 28 : 32, activo: f.leer() === v, accion: () => { f.poner(v); aplicar(); } }));
  };

  const panel = new Panel(1160, 830, 1.95, (g) => {
    g.fondo();
    g.texto("Ajustes", 50, 92, { px: 64, peso: 700, familia: TITULO });
    (["lentes", "manos", "otros"] as const).forEach((s, i) => g.boton(s, 470 + i * 216, 34, 204, 80, { texto: { lentes: "Lentes", manos: "Manos", otros: "Otros" }[s], activo: solapa === s, accion: () => { solapa = s; panel.ensuciar(); } }));
    filas()[solapa].forEach((f, i) => fila(g, f, 140 + i * Math.min(116, 590 / filas()[solapa].length)));
    if (solapa === "manos") {
      const r = n.rastreador;
      g.boton("calibrar", 690, 738, 420, 76, { texto: "Calibrar mis manos", px: 32, color: COLOR.ambar, accion: () => n.ir("calibrar") });
      g.texto(r.estado === "listo" ? `Cámara activa · ${Math.round(r.ritmo)} fotos por segundo` : r.detalle || "Cámara apagada", 50, 786, { px: 29, ancho: 620, maximo: 1, color: r.estado === "error" ? COLOR.coral : COLOR.agua });
    } else g.boton("fabrica", 50, 726, 420, 78, { texto: "Volver a los de fábrica", px: 30, accion: () => { Object.assign(a, structuredClone(POR_DEFECTO), { recientes: a.recientes, records: a.records, camara: a.camara }); aplicar(); } });
    if (solapa === "otros") g.boton("olvidar", 490, 726, 420, 78, { texto: "Borrar búsquedas", px: 30, apagado: !a.recientes.length, accion: () => { a.recientes = []; aplicar(); } });
  }).ubicar(0, 1.52, -1.95, 0, 1.6, 0);

  // Carta de ajuste: cruz para la separación, grilla para la curvatura.
  const carta = new Panel(900, 900, 1.5, (g) => {
    const { c } = g;
    c.fillStyle = COLOR.noche;
    c.fillRect(0, 0, g.w, g.h);
    c.strokeStyle = COLOR.borde;
    c.lineWidth = 5;
    c.beginPath();
    for (let i = 0; i <= 8; i++) {
      const p = 10 + i * 110;
      c.moveTo(p, 10); c.lineTo(p, 890); c.moveTo(10, p); c.lineTo(890, p);
    }
    c.stroke();
    c.strokeStyle = COLOR.ambar;
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(450, 340); c.lineTo(450, 560); c.moveTo(340, 450); c.lineTo(560, 450);
    c.stroke();
  }).ubicar(1.75, 1.6, -1.3, 0, 1.6, 0);
  n.interfaz.agregar(grupo, panel, carta);

  let reloj = 0;
  return {
    grupo,
    actualizar(dt) {
      reloj += dt;
      if (solapa === "manos" && reloj > 1) {
        reloj = 0;
        panel.ensuciar();
      }
    },
    salir: () => n.interfaz.quitar(panel, carta),
  };
};

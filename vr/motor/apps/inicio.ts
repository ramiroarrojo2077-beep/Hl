import { Group } from "three";
import type { Fabrica } from "../nucleo/nucleo.ts";
import { dibujos } from "../ui/iconos.ts";
import { COLOR, CUERPO, Panel, TITULO, type Pluma } from "../ui/panel.ts";

const APPS: [string, string, string, string][] = [
  ["navegador", "Navegador", "Google y la web", COLOR.agua],
  ["cine", "Cine", "Tus videos y fotos", COLOR.violeta],
  ["sables", "Sables", "Cortá al ritmo", COLOR.coral],
  ["drones", "Drones", "Defendé el lago", COLOR.ambar],
  ["basquet", "Básquet", "60 segundos", "#ff9a4d"],
  ["montana", "Montaña rusa", "Subite y mirá", COLOR.verde],
  ["pintar", "Pintar", "Dibujá en el aire", "#ff9ec4"],
  ["ajustes", "Ajustes", "Lentes y manos", COLOR.suave],
];

/** Borra el fondo de los dibujos con recortes, así cada ícono se arma aparte. */
function sello(nombre: string, lado: number): HTMLCanvasElement {
  const l = document.createElement("canvas");
  l.width = l.height = lado;
  const c = l.getContext("2d")!;
  c.translate(lado / 2, lado / 2);
  c.strokeStyle = c.fillStyle = COLOR.noche;
  c.lineCap = c.lineJoin = "round";
  dibujos[nombre](c, lado * 0.92);
  return l;
}

export const inicio: Fabrica = (n) => {
  const grupo = new Group();
  const sellos = new Map(APPS.map(([id]) => [id, sello(id, 128)]));
  let minuto = "";

  const pintar = (g: Pluma) => {
    const { c } = g;
    c.clearRect(0, 0, g.w, g.h);
    g.texto("Mirador", 24, 78, { px: 76, peso: 700, familia: TITULO });
    g.texto(minuto, g.w - 24, 78, { px: 72, peso: 700, familia: TITULO, alinear: "right" });
    const bateria = n.sistema.bateria;
    if (bateria >= 0) {
      g.fuente(72, 700, TITULO);
      g.texto(`Batería ${bateria} %`, g.w - 54 - c.measureText(minuto).width, 74, { px: 30, alinear: "right", color: bateria <= 20 ? COLOR.coral : COLOR.crema });
    }
    const s = 22;
    const w = (g.w - 3 * s) / 4;
    const h = (g.h - 120 - s) / 2;
    APPS.forEach(([id, nombre, detalle, color], i) => {
      const x = (i % 4) * (w + s);
      const y = 120 + Math.floor(i / 4) * (h + s);
      const e = g.zona({ id, x, y, w, h, accion: () => n.ir(id) });
      const m = e === 2 ? 8 : e === 1 ? 0 : 5;
      g.caja(x + m, y + m, w - 2 * m, h - 2 * m, 38, COLOR.panel, e ? COLOR.crema : COLOR.borde, e ? 7 : 3);
      c.save();
      c.beginPath();
      c.roundRect(x + m + 6, y + m + 6, w - 2 * m - 12, h * 0.56 - m, [30, 30, 12, 12]);
      c.fillStyle = color;
      c.fill();
      c.restore();
      const lado = h * 0.42;
      c.drawImage(sellos.get(id)!, x + (w - lado) / 2, y + 12 + (h * 0.56 - lado) / 2, lado, lado);
      g.texto(nombre, x + 24, y + h * 0.77, { px: 38, peso: 700, familia: TITULO, ancho: w - 40, maximo: 1 });
      const record = n.ajustes.records[id];
      g.texto(record ? `Récord ${record}` : detalle, x + 24, y + h * 0.91, { px: 28, familia: CUERPO, color: COLOR.suave, ancho: w - 40, maximo: 1 });
    });
  };
  const panel = new Panel(1280, 800, 2.25, pintar, 2.1).ubicar(0, 1.62, -2.05, 0, 1.6, 0);
  const pista = new Panel(1000, 90, 1.4, (g) => {
    g.fondo(COLOR.noche, 40);
    const e = n.rastreador.estado;
    const texto = n.sinVisor && !n.conManos() ? (n.cabeza.conSensor ? "Tocá una app. Mové el celular o arrastrá el dedo para mirar alrededor" : "Tocá una app. Arrastrá el dedo para mirar alrededor")
      : n.ajustes.puntero === "mirada" ? "Mirá una app hasta que se complete el círculo"
      : n.conManos() ? "Apuntá con la mano y juntá pulgar e índice para elegir"
      : e === "listo" ? "Levantá una mano frente a la cámara, o mirá una app fijo"
      : e === "cargando" ? "Preparando la cámara para ver tus manos…"
      : "Sin cámara: mirá una app fijo para elegirla";
    g.texto(texto, g.w / 2, 57, { px: 34, alinear: "center", ancho: g.w - 50, maximo: 1 });
  }).ubicar(0, n.sinVisor ? 0.84 : 0.76, -1.75, 0, 1.6, 0);
  // Hasta que se calibra una vez, se ofrece apenas se ven las manos.
  const invitacion = new Panel(560, 110, 0.8, (g) => {
    g.c.clearRect(0, 0, g.w, g.h);
    g.boton("calibrar", 6, 6, g.w - 12, g.h - 12, { texto: "Calibrar mis manos (1 minuto)", px: 33, color: COLOR.ambar, radio: 40, accion: () => n.ir("calibrar") });
  }).ubicar(0, n.sinVisor ? 2.45 : 2.48, -2.05, 0, 1.6, 0);
  invitacion.malla.visible = false;
  n.interfaz.agregar(grupo, panel, pista, invitacion);

  let estado = "";
  return {
    grupo,
    actualizar() {
      const ahora = new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
      if (ahora !== minuto) {
        minuto = ahora;
        panel.ensuciar();
      }
      const nuevo = `${n.rastreador.estado}${n.conManos()}${n.ajustes.puntero}`;
      if (nuevo !== estado) {
        estado = nuevo;
        invitacion.malla.visible = !n.ajustes.calibracion.fecha && n.rastreador.estado === "listo";
        pista.ensuciar();
      }
    },
    salir: () => n.interfaz.quitar(panel, pista, invitacion),
  };
};

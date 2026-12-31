// Íconos de trazo, centrados en (0,0) dentro de un cuadrado de lado s.
type C = CanvasRenderingContext2D;
const linea = (c: C, ...p: [number, number][]) => p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));

export const atras = (c: C, s: number) => { linea(c, [s * 0.18, -s * 0.36], [-s * 0.2, 0], [s * 0.18, s * 0.36]); c.stroke(); };
export const adelante = (c: C, s: number) => { linea(c, [-s * 0.18, -s * 0.36], [s * 0.2, 0], [-s * 0.18, s * 0.36]); c.stroke(); };
export const subir = (c: C, s: number) => { linea(c, [-s * 0.36, s * 0.18], [0, -s * 0.2], [s * 0.36, s * 0.18]); c.stroke(); };
export const bajar = (c: C, s: number) => { linea(c, [-s * 0.36, -s * 0.18], [0, s * 0.2], [s * 0.36, -s * 0.18]); c.stroke(); };
export const recargar = (c: C, s: number) => {
  c.arc(0, 0, s * 0.34, -0.5, 4.6); c.stroke(); c.beginPath();
  linea(c, [s * 0.36, -s * 0.42], [s * 0.34, -s * 0.12], [s * 0.05, -s * 0.16]); c.stroke();
};
export const lupa = (c: C, s: number) => { c.arc(-s * 0.08, -s * 0.08, s * 0.27, 0, 7); c.stroke(); c.beginPath(); linea(c, [s * 0.13, s * 0.13], [s * 0.4, s * 0.4]); c.stroke(); };
export const microfono = (c: C, s: number) => {
  c.roundRect(-s * 0.15, -s * 0.46, s * 0.3, s * 0.54, s * 0.15); c.fill(); c.beginPath();
  c.arc(0, -s * 0.06, s * 0.3, 0.15, Math.PI - 0.15); c.stroke(); c.beginPath(); linea(c, [0, s * 0.26], [0, s * 0.46]); c.stroke();
};
export const teclado = (c: C, s: number) => {
  c.roundRect(-s * 0.48, -s * 0.3, s * 0.96, s * 0.6, s * 0.1); c.stroke(); c.beginPath();
  for (const x of [-0.27, -0.09, 0.09, 0.27]) linea(c, [s * x, -s * 0.1], [s * x + 0.1, -s * 0.1]);
  linea(c, [-s * 0.2, s * 0.12], [s * 0.2, s * 0.12]); c.stroke();
};
export const casa = (c: C, s: number) => { linea(c, [-s * 0.44, 0], [0, -s * 0.4], [s * 0.44, 0]); c.stroke(); c.beginPath(); linea(c, [-s * 0.3, 0], [-s * 0.3, s * 0.38], [s * 0.3, s * 0.38], [s * 0.3, 0]); c.stroke(); };
export const centrar = (c: C, s: number) => { c.arc(0, 0, s * 0.28, 0, 7); for (const a of [0, 1, 2, 3]) { const x = Math.cos((a * Math.PI) / 2); const y = Math.sin((a * Math.PI) / 2); linea(c, [x * s * 0.2, y * s * 0.2], [x * s * 0.46, y * s * 0.46]); } c.stroke(); };
export const ojo = (c: C, s: number) => { c.ellipse(0, 0, s * 0.46, s * 0.28, 0, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, s * 0.13, 0, 7); c.fill(); };
export const reproducir = (c: C, s: number) => { linea(c, [-s * 0.24, -s * 0.36], [s * 0.36, 0], [-s * 0.24, s * 0.36]); c.closePath(); c.fill(); };
export const pausa = (c: C, s: number) => { c.rect(-s * 0.28, -s * 0.34, s * 0.18, s * 0.68); c.rect(s * 0.1, -s * 0.34, s * 0.18, s * 0.68); c.fill(); };
export const borrar = (c: C, s: number) => { linea(c, [-s * 0.46, 0], [-s * 0.18, -s * 0.3], [s * 0.44, -s * 0.3], [s * 0.44, s * 0.3], [-s * 0.18, s * 0.3]); c.closePath(); linea(c, [-s * 0.02, -s * 0.12], [s * 0.22, s * 0.12]); linea(c, [s * 0.22, -s * 0.12], [-s * 0.02, s * 0.12]); c.stroke(); };
export const mayuscula = (c: C, s: number) => { linea(c, [0, -s * 0.4], [s * 0.36, 0], [s * 0.16, 0], [s * 0.16, s * 0.36], [-s * 0.16, s * 0.36], [-s * 0.16, 0], [-s * 0.36, 0]); c.closePath(); c.stroke(); };
export const cerrar = (c: C, s: number) => { linea(c, [-s * 0.3, -s * 0.3], [s * 0.3, s * 0.3]); linea(c, [s * 0.3, -s * 0.3], [-s * 0.3, s * 0.3]); c.stroke(); };
export const deshacer = (c: C, s: number) => { linea(c, [-s * 0.18, -s * 0.4], [-s * 0.42, -s * 0.14], [-s * 0.18, s * 0.12]); c.moveTo(-s * 0.4, -s * 0.14); c.arcTo(s * 0.42, -s * 0.14, s * 0.42, s * 0.36, s * 0.25); c.stroke(); };

// Dibujos grandes del menú: cada uno llena un cuadrado de lado s.
export const dibujos: Record<string, (c: C, s: number) => void> = {
  navegador(c, s) {
    c.lineWidth = s * 0.07;
    c.beginPath(); c.arc(0, 0, s * 0.4, 0, 7); c.stroke();
    c.beginPath(); c.ellipse(0, 0, s * 0.17, s * 0.4, 0, 0, 7); c.stroke();
    c.beginPath(); linea(c, [-s * 0.38, -s * 0.13], [s * 0.38, -s * 0.13]); linea(c, [-s * 0.38, s * 0.13], [s * 0.38, s * 0.13]); c.stroke();
  },
  cine(c, s) {
    c.beginPath(); c.roundRect(-s * 0.45, -s * 0.12, s * 0.9, s * 0.5, s * 0.06); c.fill();
    c.save(); c.translate(-s * 0.45, -s * 0.16); c.rotate(-0.16); c.beginPath(); c.roundRect(0, -s * 0.16, s * 0.9, s * 0.16, s * 0.03); c.fill();
    c.globalCompositeOperation = "destination-out"; c.lineWidth = s * 0.06; c.beginPath();
    for (const x of [0.2, 0.45, 0.7]) linea(c, [s * x, -s * 0.17], [s * (x - 0.09), s * 0.01]);
    c.stroke(); c.restore();
  },
  sables(c, s) {
    c.lineWidth = s * 0.1;
    c.beginPath(); linea(c, [-s * 0.34, s * 0.36], [s * 0.3, -s * 0.4]); c.stroke();
    c.save(); c.globalAlpha = 0.55; c.beginPath(); linea(c, [s * 0.34, s * 0.36], [s * 0.09, s * 0.06]); linea(c, [-s * 0.09, -s * 0.15], [-s * 0.3, -s * 0.4]); c.stroke(); c.restore();
  },
  drones(c, s) {
    c.lineWidth = s * 0.07;
    c.beginPath(); c.arc(0, 0, s * 0.27, 0, 7); c.stroke();
    c.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) linea(c, [x * s * 0.17, y * s * 0.17], [x * s * 0.44, y * s * 0.44]); c.stroke();
    c.beginPath(); c.arc(0, 0, s * 0.06, 0, 7); c.fill();
  },
  basquet(c, s) {
    c.lineWidth = s * 0.06;
    c.beginPath(); c.arc(0, 0, s * 0.4, 0, 7); c.moveTo(-s * 0.4, 0); c.lineTo(s * 0.4, 0); c.moveTo(0, -s * 0.4); c.lineTo(0, s * 0.4); c.stroke();
    c.beginPath(); c.arc(-s * 0.52, 0, s * 0.4, -0.86, 0.86); c.stroke(); c.beginPath(); c.arc(s * 0.52, 0, s * 0.4, Math.PI - 0.86, Math.PI + 0.86); c.stroke();
  },
  montana(c, s) {
    c.lineWidth = s * 0.08;
    c.beginPath(); c.moveTo(-s * 0.46, s * 0.34); c.bezierCurveTo(-s * 0.2, s * 0.34, -s * 0.28, -s * 0.4, -s * 0.06, -s * 0.4); c.bezierCurveTo(s * 0.18, -s * 0.4, s * 0.08, s * 0.2, s * 0.26, s * 0.2); c.bezierCurveTo(s * 0.38, s * 0.2, s * 0.36, -s * 0.04, s * 0.46, -s * 0.06); c.stroke();
    c.lineWidth = s * 0.035; c.beginPath(); for (const [x, y] of [[-0.24, 0], [-0.06, -0.36], [0.12, 0.05], [0.28, 0.24]]) linea(c, [s * x, s * y], [s * x, s * 0.42]); c.stroke();
  },
  pintar(c, s) {
    c.lineWidth = s * 0.1;
    c.beginPath(); c.moveTo(-s * 0.4, s * 0.28); c.bezierCurveTo(-s * 0.3, -s * 0.5, 0, -s * 0.3, -s * 0.05, 0); c.bezierCurveTo(-s * 0.1, s * 0.4, s * 0.25, s * 0.35, s * 0.38, -s * 0.36); c.stroke();
  },
  ajustes(c, s) {
    c.lineWidth = s * 0.08;
    [[-0.26, 0.12], [0, -0.16], [0.26, 0.05]].forEach(([y, x]) => { c.beginPath(); linea(c, [-s * 0.4, s * y], [s * 0.4, s * y]); c.stroke(); c.beginPath(); c.arc(s * x, s * y, s * 0.1, 0, 7); c.fill(); });
  },
};

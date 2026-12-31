export type Formato = "plana" | "360" | "180" | "plana3d" | "360-3d" | "180-3d";
export const FORMATOS: Record<Formato, string> = {
  plana: "Pantalla normal", "360": "Video 360°", "180": "Video 180°", plana3d: "Pantalla 3D", "360-3d": "360° en 3D", "180-3d": "180° en 3D",
};

/** Los videos VR suelen decir su formato en el nombre; si no, se deduce por la proporción. */
export function adivinarFormato(nombre: string, ancho: number, alto: number): Formato {
  const s = nombre.toLowerCase();
  const tresD = /(^|[^a-z0-9])(sbs|hsbs|lr|3dh?|side.?by.?side)([^a-z0-9]|$)/.test(s);
  if (/(^|\D)180(\D|$)/.test(s)) return "180-3d"; // el 180 es casi siempre 3D
  if (/(^|\D)360(\D|$)(?!p)/.test(s) && !/360p/.test(s)) return tresD ? "360-3d" : "360";
  if (tresD) return "plana3d";
  if (ancho >= 2000 && ancho === alto * 2) return "360";
  return "plana";
}

export function reloj(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos || 0));
  const dos = (x: number) => String(x).padStart(2, "0");
  const h = Math.floor(s / 3600);
  return `${h ? `${h}:${dos(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${dos(s % 60)}`;
}

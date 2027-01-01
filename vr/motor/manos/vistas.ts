import type { Punto } from "./geometria.ts";

/** Otra forma de mostrarle la misma foto al detector. */
export interface Vista {
  espejo: boolean;
  /** En radianes. */
  giro: number;
  escala: number;
}

export const VISTAS: readonly Vista[] = [
  { espejo: false, giro: 0, escala: 1 },
  { espejo: true, giro: 0, escala: 0.8 },
  { espejo: false, giro: 0.6, escala: 0.8 },
  { espejo: true, giro: 0.6, escala: 0.8 },
];

/** Transformación de canvas de la foto a la vista: gira, achica y espeja alrededor del centro. */
export function lienzo(v: Vista, ancho: number, alto: number): [number, number, number, number, number, number] {
  const c = Math.cos(v.giro) * v.escala, s = Math.sin(v.giro) * v.escala, e = v.espejo ? -1 : 1;
  const a = c * e, b = s * e, x = ancho / 2, y = alto / 2;
  return [a, b, -s, c, x - a * x + s * y, y - b * x - c * y];
}

/** Lleva lo que se encontró en la vista a las coordenadas de la foto original. */
export function desarmar<T extends { derecha: boolean; imagen: Punto[]; mundo: Punto[] }>(m: T, v: Vista, ancho: number, alto: number): T {
  if (!v.espejo && !v.giro && v.escala === 1) return m;
  const c = Math.cos(v.giro), s = Math.sin(v.giro), e = v.espejo ? -1 : 1;
  const girar = (x: number, y: number) => [(c * x + s * y) * e, -s * x + c * y] as const;
  return {
    ...m,
    derecha: m.derecha !== v.espejo,
    imagen: m.imagen.map((p) => {
      const [x, y] = girar((p.x - 0.5) * ancho, (p.y - 0.5) * alto);
      return { x: x / v.escala / ancho + 0.5, y: y / v.escala / alto + 0.5, z: p.z / v.escala };
    }),
    mundo: m.mundo.map((p) => {
      const [x, y] = girar(p.x, p.y);
      return { x, y, z: p.z };
    }),
  };
}

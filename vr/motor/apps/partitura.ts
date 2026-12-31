import { azar } from "../mundo/entorno.ts";

export const PULSOS_POR_MINUTO = 112;
export const PULSO = 60 / PULSOS_POR_MINUTO;
export const COMPASES = 36;

export interface Bloque {
  /** En pulsos desde el comienzo. */
  pulso: number;
  columna: 0 | 1 | 2 | 3;
  fila: 0 | 1 | 2;
  mano: 0 | 1;
}

/** Arma los bloques de una canción: arranca tranquila, se aprieta en los estribillos y siempre se puede jugar. */
export function componer(semilla: number): Bloque[] {
  const r = azar(semilla);
  const salida: Bloque[] = [];
  let mano: 0 | 1 = 0;
  const ultimaFila = [1, 1];
  for (let compas = 2; compas < COMPASES - 1; compas++) {
    const estribillo = Math.floor(compas / 8) % 2 === 1;
    const intensidad = (estribillo ? 0.62 : 0.34) + (compas / COMPASES) * 0.25;
    for (let medio = 0; medio < 8; medio++) {
      const enPulso = medio % 2 === 0;
      if (r() > (enPulso ? intensidad + 0.25 : estribillo ? intensidad * 0.35 : 0)) continue;
      const pulso = compas * 4 + medio / 2;
      const poner = (m: 0 | 1) => {
        // Cada mano juega de su lado; a veces cruza una columna. La fila cambia de a un paso.
        const cruza = r() < 0.12;
        const base = m === 0 ? (r() < 0.6 ? 1 : 0) : r() < 0.6 ? 2 : 3;
        const columna = (cruza ? (m === 0 ? 2 : 1) : base) as Bloque["columna"];
        const fila = Math.max(0, Math.min(2, ultimaFila[m] + Math.floor(r() * 3) - 1)) as Bloque["fila"];
        ultimaFila[m] = fila;
        salida.push({ pulso, columna, fila, mano: m });
        return columna;
      };
      if (enPulso && estribillo && r() < 0.22) {
        const a = poner(0);
        const b = poner(1);
        if (a >= b) {
          salida[salida.length - 2].columna = 1;
          salida[salida.length - 1].columna = 2;
        }
      } else {
        poner(mano);
        mano = mano ? 0 : 1;
      }
    }
  }
  return salida;
}

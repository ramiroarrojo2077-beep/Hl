// Física del básquet, sin dibujo, para poder probarla.
export interface V {
  x: number;
  y: number;
  z: number;
}

export const GRAVEDAD = 7.2; // un poco menos que la real: la pelota "flota" y se disfruta más
export const ARO = { x: 0, y: 2.55, z: -3.5, radio: 0.27 };
export const TABLERO = { z: -3.86, y: 2.95, ancho: 1.3, alto: 0.9 };
export const RADIO = 0.12;
const ELEVACION = (54 * Math.PI) / 180;

/** Velocidad justa para embocar desde `p`. `fuerza` 1 = perfecta; `desvio` en radianes hacia la derecha. */
export function lanzamiento(p: V, fuerza: number, desvio: number): V {
  const dx = ARO.x - p.x;
  const dz = ARO.z - p.z;
  const d = Math.hypot(dx, dz);
  const alto = ARO.y - p.y;
  const cos = Math.cos(ELEVACION);
  const baja = Math.max(0.05, d * Math.tan(ELEVACION) - alto);
  const v = Math.sqrt((GRAVEDAD * d * d) / (2 * cos * cos * baja)) * fuerza;
  const rumbo = Math.atan2(dx, -dz) + desvio;
  return { x: Math.sin(rumbo) * v * cos, y: v * Math.sin(ELEVACION), z: -Math.cos(rumbo) * v * cos };
}

/** Avanza la pelota un paso chico. Devuelve qué pasó. */
export function avanzar(p: V, v: V, dt: number): "nada" | "aro" | "tablero" | "piso" | "gol" {
  const antesY = p.y;
  v.y -= GRAVEDAD * dt;
  p.x += v.x * dt;
  p.y += v.y * dt;
  p.z += v.z * dt;
  // Tablero (solo la cara de adelante)
  if (v.z < 0 && p.z - RADIO < TABLERO.z && p.z > TABLERO.z - 0.15 && Math.abs(p.x) < TABLERO.ancho / 2 + RADIO / 2 && Math.abs(p.y - TABLERO.y) < TABLERO.alto / 2 + RADIO / 2) {
    p.z = TABLERO.z + RADIO;
    v.z *= -0.62;
    v.x *= 0.9;
    return "tablero";
  }
  // Aro: punto del círculo más cercano a la pelota
  const hx = p.x - ARO.x;
  const hz = p.z - ARO.z;
  const h = Math.hypot(hx, hz) || 1e-6;
  const nx = hx - (hx / h) * ARO.radio;
  const nz = hz - (hz / h) * ARO.radio;
  const ny = p.y - ARO.y;
  const dist = Math.hypot(nx, ny, nz) || 1e-6;
  if (dist < RADIO) {
    const ux = nx / dist;
    const uy = ny / dist;
    const uz = nz / dist;
    const vn = v.x * ux + v.y * uy + v.z * uz;
    p.x += ux * (RADIO - dist);
    p.y += uy * (RADIO - dist);
    p.z += uz * (RADIO - dist);
    if (vn < 0) {
      v.x -= 1.5 * vn * ux;
      v.y -= 1.5 * vn * uy;
      v.z -= 1.5 * vn * uz;
      return "aro";
    }
  }
  if (antesY > ARO.y && p.y <= ARO.y && h < ARO.radio) return "gol";
  if (p.y < RADIO && v.y < 0 && Math.abs(p.x) < 2.8 && p.z > -2.9) {
    p.y = RADIO;
    v.y *= -0.6;
    v.x *= 0.8;
    v.z *= 0.8;
    return "piso";
  }
  return "nada";
}

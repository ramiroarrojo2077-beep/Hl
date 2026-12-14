import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();
const loader = new THREE.TextureLoader();
let maxAniso = 4;
export const setMaxAnisotropy = (n: number) => (maxAniso = n);

/** Load a texture from public/textures (cached). Albedo maps are sRGB; data maps (bump, roughness) are linear. */
export function tex(name: string, kind: "color" | "data" = "color"): THREE.Texture {
  const key = `${name}|${kind}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const t = loader.load(`./textures/${name}`);
  t.colorSpace = kind === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = maxAniso;
  t.wrapS = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}

/** Canvas-generated radial textures (glows, markers). */
export function radialTexture(stops: [number, string][], size = 128): THREE.Texture {
  const key = "radial:" + JSON.stringify(stops);
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

export function ringMarkerTexture(): THREE.Texture {
  const key = "marker";
  const hit = cache.get(key);
  if (hit) return hit;
  const s = 64;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  g.strokeStyle = "rgba(120,200,255,0.95)";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(s / 2, s / 2, s / 2 - 6, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "rgba(200,235,255,1)";
  g.beginPath();
  g.arc(s / 2, s / 2, 5, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

export function disposeTextures() {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}

/** A tiling copy of a cached texture (shares the image; independent repeat). */
export function tiled(name: string, kind: "color" | "data", repeat: number): THREE.Texture {
  const t = tex(name, kind).clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.needsUpdate = true;
  return t;
}

/**
 * Procedural 3D model library (generated at runtime from parameters, no external assets):
 * irregular asteroids, terrain patches with craters, pressurised domes, buildings, rovers,
 * solar arrays and a spacecraft. Shapes are parametric so the scenario can size them from data.
 */
import * as THREE from "three";
import { Rng, hashString } from "../../core/rng";

// ---- 3D value noise (seeded) for displacement
function noise3(seed: number) {
  const rng = new Rng(seed);
  const perm = new Uint8Array(512);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grad = Array.from({ length: 256 }, () => rng.unitVector());
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const n = (x: number, y: number, z: number) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    const fx = x - X, fy = y - Y, fz = z - Z;
    let s = 0;
    for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const g = grad[perm[perm[perm[(X + dx) & 255] + ((Y + dy) & 255)] + ((Z + dz) & 255)]];
      const d = g[0] * (fx - dx) + g[1] * (fy - dy) + g[2] * (fz - dz);
      const w = (dx ? fade(fx) : 1 - fade(fx)) * (dy ? fade(fy) : 1 - fade(fy)) * (dz ? fade(fz) : 1 - fade(fz));
      s += d * w;
    }
    return s;
  };
  return (x: number, y: number, z: number, oct = 5) => {
    let a = 1, f = 1, s = 0, t = 0;
    for (let i = 0; i < oct; i++) { s += a * n(x * f, y * f, z * f); t += a; a *= 0.5; f *= 2; }
    return s / t;
  };
}

/** Irregular small body: unit-radius icosphere displaced by noise + impact dents. Elongation from the seed. */
export function asteroidGeometry(id: string, detail = 5): THREE.BufferGeometry {
  const seed = hashString(id);
  const rng = new Rng(seed);
  const fbm = noise3(seed);
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const elong = [1 + rng.range(0, 0.45), 1 + rng.range(-0.15, 0.15), 1 - rng.range(0, 0.25)];
  const dents = Array.from({ length: 9 }, () => ({ c: rng.unitVector(), r: rng.range(0.15, 0.5), d: rng.range(0.05, 0.15) }));
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 1 + 0.22 * fbm(v.x * 1.6, v.y * 1.6, v.z * 1.6, 5);
    for (const d of dents) {
      const ang = Math.acos(Math.max(-1, Math.min(1, v.x * d.c[0] + v.y * d.c[1] + v.z * d.c[2])));
      const s = ang / d.r;
      if (s < 1.3) r -= d.d * (s < 1 ? 1 - s * s : -0.3 * (1.3 - s) * (s - 1) * 10);
    }
    pos.setXYZ(i, v.x * r * elong[0], v.y * r * elong[1], v.z * r * elong[2]);
  }
  // normalise to unit mean radius so the physical radius maps 1:1
  let mean = 0;
  for (let i = 0; i < pos.count; i++) mean += v.fromBufferAttribute(pos, i).length();
  mean /= pos.count;
  g.scale(1 / mean, 1 / mean, 1 / mean);
  g.computeVertexNormals();
  return g;
}

/** Terrain patch (size in metres) with fractal relief and simple craters; vertex colours from a palette. */
export function terrainGeometry(size: number, segments: number, seed: number, opts: { relief: number; craters: number; colorA: THREE.Color; colorB: THREE.Color }) {
  const g = new THREE.PlaneGeometry(size, size, segments, segments);
  g.rotateX(-Math.PI / 2);
  const fbm = noise3(seed);
  const rng = new Rng(seed + 1);
  const craters = Array.from({ length: opts.craters }, () => ({ x: rng.range(-0.5, 0.5) * size, z: rng.range(-0.5, 0.5) * size, r: size * Math.pow(rng.next(), 2) * 0.08 + size * 0.004 }));
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let h = opts.relief * fbm(x / size * 3, 0.37, z / size * 3, 6);
    for (const c of craters) {
      const d = Math.hypot(x - c.x, z - c.z) / c.r;
      if (d < 1.6) h += c.r * 0.12 * (d < 1 ? d * d - 1 : 0.5 * Math.exp(-(((d - 1) / 0.2) ** 2)));
    }
    // keep the central building area flat
    const centre = Math.hypot(x, z) / (size * 0.12);
    if (centre < 1) h *= centre * centre;
    pos.setY(i, h);
    const t = 0.5 + 0.5 * fbm(x / size * 9, 1.3, z / size * 9, 3);
    const c = opts.colorA.clone().lerp(opts.colorB, t);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Pressurised geodesic dome with structural ribs and a ring foundation (radius in metres). */
export function dome(radius: number): THREE.Group {
  const grp = new THREE.Group();
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, transmission: 0.0, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
  );
  grp.add(glass);
  const frame = new THREE.LineSegments(
    clipUpper(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(radius * 1.001, 3))),
    new THREE.LineBasicMaterial({ color: 0xb8c8d8, transparent: true, opacity: 0.22 }),
  );
  grp.add(frame);
  const base = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.012, 8, 96), new THREE.MeshStandardMaterial({ color: 0xc4cad2, roughness: 0.5, metalness: 0.5 }));
  base.rotation.x = Math.PI / 2;
  grp.add(base);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.99, 48), new THREE.MeshStandardMaterial({ color: 0x55684f, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.05;
  grp.add(floor);
  return grp;
}
function clipUpper(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position as THREE.BufferAttribute;
  const out: number[] = [];
  for (let i = 0; i < p.count; i += 2) {
    if (p.getY(i) >= -1e-6 && p.getY(i + 1) >= -1e-6) out.push(p.getX(i), p.getY(i), p.getZ(i), p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
  }
  const ng = new THREE.BufferGeometry();
  ng.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  return ng;
}

/** Cluster of habitat buildings (instanced boxes + cylinders) inside a radius. */
export function buildings(radius: number, count: number, seed: number): THREE.Group {
  const rng = new Rng(seed);
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.55, metalness: 0.2 });
  const win = new THREE.MeshStandardMaterial({ color: 0x223344, emissive: 0x4fa3ff, emissiveIntensity: 0.6, roughness: 0.3 });
  const box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, count);
  // lit window bands: three thin floors per building (band height = 4 % of the building)
  const BANDS = 3;
  const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(1.02, 0.04, 1.02), win, count * BANDS);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const r = Math.sqrt(rng.next()) * radius * 0.78, a = rng.range(0, Math.PI * 2);
    const w = rng.range(0.05, 0.12) * radius, h = rng.range(0.04, 0.32) * radius;
    p.set(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng.range(0, Math.PI));
    s.set(w, h, w * rng.range(0.6, 1.4));
    m.compose(p, q, s);
    box.setMatrixAt(i, m);
    for (let k = 0; k < BANDS; k++) {
      p.y = h * (0.3 + 0.22 * k);
      m.compose(p, q, s);
      lights.setMatrixAt(i * BANDS + k, m);
    }
  }
  grp.add(box, lights);
  return grp;
}

/** Flat-panel solar array field covering roughly `area` m² arranged in rows. */
export function solarField(area: number, seed: number): THREE.Group {
  const rng = new Rng(seed);
  const grp = new THREE.Group();
  const panel = 10; // m per panel side
  const n = Math.min(4000, Math.max(1, Math.round(area / (panel * panel))));
  const cols = Math.ceil(Math.sqrt(n));
  // low metalness: with a black (airless) sky a mirror-like panel would read as a hole in the ground
  const mat = new THREE.MeshStandardMaterial({ color: 0x2f4f8f, roughness: 0.4, metalness: 0.15, emissive: 0x0a1630 });
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(panel * 0.92, 0.2, panel * 0.92), mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.4);
  for (let i = 0; i < n; i++) {
    const x = (i % cols) * panel, z = Math.floor(i / cols) * panel * 1.4;
    m.compose(new THREE.Vector3(x, 1.5 + rng.range(0, 0.05), z), q, new THREE.Vector3(1, 1, 1));
    inst.setMatrixAt(i, m);
  }
  grp.add(inst);
  grp.userData.extent = [cols * panel, Math.ceil(n / cols) * panel * 1.4];
  return grp;
}

/** Six-wheeled rover (≈3 m long). */
export function rover(): THREE.Group {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(3, 0.7, 2), new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5, metalness: 0.3 }));
  body.position.y = 1.1;
  grp.add(body);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2), new THREE.MeshStandardMaterial({ color: 0x999999 }));
  mast.position.set(1, 1.9, 0.6);
  grp.add(mast);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 0.25), new THREE.MeshStandardMaterial({ color: 0x444444 }));
  head.position.set(1, 2.55, 0.6);
  grp.add(head);
  const wheelG = new THREE.CylinderGeometry(0.4, 0.4, 0.35, 16);
  wheelG.rotateX(Math.PI / 2);
  const wheelM = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9 });
  for (const x of [-1.2, 0, 1.2]) for (const z of [-1.15, 1.15]) {
    const w = new THREE.Mesh(wheelG, wheelM);
    w.position.set(x, 0.4, z);
    grp.add(w);
  }
  return grp;
}

/** Interstellar spacecraft (length in metres along +x): hull, habitat ring, radiators, engine. */
export function spacecraft(length: number): THREE.Group {
  // Illustrative interstellar craft, nose along +x: dust shield, habitat + spin ring, truss with
  // propellant tanks, radiators and the drive. Only its total length is a parameter of the scenario.
  const grp = new THREE.Group();
  const L = length;
  const hull = new THREE.MeshStandardMaterial({ color: 0xd9dee5, roughness: 0.35, metalness: 0.75 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b313b, roughness: 0.6, metalness: 0.5 });
  const foil = new THREE.MeshStandardMaterial({ color: 0xb8954a, roughness: 0.5, metalness: 0.8 });
  const radiator = new THREE.MeshStandardMaterial({ color: 0x1c2027, roughness: 0.8, metalness: 0.2, emissive: 0x7a2a08, emissiveIntensity: 0.35 });
  const accent = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 0.75, 1).multiplyScalar(2.2) });
  const alongX = (m: THREE.Object3D) => { m.rotation.z = -Math.PI / 2; return m; };
  const add = (m: THREE.Object3D, x: number, y = 0, z = 0) => { m.position.set(x, y, z); grp.add(m); return m; };
  // forward dust shield (relativistic dust impacts are the main hazard)
  add(alongX(new THREE.Mesh(new THREE.CylinderGeometry(L * 0.012, L * 0.115, L * 0.035, 48), hull)), L * 0.48);
  add(alongX(new THREE.Mesh(new THREE.CylinderGeometry(L * 0.116, L * 0.116, L * 0.006, 48), dark)), L * 0.462);
  // habitat module + rotating ring with spokes
  add(alongX(new THREE.Mesh(new THREE.CylinderGeometry(L * 0.05, L * 0.05, L * 0.17, 32), hull)), L * 0.36);
  const ring = add(new THREE.Mesh(new THREE.TorusGeometry(L * 0.16, L * 0.018, 12, 64), hull), L * 0.34);
  ring.rotation.y = Math.PI / 2;
  for (let k = 0; k < 4; k++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.005, L * 0.005, L * 0.32, 8), dark);
    spoke.position.x = L * 0.34;
    spoke.rotation.x = (k * Math.PI) / 4;
    grp.add(spoke);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    add(new THREE.Mesh(new THREE.SphereGeometry(L * 0.0045, 8, 6), accent), L * 0.34, Math.cos(a) * L * 0.16, Math.sin(a) * L * 0.16);
  }
  // truss spine with three longerons
  add(alongX(new THREE.Mesh(new THREE.CylinderGeometry(L * 0.012, L * 0.012, L * 0.7, 12), dark)), L * -0.08);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    add(alongX(new THREE.Mesh(new THREE.CylinderGeometry(L * 0.003, L * 0.003, L * 0.7, 6), hull)), L * -0.08, Math.cos(a) * L * 0.028, Math.sin(a) * L * 0.028);
  }
  // propellant tanks in foil
  for (const x of [L * 0.12, L * -0.02]) {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      add(new THREE.Mesh(new THREE.SphereGeometry(L * 0.045, 24, 16), foil), x, Math.cos(a) * L * 0.06, Math.sin(a) * L * 0.06);
    }
  }
  // radiators (warm glow: they reject waste heat)
  for (const sgn of [-1, 1]) {
    const panel = add(new THREE.Mesh(new THREE.BoxGeometry(L * 0.26, L * 0.004, L * 0.2), radiator), L * -0.22, 0, sgn * L * 0.13);
    panel.rotation.x = sgn * 0.08;
  }
  // drive: bell + emissive throat ("engine" toggles with thrust) + plume
  add(alongX(new THREE.Mesh(new THREE.CylinderGeometry(L * 0.022, L * 0.065, L * 0.09, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.4, metalness: 0.9, side: THREE.DoubleSide }))), L * -0.46);
  const glow = new THREE.Group();
  glow.name = "engine";
  const throat = new THREE.Mesh(new THREE.SphereGeometry(L * 0.03, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.8, 1).multiplyScalar(2) }));
  throat.position.x = -L * 0.49;
  glow.add(throat);
  const plume = new THREE.Mesh(
    new THREE.ConeGeometry(L * 0.06, L * 0.5, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.55, 1), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  plume.rotation.z = Math.PI / 2;
  plume.position.x = -L * 0.75;
  glow.add(plume);
  grp.add(glow);
  return grp;
}

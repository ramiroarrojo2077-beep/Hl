#!/usr/bin/env node
/**
 * Procedural planetary textures for MICROVERSE (generated at build time, committed to public/).
 *
 *  - Every map is sampled from 3D noise on the unit sphere → no seams, no pole pinching.
 *  - Earth uses the real land mask (Natural Earth 1:50m via the world-atlas package).
 *  - Moon and Mars place their real named features (maria, craters, basins) at real coordinates;
 *    the remaining small-scale detail is procedural and labelled as such in the app.
 *  - Sky: stars with a realistic magnitude distribution + the Milky Way placed on the true
 *    galactic plane, expressed in ecliptic coordinates (the physics frame).
 *
 * Usage: node scripts/gen-textures.mjs [--only=name,name] [--scale=0.5]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import jpeg from "jpeg-js";
import { PNG } from "pngjs";
import { feature } from "topojson-client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, "../public/textures");
fs.mkdirSync(OUT, { recursive: true });
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const ONLY = args.only ? new Set(args.only.split(",")) : null;
const SCALE = Number(args.scale ?? 1);
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- noise
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeNoise(seed) {
  const rnd = mulberry32(seed);
  const p = new Uint8Array(512);
  const perm = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y, z) => {
    const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  };
  const noise = (x, y, z) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
    const l = (a, b, t) => a + t * (b - a);
    return l(
      l(l(grad(p[AA] & 15, x, y, z), grad(p[BA] & 15, x - 1, y, z), u), l(grad(p[AB] & 15, x, y - 1, z), grad(p[BB] & 15, x - 1, y - 1, z), u), v),
      l(l(grad(p[AA + 1] & 15, x, y, z - 1), grad(p[BA + 1] & 15, x - 1, y, z - 1), u), l(grad(p[AB + 1] & 15, x, y - 1, z - 1), grad(p[BB + 1] & 15, x - 1, y - 1, z - 1), u), v),
      w,
    );
  };
  const fbm = (x, y, z, oct = 6, lac = 2.0, gain = 0.5) => {
    let a = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) { s += a * noise(x * f, y * f, z * f); n += a; a *= gain; f *= lac; }
    return s / n; // ~[-0.7, 0.7]
  };
  const ridged = (x, y, z, oct = 5) => {
    let a = 0.5, f = 1, s = 0;
    for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(noise(x * f, y * f, z * f)); s += a * n * n; a *= 0.5; f *= 2.1; }
    return s;
  };
  return { noise, fbm, ridged };
}

// ---------------------------------------------------------------- image helpers
class Img {
  constructor(w, h, ch = 3) { this.w = w; this.h = h; this.ch = ch; this.d = new Float32Array(w * h * ch); }
  set(x, y, ...v) { const o = (y * this.w + x) * this.ch; for (let c = 0; c < this.ch; c++) this.d[o + c] = v[c]; }
  get(x, y, c = 0) { return this.d[(y * this.w + x) * this.ch + c]; }
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const hex = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

function writeJpg(name, img, quality = 88) {
  const { w, h, d, ch } = img;
  const buf = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    for (let c = 0; c < 3; c++) buf[i * 4 + c] = Math.round(clamp(ch === 1 ? d[i] : d[i * ch + c]) * 255);
    buf[i * 4 + 3] = 255;
  }
  fs.writeFileSync(path.join(OUT, name), jpeg.encode({ data: buf, width: w, height: h }, quality).data);
  console.log("  ✓", name, `${w}×${h}`, (fs.statSync(path.join(OUT, name)).size / 1024).toFixed(0) + " KB");
}
function writePng(name, img) {
  const png = new PNG({ width: img.w, height: img.h });
  for (let i = 0; i < img.w * img.h; i++) for (let c = 0; c < 4; c++) png.data[i * 4 + c] = Math.round(clamp(img.d[i * 4 + c]) * 255);
  fs.writeFileSync(path.join(OUT, name), PNG.sync.write(png));
  console.log("  ✓", name, `${img.w}×${img.h}`);
}

/** Iterate an equirectangular map: u ∈ [0,1) ↔ longitude −180°..180°, v ↔ latitude 90°..−90°. */
function forSphere(w, h, fn) {
  for (let y = 0; y < h; y++) {
    const lat = (0.5 - (y + 0.5) / h) * Math.PI;
    const cl = Math.cos(lat), sl = Math.sin(lat);
    for (let x = 0; x < w; x++) {
      const lon = ((x + 0.5) / w - 0.5) * 2 * Math.PI;
      fn(x, y, cl * Math.cos(lon), cl * Math.sin(lon), sl, lat, lon);
    }
  }
}
const dirOf = (latDeg, lonDeg) => [Math.cos(latDeg * DEG) * Math.cos(lonDeg * DEG), Math.cos(latDeg * DEG) * Math.sin(lonDeg * DEG), Math.sin(latDeg * DEG)];
const angDist = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));

/** Apply a function to every pixel within angular radius r (rad) of a centre (lat, lon in degrees). */
function forCap(w, h, latDeg, lonDeg, r, fn) {
  const c = dirOf(latDeg, lonDeg);
  const lat0 = latDeg * DEG;
  const y0 = Math.max(0, Math.floor((0.5 - (lat0 + r) / Math.PI) * h));
  const y1 = Math.min(h - 1, Math.ceil((0.5 - (lat0 - r) / Math.PI) * h));
  for (let y = y0; y <= y1; y++) {
    const lat = (0.5 - (y + 0.5) / h) * Math.PI;
    const cl = Math.cos(lat);
    const span = cl > 1e-3 ? Math.min(Math.PI, r / Math.max(cl, 1e-3) + 0.02) : Math.PI;
    const xc = ((lonDeg * DEG) / (2 * Math.PI) + 0.5) * w;
    const xs = span >= Math.PI ? 0 : Math.floor(xc - (span / (2 * Math.PI)) * w);
    const xe = span >= Math.PI ? w - 1 : Math.ceil(xc + (span / (2 * Math.PI)) * w);
    for (let xi = xs; xi <= xe; xi++) {
      const x = ((xi % w) + w) % w;
      const lon = ((x + 0.5) / w - 0.5) * 2 * Math.PI;
      const p = [cl * Math.cos(lon), cl * Math.sin(lon), Math.sin(lat)];
      const d = angDist(p, c);
      if (d <= r) fn(x, y, d / r, p);
    }
  }
}

// ---------------------------------------------------------------- crater field (shared by rocky bodies)
/**
 * Crater profile (fresh complex crater, normalised radius s = d/R): bowl floor, raised rim,
 * ejecta blanket decaying as s^-3 outside (Melosh 1989).
 */
function craterHeight(s) {
  if (s < 0.8) return -1 + 0.9 * (s / 0.8) ** 2;
  if (s < 1.0) return mix(-0.1, 0.35, smooth(0.8, 1.0, s));
  return 0.35 * Math.pow(s, -3) * smooth(2.5, 1.0, s);
}
function addCraters(height, albedo, w, h, rnd, { count, rMinDeg, rMaxDeg, slope = 2.2, fresh = 0.15, depth = 1 }) {
  for (let i = 0; i < count; i++) {
    // power-law size distribution N(>r) ∝ r^-slope
    const u = rnd();
    const r = rMinDeg * Math.pow(1 - u * (1 - Math.pow(rMinDeg / rMaxDeg, slope)), -1 / slope);
    const lat = Math.asin(2 * rnd() - 1) / DEG, lon = rnd() * 360 - 180;
    const isFresh = rnd() < fresh;
    const amp = depth * Math.min(1, 0.25 + r / rMaxDeg) * (isFresh ? 1 : 0.55 + 0.3 * rnd());
    forCap(w, h, lat, lon, r * DEG * 2.5, (x, y, s) => {
      const hS = craterHeight(s * 2.5);
      height[y * w + x] += amp * hS * 0.03 * Math.sqrt(r);
      if (albedo && isFresh) {
        const k = s * 2.5;
        const bright = k < 1 ? 0.12 * smooth(0.6, 1.0, k) : 0.12 * Math.pow(k, -2.5);
        albedo[y * w + x] += bright;
      }
    });
  }
}
/** Bright ray system (Tycho, Copernicus): streaks radiating up to several crater radii. */
function addRays(albedo, w, h, rnd, latDeg, lonDeg, rDeg, lengthFactor, strength) {
  const c = dirOf(latDeg, lonDeg);
  const nRays = 28;
  const az = Array.from({ length: nRays }, () => rnd() * 2 * Math.PI);
  const wid = Array.from({ length: nRays }, () => 0.02 + rnd() * 0.05);
  const len = Array.from({ length: nRays }, () => (0.5 + rnd()) * lengthFactor * rDeg * DEG);
  // local frame
  const north = [0, 0, 1];
  let e = [north[1] * c[2] - north[2] * c[1], north[2] * c[0] - north[0] * c[2], north[0] * c[1] - north[1] * c[0]];
  const en = Math.hypot(...e) || 1; e = e.map((v) => v / en);
  const n = [c[1] * e[2] - c[2] * e[1], c[2] * e[0] - c[0] * e[2], c[0] * e[1] - c[1] * e[0]];
  const maxLen = Math.max(...len);
  forCap(w, h, latDeg, lonDeg, maxLen, (x, y, s, p) => {
    const d = s * maxLen;
    if (d < rDeg * DEG) return;
    const a = Math.atan2(p[0] * n[0] + p[1] * n[1] + p[2] * n[2], p[0] * e[0] + p[1] * e[1] + p[2] * e[2]);
    let v = 0;
    for (let k = 0; k < nRays; k++) {
      let da = Math.abs(a - az[k]); da = Math.min(da, 2 * Math.PI - da);
      if (d < len[k]) v = Math.max(v, Math.exp(-((da / wid[k]) ** 2)) * (1 - d / len[k]));
    }
    albedo[y * w + x] += strength * v;
  });
}

function heightToBump(height, w, h) {
  let lo = Infinity, hi = -Infinity;
  for (const v of height) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const img = new Img(w, h, 1);
  for (let i = 0; i < w * h; i++) img.d[i] = (height[i] - lo) / (hi - lo || 1);
  return img;
}
function downsample(img, f) {
  const w = Math.floor(img.w / f), h = Math.floor(img.h / f);
  const o = new Img(w, h, img.ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < img.ch; c++) {
    let s = 0;
    for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += img.d[((y * f + j) * img.w + (x * f + i)) * img.ch + c];
    o.d[(y * w + x) * img.ch + c] = s / (f * f);
  }
  return o;
}

// ---------------------------------------------------------------- Earth
function rasterLand(w, h) {
  const topo = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../node_modules/world-atlas/land-50m.json"), "utf8"));
  const land = feature(topo, topo.objects.land);
  const mask = new Uint8Array(w * h);
  // even-odd scanline fill of every ring (handles holes: lakes / inland seas)
  const edges = [];
  const addRing = (ring) => {
    for (let i = 0; i < ring.length - 1; i++) {
      let [x0, y0] = ring[i], [x1, y1] = ring[i + 1];
      if (Math.abs(x1 - x0) > 180) continue; // antimeridian jump
      const px0 = ((x0 + 180) / 360) * w, py0 = ((90 - y0) / 180) * h, px1 = ((x1 + 180) / 360) * w, py1 = ((90 - y1) / 180) * h;
      if (py0 === py1) continue;
      edges.push(py0 < py1 ? [px0, py0, px1, py1] : [px1, py1, px0, py0]);
    }
  };
  for (const f of land.features) {
    const g = f.geometry;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
    for (const poly of polys) for (const ring of poly) addRing(ring);
  }
  for (let y = 0; y < h; y++) {
    const sy = y + 0.5;
    const xs = [];
    for (const [x0, y0, x1, y1] of edges) if (sy >= y0 && sy < y1) xs.push(x0 + ((sy - y0) / (y1 - y0)) * (x1 - x0));
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil(xs[k] - 0.5)), b = Math.min(w - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = a; x <= b; x++) mask[y * w + x] ^= 1;
    }
  }
  // Antarctica: the polygon is closed along the map edge; make sure the polar cap is land
  for (let y = Math.floor(h * (1 - 12 / 180)); y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = 1;
  return mask;
}
/** Cheap distance-to-coast field (in pixels) via two-pass chamfer transform. */
function coastDistance(mask, w, h, target) {
  const INF = 1e9;
  const d = new Float32Array(w * h).fill(INF);
  for (let i = 0; i < w * h; i++) if (mask[i] !== target) d[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (x > 0) d[i] = Math.min(d[i], d[i - 1] + 1); else d[i] = Math.min(d[i], d[i + w - 1] + 1);
    if (y > 0) d[i] = Math.min(d[i], d[i - w] + 1);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    if (x < w - 1) d[i] = Math.min(d[i], d[i + 1] + 1); else d[i] = Math.min(d[i], d[i - w + 1] + 1);
    if (y < h - 1) d[i] = Math.min(d[i], d[i + w] + 1);
  }
  return d;
}
function genEarth() {
  const w = Math.round(2048 * SCALE), h = w / 2;
  const mask = rasterLand(w, h);
  const dSea = coastDistance(mask, w, h, 1); // distance from land, for ocean pixels
  const dLand = coastDistance(mask, w, h, 0);
  const N = makeNoise(11), M = makeNoise(12);
  const img = new Img(w, h), rough = new Img(w / 2, h / 2, 1);
  const deep = hex("#06264d"), mid = hex("#0b3d78"), shallow = hex("#1f6f9a");
  const forest = hex("#21401f"), grass = hex("#4d6b2e"), steppe = hex("#8c8455"), desert = hex("#c2a36b"), tundra = hex("#6d6a58"), rock = hex("#6b5e4d"), snow = hex("#eef3f7");
  forSphere(w, h, (x, y, px, py, pz, lat) => {
    const i = y * w + x;
    const la = Math.abs(lat / DEG);
    const n1 = N.fbm(px * 3, py * 3, pz * 3, 6);
    const n2 = M.fbm(px * 9, py * 9, pz * 9, 4);
    let c;
    if (mask[i]) {
      // climate bands (Köppen-like by latitude) perturbed by noise; continental interior drier
      const interior = clamp(dLand[i] / (w / 50));
      const laW = la + n1 * 10; // wobble the climate belts
      const aridity = Math.exp(-(((laW - 23) / 10) ** 2)) * (0.55 + 0.75 * interior) + 0.3 * n1 + 0.35 * interior * smooth(30, 45, laW) * (1 - smooth(50, 58, laW));
      const wet = 0.95 * Math.exp(-((laW / 12) ** 2)) + 0.55 * smooth(38, 46, laW) * (1 - smooth(60, 68, laW)) - 0.35 * interior * smooth(30, 40, laW) * (1 - smooth(52, 60, laW));
      c = mix3(steppe, grass, clamp(wet + n2 * 0.5));
      c = mix3(c, forest, clamp(wet - 0.45 + n1));
      c = mix3(c, desert, clamp((aridity - 0.45) * 2.2));
      c = mix3(c, tundra, smooth(58, 68, la + n1 * 8));
      const mountains = M.ridged(px * 5, py * 5, pz * 5) - 0.62;
      c = mix3(c, rock, clamp(mountains * 1.3));
      const iceLine = (lat < 0 ? 62 : 70) + n1 * 6;
      // Greenland ice sheet (real extent, roughly 60–83°N, 73–12°W)
      const lonD = (x / w) * 360 - 180;
      const greenland = lat > 0 && la > 60 && lonD > -73 && lonD < -12 ? smooth(60, 63, la + n1 * 3) * smooth(0, 1, interior * 4) : 0;
      c = mix3(c, snow, Math.max(smooth(iceLine, iceLine + 4, la), greenland) + clamp((mountains - 0.25) * 2) * smooth(20, 50, la));
      c = c.map((v) => v * (0.92 + 0.25 * (mountains + 0.2)));
      c = c.map((v) => v * (0.9 + 0.2 * n2));
    } else {
      const shelf = Math.exp(-dSea[i] / (w / 400));
      c = mix3(mix3(deep, mid, 0.5 + n1 * 0.8), shallow, shelf * 0.7);
      // sea ice
      const ice = smooth(68, 74, la + n1 * 6);
      c = mix3(c, snow, ice * 0.92);
    }
    img.set(x, y, ...c);
    if (x % 2 === 0 && y % 2 === 0) rough.set(x / 2, y / 2, mask[i] ? 0.92 : 0.32 + 0.6 * smooth(68, 74, la + n1 * 6));
  });
  writeJpg("earth_day.jpg", img, 90);
  writeJpg("earth_rough.jpg", rough, 85);
  // ocean mask (used for freezing scenario and ocean-level visualisation)
  const om = new Img(w / 2, h / 2, 1);
  for (let y = 0; y < h / 2; y++) for (let x = 0; x < w / 2; x++) om.set(x, y, mask[2 * y * w + 2 * x] ? 0 : 1);
  writeJpg("earth_ocean.jpg", om, 90);
  // clouds: fbm with latitude structure (ITCZ, subtropical clear belts, storm tracks)
  const C = makeNoise(21), CW = makeNoise(22);
  const cl = new Img(w, h, 1);
  forSphere(w, h, (x, y, px, py, pz, lat) => {
    const la = Math.abs(lat / DEG);
    const wx = CW.fbm(px * 2, py * 2, pz * 2, 3) * 0.6;
    const n = C.fbm(px * 5 + wx, py * 5 - wx, pz * 9, 8);
    const fine = C.fbm(px * 22, py * 22, pz * 30, 4);
    const band = 0.5 * Math.exp(-((la / 7) ** 2)) - 0.45 * Math.exp(-(((la - 24) / 8) ** 2)) + 0.3 * Math.exp(-(((la - 55) / 12) ** 2));
    const v = n + 0.35 * fine + band * 0.35 - 0.06;
    cl.set(x, y, clamp(v * 2.4 + 0.12) ** 1.2);
  });
  writeJpg("earth_clouds.jpg", cl, 85);
}

// ---------------------------------------------------------------- Moon
const MARIA = [
  // [lat, lon, angular radius (deg)] — centres and sizes from the IAU/USGS nomenclature
  [32.8, -15.6, 17], [28, 17.5, 10.5], [8.5, 31.4, 13], [17, 59.1, 8.5], [-7.8, 51.3, 12], [-15.2, 35.5, 5.5],
  [-21.3, -16.6, 10], [-24.4, -38.6, 6.2], [13.3, 3.6, 4], [7.5, -30.9, 7.5], [-10, -23, 5],
  [18, -57, 20], [0, -55, 13], [30, -52, 13], [-5, -44, 10], [42, -62, 9], [-12, -62, 7],
  [56, -20, 5.5], [57, 0, 5.5], [56, 20, 5.5], [55, 40, 4.5], [1.3, 87, 5], [13.3, 86.1, 4], [-38.6, 93, 6], [-19.4, -94.7, 4], [27.3, 147.9, 3.5],
];
const BIG_CRATERS = [
  // [lat, lon, radius deg, rays?, dark floor?]
  [-43.3, -11.2, 1.45, true, false], [9.6, -20.1, 1.55, true, false], [8.1, -38, 0.55, true, false], [23.7, -47.4, 0.7, true, false],
  [51.6, -9.3, 1.65, false, true], [-58.4, -14.4, 3.7, false, false], [-5.2, -68.6, 2.8, false, true], [-9.4, -1.9, 2.5, false, false],
];
function genRocky(name, opts) {
  const w = Math.round((opts.w ?? 2048) * SCALE), h = w / 2;
  const rnd = mulberry32(opts.seed);
  const N = makeNoise(opts.seed), M = makeNoise(opts.seed + 1);
  const height = new Float32Array(w * h);
  const alb = new Float32Array(w * h);
  const tint = new Float32Array(w * h);
  forSphere(w, h, (x, y, px, py, pz) => {
    const i = y * w + x;
    height[i] = 0.06 * N.fbm(px * 4, py * 4, pz * 4, 7);
    alb[i] = opts.base + opts.contrast * N.fbm(px * 6 + 3, py * 6, pz * 6, 6);
    tint[i] = M.fbm(px * 2, py * 2, pz * 2, 4);
  });
  const mare = new Float32Array(w * h);
  if (opts.maria) {
    const warp = makeNoise(opts.seed + 7);
    for (const [la, lo, r] of opts.maria) {
      forCap(w, h, la, lo, r * 1.15 * DEG * 1.4, (x, y, s, p) => {
        const edge = s * 1.4 + 0.45 * warp.fbm(p[0] * 7, p[1] * 7, p[2] * 7, 5) + 0.15 * warp.fbm(p[0] * 30, p[1] * 30, p[2] * 30, 3);
        const k = 1 - smooth(0.7, 1.15, edge);
        const i = y * w + x;
        mare[i] = Math.max(mare[i], k);
      });
    }
  }
  if (opts.maria) {
    for (let i = 0; i < w * h; i++) {
      // maria: ~0.55× highland albedo, smoother (fewer craters survive the flooding)
      alb[i] = mix(alb[i], opts.mariaAlbedo + 0.25 * (alb[i] - opts.base), mare[i]);
      height[i] = mix(height[i], height[i] * 0.35 - 0.015, mare[i]);
    }
  }
  addCraters(height, alb, w, h, rnd, { count: Math.round((opts.craters ?? 3000) * SCALE), rMinDeg: 0.15 / SCALE ** 0.5, rMaxDeg: opts.rMax ?? 6, fresh: opts.fresh ?? 0.12 });
  for (const [la, lo, r, rays, dark] of opts.named ?? []) {
    forCap(w, h, la, lo, r * DEG * 2.5, (x, y, s) => {
      const k = s * 2.5, i = y * w + x;
      height[i] += 0.03 * Math.sqrt(r) * craterHeight(k);
      if (dark && k < 0.85) alb[i] = opts.mariaAlbedo;
      if (rays && k < 1.2) alb[i] += 0.12 * (1 - smooth(0.9, 1.2, k));
    });
    if (rays) addRays(alb, w, h, rnd, la, lo, r, 14, 0.07);
  }
  // shade slightly by slope so craters read in the albedo too (cosmetic; real lighting uses the bump map)
  const img = new Img(w, h);
  const c0 = hex(opts.colorA), c1 = hex(opts.colorB);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const dx = height[y * w + ((x + 1) % w)] - height[i];
    const a = clamp(alb[i] + dx * 4);
    const c = mix3(c0, c1, clamp(0.5 + tint[i] * 1.5));
    img.set(x, y, a * c[0] * 1.6, a * c[1] * 1.6, a * c[2] * 1.6);
  }
  writeJpg(`${name}.jpg`, img, 88);
  writeJpg(`${name}_bump.jpg`, downsample(heightToBump(height, w, h), 2), 85);
}

// ---------------------------------------------------------------- Mars
function genMars() {
  const w = Math.round(2048 * SCALE), h = w / 2;
  const N = makeNoise(31), W = makeNoise(32), rnd = mulberry32(33);
  const height = new Float32Array(w * h);
  const img = new Img(w, h);
  const bright = hex("#b8714a"), dark = hex("#5b4033"), dust = hex("#cf9b6c"), ice = hex("#f2efe9");
  const darkRegions = [[10, 70, 9], [46, -30, 12], [-25, -40, 15], [-4, 0, 7], [-20, 105, 13], [-25, 140, 15], [-30, -155, 13], [-28, -85, 5], [45, 110, 11], [-15, -15, 8], [5, 120, 7]];
  const basins = [[-42.4, 70.5, 18], [-49.7, -43.4, 9], [48, 110, 14]];
  const dark0 = new Float32Array(w * h);
  for (const [la, lo, r] of darkRegions) forCap(w, h, la, lo, r * DEG * 1.8, (x, y, s, p) => {
    const e = s * 1.8 + 0.9 * W.fbm(p[0] * 5, p[1] * 5, p[2] * 5, 5) + 0.25 * W.fbm(p[0] * 25, p[1] * 25, p[2] * 25, 3);
    dark0[y * w + x] = Math.max(dark0[y * w + x], 1 - smooth(0.55, 1.2, e));
  });
  forSphere(w, h, (x, y, px, py, pz) => { height[y * w + x] = 0.05 * N.fbm(px * 4, py * 4, pz * 4, 7); });
  for (const [la, lo, r] of basins) forCap(w, h, la, lo, r * DEG, (x, y, s) => { height[y * w + x] -= 0.08 * (1 - s * s); });
  // Tharsis bulge and volcanoes
  forCap(w, h, 0, -110, 30 * DEG, (x, y, s) => { height[y * w + x] += 0.08 * (1 - s * s); });
  for (const [la, lo, r, hgt] of [[18.65, -133.8, 3.5, 0.35], [-0.8, -120.1, 1.8, 0.2], [1.6, -112.6, 1.6, 0.2], [-8.4, -104.6, 1.8, 0.2], [32, 112.5, 2.5, 0.12]])
    forCap(w, h, la, lo, r * DEG * 2, (x, y, s) => { const k = s * 2; height[y * w + x] += hgt * (k < 0.15 ? 0.8 : Math.max(0, 1 - k) ** 1.5); });
  // Valles Marineris
  for (let k = 0; k <= 120; k++) {
    const la = mix(-6, -13, k / 120) + 0.8 * W.noise(k / 15, 0.3, 0.7), lo = mix(-100, -40, k / 120);
    const wid = 1.2 + 0.8 * Math.sin((k / 120) * Math.PI);
    forCap(w, h, la, lo, wid * DEG, (x, y, s) => { height[y * w + x] = Math.min(height[y * w + x], height[y * w + x] - 0.06 * (1 - s * s)); dark0[y * w + x] = Math.max(dark0[y * w + x], 0.35 * (1 - s)); });
  }
  addCraters(height, null, w, h, rnd, { count: Math.round(2200 * SCALE), rMinDeg: 0.2, rMaxDeg: 5, fresh: 0.05 });
  forSphere(w, h, (x, y, px, py, pz, lat) => {
    const i = y * w + x;
    const n = N.fbm(px * 8, py * 8, pz * 8, 5);
    const n2 = W.fbm(px * 3, py * 3, pz * 3, 4);
    let c = mix3(bright, dust, clamp(0.5 + n * 1.4 + n2));
    c = mix3(c, dark, clamp(dark0[i] * 0.8 + n * 0.25));
    const la = lat / DEG;
    const cap = la > 0 ? smooth(78, 82, la + 3 * n) : smooth(-80, -84, la - 3 * n) ;
    const capS = la < 0 ? smooth(80, 84, -la + 3 * n) : 0;
    c = mix3(c, ice, Math.max(la > 0 ? cap : 0, capS));
    const dx = height[y * w + ((x + 1) % w)] - height[i];
    img.set(x, y, ...c.map((v) => v * (1 + dx * 6)));
  });
  writeJpg("mars.jpg", img, 88);
  writeJpg("mars_bump.jpg", downsample(heightToBump(height, w, h), 2), 85);
}

// ---------------------------------------------------------------- gas giants
function genBands(name, { seed, bands, stretch = 14, warp = 3.5, turbulence = 1, spots = [], w0 = 2048 }) {
  const w = Math.round(w0 * SCALE), h = w / 2;
  const N = makeNoise(seed), T = makeNoise(seed + 1);
  const img = new Img(w, h);
  const cols = bands.map(([lat, c]) => [lat, hex(c)]);
  const colorAt = (latDeg) => {
    for (let k = 0; k < cols.length - 1; k++) {
      const [l0, c0] = cols[k], [l1, c1] = cols[k + 1];
      if (latDeg <= l0 && latDeg >= l1) return mix3(c0, c1, smooth(0, 1, (l0 - latDeg) / (l0 - l1)));
    }
    return latDeg > cols[0][0] ? cols[0][1] : cols[cols.length - 1][1];
  };
  forSphere(w, h, (x, y, px, py, pz, lat) => {
    const latDeg = lat / DEG;
    const wv = N.fbm(px * 3, py * 3, pz * stretch, 6) * warp * turbulence;
    const t = T.fbm(px * 10 + wv * 0.3, py * 10, pz * stretch * 3, 5);
    let c = colorAt(latDeg + wv + t * 1.2 * turbulence);
    c = c.map((v) => v * (0.94 + 0.12 * t));
    img.set(x, y, ...c);
  });
  for (const s of spots) {
    forCap(w, h, s.lat, s.lon, s.r * DEG, (x, y, d, p) => {
      const sw = 0.25 * T.fbm(p[0] * 20, p[1] * 20, p[2] * 20, 4);
      const k = 1 - smooth(0.6, 1.0, d + sw);
      const ring = Math.exp(-(((d - 0.7) / 0.12) ** 2)) * 0.3;
      const o = (y * w + x) * 3;
      const c = hex(s.color);
      for (let ch = 0; ch < 3; ch++) img.d[o + ch] = mix(img.d[o + ch], c[ch] * (1 - ring * 0.4) * (0.9 + 0.2 * sw), k * s.opacity);
    });
  }
  writeJpg(`${name}.jpg`, img, 88);
}

function genSaturnRings() {
  const w = 1024, h = 16;
  const img = new Img(w, h, 4);
  const N = makeNoise(61);
  // radial coordinate: 74 500 km (inner C ring) → 140 300 km (F ring)
  const r0 = 74_500, r1 = 140_300;
  for (let x = 0; x < w; x++) {
    const r = r0 + ((x + 0.5) / w) * (r1 - r0);
    let op = 0, col = [0.8, 0.75, 0.66];
    if (r < 92_000) { op = 0.12 + 0.08 * Math.sin(r / 600); col = [0.55, 0.52, 0.48]; }
    else if (r < 117_580) { op = 0.75 + 0.2 * Math.sin(r / 900) * Math.cos(r / 2300); col = [0.92, 0.85, 0.72]; }
    else if (r < 122_170) { op = 0.04; col = [0.4, 0.38, 0.35]; }
    else if (r < 136_775) { op = 0.5 + 0.1 * Math.sin(r / 700); col = [0.85, 0.8, 0.7]; if (Math.abs(r - 133_589) < 170) op = 0.02; if (Math.abs(r - 136_505) < 25) op = 0.05; }
    else if (Math.abs(r - 140_180) < 180) { op = 0.5; col = [0.9, 0.88, 0.85]; }
    op *= 0.9 + 0.2 * N.noise(r / 300, 0.5, 0.5);
    for (let y = 0; y < h; y++) img.set(x, y, ...col, clamp(op));
  }
  writePng("saturn_rings.png", img);
}

// ---------------------------------------------------------------- icy & special moons
function genIcy(name, { seed, base, lineae, color2 }) {
  const w = Math.round(1024 * SCALE), h = w / 2;
  const N = makeNoise(seed);
  const rnd = mulberry32(seed + 3);
  const img = new Img(w, h);
  const lines = Array.from({ length: lineae }, () => ({ n: [rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1], w: 0.004 + rnd() * 0.01 }));
  for (const l of lines) { const m = Math.hypot(...l.n); l.n = l.n.map((v) => v / m); }
  const b = hex(base), c2 = hex(color2);
  forSphere(w, h, (x, y, px, py, pz) => {
    const n = N.fbm(px * 5, py * 5, pz * 5, 6);
    let c = mix3(b, c2, clamp(0.4 + n * 1.5));
    for (const l of lines) {
      const d = Math.abs(px * l.n[0] + py * l.n[1] + pz * l.n[2] + 0.05 * N.noise(px * 20, py * 20, pz * 20));
      if (d < l.w) c = mix3(c, c2, 0.6 * (1 - d / l.w));
    }
    img.set(x, y, ...c);
  });
  writeJpg(`${name}.jpg`, img, 88);
}
function genIo() {
  const w = Math.round(1024 * SCALE), h = w / 2;
  const N = makeNoise(71), rnd = mulberry32(72);
  const img = new Img(w, h);
  const spots = Array.from({ length: 70 }, () => ({ la: Math.asin(2 * rnd() - 1) / DEG, lo: rnd() * 360 - 180, r: 0.6 + rnd() * 3, c: rnd() < 0.5 ? hex("#2a1c10") : rnd() < 0.5 ? hex("#b8441c") : hex("#f4f0d8") }));
  forSphere(w, h, (x, y, px, py, pz, lat) => {
    const n = N.fbm(px * 6, py * 6, pz * 6, 6);
    let c = mix3(hex("#d9c35a"), hex("#c9a046"), clamp(0.5 + n * 2));
    c = mix3(c, hex("#9a7a52"), smooth(55, 75, Math.abs(lat / DEG)));
    img.set(x, y, ...c);
  });
  for (const s of spots) forCap(w, h, s.la, s.lo, s.r * DEG, (x, y, d) => {
    const o = (y * w + x) * 3, k = 1 - smooth(0.5, 1, d);
    for (let ch = 0; ch < 3; ch++) img.d[o + ch] = mix(img.d[o + ch], s.c[ch], k * 0.85);
  });
  writeJpg("io.jpg", img, 88);
}
function genPluto() {
  const w = Math.round(1024 * SCALE), h = w / 2;
  const N = makeNoise(81);
  const img = new Img(w, h);
  forSphere(w, h, (x, y, px, py, pz, lat) => {
    const n = N.fbm(px * 5, py * 5, pz * 5, 6);
    let c = mix3(hex("#c8a27a"), hex("#6b4532"), clamp(0.5 + n * 2 - smooth(-10, -40, lat / DEG) * 0.4));
    img.set(x, y, ...c);
  });
  // Tombaugh Regio ("the heart") centred near 15°N 175°E
  forCap(w, h, 25, 160, 18 * DEG, (x, y, d) => { const o = (y * w + x) * 3, k = 1 - smooth(0.7, 1, d); for (let ch = 0; ch < 3; ch++) img.d[o + ch] = mix(img.d[o + ch], 0.93, k); });
  forCap(w, h, 5, 185, 14 * DEG, (x, y, d) => { const o = (y * w + x) * 3, k = 1 - smooth(0.7, 1, d); for (let ch = 0; ch < 3; ch++) img.d[o + ch] = mix(img.d[o + ch], 0.9, k); });
  writeJpg("pluto.jpg", img, 88);
}
function genSun() {
  const w = Math.round(1024 * SCALE), h = w / 2;
  const N = makeNoise(91), G = makeNoise(92);
  const img = new Img(w, h);
  forSphere(w, h, (x, y, px, py, pz) => {
    const gran = 1 - Math.abs(G.noise(px * 60, py * 60, pz * 60));
    const n = N.fbm(px * 6, py * 6, pz * 6, 5);
    const v = 0.78 + 0.18 * gran * gran + 0.08 * n;
    img.set(x, y, v * 1.0, v * 0.72, v * 0.32);
  });
  writeJpg("sun.jpg", img, 88);
}
function genSolid(name, a, b, seed, scale = 4) {
  const w = Math.round(1024 * SCALE), h = w / 2;
  const N = makeNoise(seed);
  const img = new Img(w, h);
  forSphere(w, h, (x, y, px, py, pz, lat) => {
    const n = N.fbm(px * scale, py * scale, pz * scale * 2, 6);
    const band = 0.04 * Math.sin(lat * 9 + n * 2);
    img.set(x, y, ...mix3(hex(a), hex(b), clamp(0.5 + n + band)));
  });
  writeJpg(`${name}.jpg`, img, 88);
}

// ---------------------------------------------------------------- sky
function eclipticFromEquatorial(raDeg, decDeg) {
  const eps = 23.4393 * DEG;
  const ra = raDeg * DEG, dec = decDeg * DEG;
  const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec);
  return [x, y * Math.cos(eps) + z * Math.sin(eps), -y * Math.sin(eps) + z * Math.cos(eps)];
}
function genSky() {
  const w = Math.round(4096 * SCALE), h = w / 2;
  const img = new Img(w, h);
  const N = makeNoise(101), D = makeNoise(102), rnd = mulberry32(103);
  const ngp = eclipticFromEquatorial(192.8595, 27.1283);
  const gc = eclipticFromEquatorial(266.405, -28.936);
  const gy = [ngp[1] * gc[2] - ngp[2] * gc[1], ngp[2] * gc[0] - ngp[0] * gc[2], ngp[0] * gc[1] - ngp[1] * gc[0]];
  // texture u ↔ three.js sphere φ; ecliptic longitude λ = φ + π (see render/sky.ts)
  const dirAt = (x, y) => {
    const phi = ((x + 0.5) / w) * 2 * Math.PI, theta = ((y + 0.5) / h) * Math.PI;
    const lam = phi + Math.PI, beta = Math.PI / 2 - theta;
    return [Math.cos(beta) * Math.cos(lam), Math.cos(beta) * Math.sin(lam), Math.sin(beta)];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = dirAt(x, y);
    const b = Math.asin(clamp(p[0] * ngp[0] + p[1] * ngp[1] + p[2] * ngp[2], -1, 1));
    const l = Math.atan2(p[0] * gy[0] + p[1] * gy[1] + p[2] * gy[2], p[0] * gc[0] + p[1] * gc[1] + p[2] * gc[2]);
    const bulge = Math.exp(-((l / (35 * DEG)) ** 2)) * Math.exp(-((b / (10 * DEG)) ** 2));
    const disk = Math.exp(-((b / (7 * DEG)) ** 2)) * (0.55 + 0.45 * Math.cos(l / 2) ** 2);
    const n = N.fbm(p[0] * 6, p[1] * 6, p[2] * 6, 6);
    const dust = smooth(-0.05, 0.25, D.fbm(p[0] * 9, p[1] * 9, p[2] * 9, 5)) * Math.exp(-((b / (3.5 * DEG)) ** 2));
    const glow = clamp((disk * 0.2 + bulge * 0.3) * (0.65 + 0.9 * n) * (1 - 0.75 * dust));
    img.set(x, y, glow * 0.85 + 0.006, glow * 0.83 + 0.007, glow * 0.95 + 0.012);
  }
  // stars: N(<m) grows ~ ×3 per magnitude; brighter near the galactic plane
  const nStars = Math.round(26_000 * SCALE * SCALE);
  for (let k = 0; k < nStars; k++) {
    const z = 2 * rnd() - 1, a = rnd() * 2 * Math.PI;
    let p = [Math.sqrt(1 - z * z) * Math.cos(a), Math.sqrt(1 - z * z) * Math.sin(a), z];
    const b = Math.asin(p[0] * ngp[0] + p[1] * ngp[1] + p[2] * ngp[2]);
    if (rnd() > 0.35 + 0.65 * Math.exp(-((b / (18 * DEG)) ** 2))) continue;
    const m = 6.5 - Math.log(1 / Math.max(rnd(), 1e-6)) / Math.log(3) * 1.0;
    const flux = Math.pow(10, -0.4 * (m - 2.6));
    const T = 3000 + Math.pow(rnd(), 1.8) * 22_000;
    const col = T < 4000 ? [1, 0.75, 0.55] : T < 5500 ? [1, 0.9, 0.75] : T < 7500 ? [1, 0.97, 0.92] : T < 10_000 ? [0.9, 0.93, 1] : [0.75, 0.83, 1];
    const lam = Math.atan2(p[1], p[0]), beta = Math.asin(p[2]);
    const phi = (((lam - Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const cx = (phi / (2 * Math.PI)) * w, cy = ((Math.PI / 2 - beta) / Math.PI) * h;
    const rad = 0.7 + Math.min(2.2, Math.sqrt(flux) * 1.6);
    const stretch = 1 / Math.max(Math.cos(beta), 0.05);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -Math.ceil(3 * stretch); dx <= Math.ceil(3 * stretch); dx++) {
      const X = ((Math.floor(cx) + dx) % w + w) % w, Y = Math.floor(cy) + dy;
      if (Y < 0 || Y >= h) continue;
      const r2 = ((dx / stretch) ** 2 + dy * dy) / (rad * rad);
      const v = Math.min(1.2, flux) * Math.exp(-r2 * 2.2);
      if (v < 0.004) continue;
      const o = (Y * w + X) * 3;
      for (let ch = 0; ch < 3; ch++) img.d[o + ch] += v * col[ch];
    }
  }
  writeJpg("sky.jpg", img, 90);
}

// ---------------------------------------------------------------- run
const JOBS = {
  earth: genEarth,
  moon: () => genRocky("moon", { seed: 41, base: 0.36, contrast: 0.12, colorA: "#8d8a84", colorB: "#a19c92", maria: MARIA, mariaAlbedo: 0.2, named: BIG_CRATERS, craters: 4200, fresh: 0.1 }),
  mercury: () => genRocky("mercury", { seed: 51, base: 0.32, contrast: 0.12, colorA: "#7e7a75", colorB: "#958f86", craters: 5200, fresh: 0.18, rMax: 9 }),
  mars: genMars,
  jupiter: () => genBands("jupiter", { seed: 111, bands: [[90, "#7d7a73"], [45, "#8f8574"], [36, "#c7b79a"], [31, "#9a7756"], [24, "#e3d6bd"], [17, "#a3714c"], [7, "#efe6d2"], [-7, "#e8dcc3"], [-20, "#9c6a45"], [-27, "#e2d4b8"], [-34, "#a07c5a"], [-45, "#c9bba0"], [-90, "#7c786f"]], spots: [{ lat: -22, lon: 20, r: 8, color: "#c0603a", opacity: 0.85 }, { lat: -33, lon: -60, r: 2, color: "#f2eee4", opacity: 0.7 }] }),
  saturn: () => genBands("saturn", { seed: 121, bands: [[90, "#9a9273"], [60, "#b9ad86"], [40, "#d7c79c"], [20, "#e4d4a8"], [0, "#eadcb2"], [-20, "#e0cfa0"], [-40, "#cfbd8f"], [-60, "#b7a77f"], [-90, "#9b9172"]], turbulence: 0.35 }),
  rings: genSaturnRings,
  uranus: () => genBands("uranus", { seed: 131, bands: [[90, "#b9e3e6"], [0, "#9fd3db"], [-90, "#a9dbe1"]], turbulence: 0.15, w0: 1024 }),
  neptune: () => genBands("neptune", { seed: 141, bands: [[90, "#3c5fbf"], [30, "#4a6fd0"], [0, "#3f64c8"], [-25, "#5a7fdb"], [-90, "#3456b0"]], turbulence: 0.6, spots: [{ lat: -20, lon: 40, r: 6, color: "#1d2e70", opacity: 0.8 }], w0: 1024 }),
  venus: () => genBands("venus", { seed: 151, bands: [[90, "#d9c49a"], [0, "#e8d3a6"], [-90, "#d6c095"]], turbulence: 0.7, stretch: 6, w0: 1024 }),
  titan: () => genSolid("titan", "#b07a2e", "#d6a14a", 161, 3),
  io: genIo,
  europa: () => genIcy("europa", { seed: 171, base: "#e8e0d2", color2: "#9b5b3c", lineae: 60 }),
  ganymede: () => genRocky("ganymede", { seed: 181, base: 0.34, contrast: 0.16, colorA: "#7a6e62", colorB: "#a49a8e", craters: 2500, fresh: 0.25, w: 1024 }),
  callisto: () => genRocky("callisto", { seed: 191, base: 0.22, contrast: 0.08, colorA: "#5b5249", colorB: "#7a7065", craters: 5000, fresh: 0.3, w: 1024 }),
  pluto: genPluto,
  rock: () => genRocky("rock", { seed: 201, base: 0.28, contrast: 0.14, colorA: "#6e675e", colorB: "#857c70", craters: 900, fresh: 0.1, w: 1024, rMax: 14 }),
  comet: () => genRocky("comet", { seed: 211, base: 0.12, contrast: 0.06, colorA: "#3a3633", colorB: "#4e4842", craters: 300, fresh: 0.05, w: 512, rMax: 18 }),
  ice: () => genIcy("ice", { seed: 221, base: "#dfe9f1", color2: "#a8bccb", lineae: 25 }),
  sun: genSun,
  sky: genSky,
};
const t0 = Date.now();
for (const [k, fn] of Object.entries(JOBS)) {
  if (ONLY && !ONLY.has(k)) continue;
  const t = Date.now();
  fn();
  console.log(`${k}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
}
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s → ${OUT}`);

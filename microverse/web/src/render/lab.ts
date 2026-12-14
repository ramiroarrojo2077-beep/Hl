/**
 * LabRenderer — the interactive 3D laboratory.
 *
 * The renderer never computes physics: each frame it receives a fractional frame index from the
 * playback clock and asks the scene module for that instant of the engine output. Coordinates are
 * "floating origin": the focused body sits at the world origin and everything else is placed
 * relative to it in float64 before conversion to float32, so planetary and interplanetary scales
 * coexist without jitter (plus a logarithmic depth buffer).
 *
 * Physics frame (x, y, z = ecliptic north) → three.js (x, z, −y).
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { SimOutput } from "../engines/types";
import type { ScenarioSpec } from "../protocol/schema";
import type { Timeline } from "../sim/playback";
import { makeEclipseUniforms, type EclipseUniforms } from "./materials";
import { setMaxAnisotropy, tex } from "./textures";

export type Quality = "basic" | "intermediate" | "advanced";

export interface ViewOptions {
  trails: boolean;
  vectors: boolean;
  labels: boolean;
  /** Visual-only exaggeration of body radii (distances stay real). */
  radiusScale: number;
  /** Show the control (real-system) run as ghost trails when available. */
  ghosts: boolean;
  /** Relativity: view from the ship or from the Earth frame. */
  frame: "ship" | "earth";
}

export const DEFAULT_VIEW: ViewOptions = { trails: true, vectors: false, labels: true, radiusScale: 1, ghosts: true, frame: "ship" };

export interface PropertyRow { label: string; value: string; origin?: "computed" | "reference" | "visual" }
export interface HudItem { label: string; value: string }
export interface Selectable { id: string; name: string; object: THREE.Object3D }

export interface LabContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  renderer: THREE.WebGLRenderer;
  out: SimOutput;
  spec: ScenarioSpec;
  tl: Timeline;
  quality: Quality;
  view: ViewOptions;
  labels: LabelLayer;
  ecl: EclipseUniforms;
  sky: SkyDome;
  /** Seconds since the renderer started (for purely cosmetic animation such as solar granulation). */
  clock: number;
}

export interface SceneModule {
  init(ctx: LabContext): void;
  update(f: number, ctx: LabContext): void;
  selectables(): Selectable[];
  describe(id: string, f: number): PropertyRow[];
  hud(f: number): HudItem[];
  /** Bodies or points the camera can follow. */
  focusTargets(): { id: string; name: string }[];
  setFocus(id: string, ctx: LabContext): void;
  /** Camera presets the scene supports (id → label). */
  cameraPresets(): { id: string; label: string }[];
  applyCameraPreset(id: string, ctx: LabContext): void;
  /** Notes shown in the viewer legend (e.g. "Radios ×100"). */
  legend(): string[];
  dispose(): void;
}

// ------------------------------------------------------------------ labels
export class LabelLayer {
  private items = new Map<string, { el: HTMLDivElement; pos: THREE.Vector3 | null; visible: boolean }>();
  enabled = true;
  constructor(readonly root: HTMLElement) {}
  set(id: string, text: string, cls = "") {
    let it = this.items.get(id);
    if (!it) {
      const el = document.createElement("div");
      el.className = "lab-label " + cls;
      this.root.appendChild(el);
      it = { el, pos: null, visible: true };
      this.items.set(id, it);
    }
    if (it.el.textContent !== text) it.el.textContent = text;
    return it;
  }
  place(id: string, pos: THREE.Vector3 | null) {
    const it = this.items.get(id);
    if (it) it.pos = pos ? (it.pos ?? new THREE.Vector3()).copy(pos) : null;
  }
  mark(id: string, cls: string, on: boolean) {
    this.items.get(id)?.el.classList.toggle(cls, on);
  }
  remove(id: string) {
    const it = this.items.get(id);
    if (it) { it.el.remove(); this.items.delete(id); }
  }
  update(camera: THREE.Camera, w: number, h: number) {
    const v = new THREE.Vector3();
    for (const it of this.items.values()) {
      let show = this.enabled && !!it.pos;
      if (show) {
        v.copy(it.pos!).project(camera);
        show = v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
        if (show) it.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -150%)`;
      }
      if (show !== it.visible) { it.el.style.display = show ? "" : "none"; it.visible = show; }
    }
  }
  clear() { for (const id of [...this.items.keys()]) this.remove(id); }
}

// ------------------------------------------------------------------ sky
/** Star background in ecliptic coordinates; supports relativistic aberration + Doppler. */
export class SkyDome {
  readonly mesh: THREE.Mesh;
  readonly uniforms = {
    map: { value: null as THREE.Texture | null },
    uBeta: { value: 0 },
    uDir: { value: new THREE.Vector3(1, 0, 0) },
    uBrightness: { value: 1 },
  };
  constructor() {
    const t = tex("sky.jpg");
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    this.uniforms.map.value = t;
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 32),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
            gl_Position = p.xyww;
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map; uniform float uBeta; uniform vec3 uDir; uniform float uBrightness;
          varying vec3 vDir;
          const float PI = 3.141592653589793;
          vec3 sampleSky(vec3 d) {
            // three (X,Y,Z) -> physics (X,-Z,Y); texture u <-> ecliptic longitude - pi
            vec3 p = vec3(d.x, -d.z, d.y);
            float lam = atan(p.y, p.x);
            float bet = asin(clamp(p.z, -1.0, 1.0));
            float u = fract((lam - PI) / (2.0 * PI));
            return texture2D(map, vec2(u, 0.5 + bet / PI)).rgb;
          }
          void main() {
            vec3 d = normalize(vDir);
            if (uBeta <= 0.0) { gl_FragColor = vec4(sampleSky(d) * uBrightness, 1.0); return; }
            // observed direction d (ship frame) -> emission direction in the rest frame (inverse aberration)
            float c = dot(d, uDir);
            float cr = (c - uBeta) / (1.0 - uBeta * c);
            vec3 perp = d - c * uDir;
            float pl = length(perp);
            vec3 src = pl > 1e-6 ? cr * uDir + sqrt(max(0.0, 1.0 - cr * cr)) * perp / pl : sign(c) * uDir;
            float g = 1.0 / sqrt(1.0 - uBeta * uBeta);
            float D = 1.0 / (g * (1.0 - uBeta * c)); // Doppler factor for light arriving from d
            vec3 col = sampleSky(src);
            // bolometric intensity ~ D^4; colour: perceptual approximation of the spectral shift
            float I = pow(D, 4.0);
            vec3 shift = D > 1.0 ? mix(col, vec3(0.55, 0.7, 1.0) * dot(col, vec3(0.33)), clamp(log(D) * 0.7, 0.0, 1.0))
                                 : mix(col, vec3(1.0, 0.45, 0.25) * dot(col, vec3(0.33)), clamp(-log(D) * 0.7, 0.0, 1.0));
            gl_FragColor = vec4(min(shift * I, vec3(4.0)) * uBrightness, 1.0);
          }`,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
  }
}

// ------------------------------------------------------------------ renderer
export interface LabCallbacks {
  onHud?: (items: HudItem[]) => void;
  onSelect?: (id: string | null) => void;
  onError?: (message: string, recoverable: boolean) => void;
}

export class LabRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private composer?: EffectComposer;
  private bloom?: UnrealBloomPass;
  readonly labels: LabelLayer;
  private module?: SceneModule;
  private ctx?: LabContext;
  private raf = 0;
  private lastHud = 0;
  private startTime = performance.now();
  private resizeObs: ResizeObserver;
  readonly sky = new SkyDome();
  selected: string | null = null;
  getFrame: () => number = () => 0;
  view: ViewOptions = { ...DEFAULT_VIEW };
  private lost = false;

  constructor(private canvas: HTMLCanvasElement, labelRoot: HTMLElement, public quality: Quality, private cb: LabCallbacks = {}) {
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== "basic", logarithmicDepthBuffer: true, powerPreference: "high-performance" });
    } catch (e) {
      throw new Error("No se pudo iniciar WebGL en este dispositivo: " + (e instanceof Error ? e.message : e));
    }
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(Math.min(dpr, quality === "basic" ? 1 : quality === "intermediate" ? 1.5 : 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    setMaxAnisotropy(Math.min(this.renderer.capabilities.getMaxAnisotropy(), quality === "advanced" ? 8 : 4));
    this.camera = new THREE.PerspectiveCamera(45, 1, 1e-4, 1e13);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.zoomSpeed = 1.2;
    this.controls.rotateSpeed = 0.6;
    this.labels = new LabelLayer(labelRoot);
    this.scene.add(this.sky.mesh);
    canvas.addEventListener("webglcontextlost", this.onLost, false);
    canvas.addEventListener("webglcontextrestored", this.onRestored, false);
    this.attachPicking();
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(canvas.parentElement ?? canvas);
    this.setupComposer();
    this.resize();
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    cancelAnimationFrame(this.raf);
    this.cb.onError?.("Se perdió el contexto gráfico (memoria de GPU). Tocá «Reintentar» o bajá la calidad.", true);
  };
  private onRestored = () => {
    this.lost = false;
    this.start();
  };

  private setupComposer() {
    if (this.quality === "basic") { this.composer = undefined; return; }
    const size = this.renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.55, 0.6, 0.85);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  setQuality(q: Quality) {
    if (q === this.quality) return;
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(Math.min(dpr, q === "basic" ? 1 : q === "intermediate" ? 1.5 : 2));
    this.composer?.dispose();
    this.setupComposer();
    this.resize();
  }

  resize() {
    const el = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  load(module: SceneModule, out: SimOutput, spec: ScenarioSpec, tl: Timeline) {
    this.unload();
    // shared state a previous scene may have changed
    this.sky.uniforms.uBeta.value = 0;
    this.sky.mesh.visible = true;
    this.scene.fog = null;
    this.module = module;
    this.ctx = {
      scene: this.scene, camera: this.camera, controls: this.controls, renderer: this.renderer,
      out, spec, tl, quality: this.quality, view: this.view, labels: this.labels, ecl: makeEclipseUniforms(), sky: this.sky, clock: 0,
    };
    module.init(this.ctx);
    this.start();
  }

  unload() {
    cancelAnimationFrame(this.raf);
    this.module?.dispose();
    this.module = undefined;
    this.labels.clear();
    this.selected = null;
  }

  get scenesModule() { return this.module; }

  setView(v: Partial<ViewOptions>) {
    Object.assign(this.view, v);
    this.labels.enabled = this.view.labels;
  }

  start() {
    cancelAnimationFrame(this.raf);
    const loop = () => {
      if (this.lost) return;
      this.raf = requestAnimationFrame(loop);
      this.renderOnce();
    };
    this.raf = requestAnimationFrame(loop);
  }

  renderOnce() {
    if (!this.module || !this.ctx) return;
    const f = this.getFrame();
    this.ctx.clock = (performance.now() - this.startTime) / 1000;
    try {
      this.module.update(f, this.ctx);
    } catch (e) {
      console.error(e);
      this.cb.onError?.("Error al dibujar la escena: " + (e instanceof Error ? e.message : e), true);
      cancelAnimationFrame(this.raf);
      return;
    }
    this.controls.update();
    this.sky.mesh.position.copy(this.camera.position);
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    const size = this.renderer.getSize(new THREE.Vector2());
    this.labels.update(this.camera, size.x, size.y);
    const now = performance.now();
    if (this.cb.onHud && now - this.lastHud > 120) {
      this.lastHud = now;
      this.cb.onHud(this.module.hud(f));
    }
  }

  focus(id: string) { if (this.module && this.ctx) this.module.setFocus(id, this.ctx); }
  cameraPreset(id: string) { if (this.module && this.ctx) this.module.applyCameraPreset(id, this.ctx); }

  private attachPicking() {
    const ray = new THREE.Raycaster();
    let down: { x: number; y: number; t: number } | null = null;
    this.canvas.addEventListener("pointerdown", (e) => (down = { x: e.clientX, y: e.clientY, t: performance.now() }));
    this.canvas.addEventListener("pointerup", (e) => {
      if (!down || !this.module) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const quick = performance.now() - down.t < 350;
      down = null;
      if (moved > 8 || !quick) return;
      const r = this.canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
      ray.params.Points = { threshold: 0.5 };
      const sel = this.module.selectables();
      const hits = ray.intersectObjects(sel.map((s) => s.object), true);
      let id: string | null = null;
      if (hits.length) {
        let o: THREE.Object3D | null = hits[0].object;
        while (o && !id) { id = sel.find((s) => s.object === o)?.id ?? null; o = o.parent; }
      }
      this.select(id);
    });
  }

  /** Select an object by id (from a tap or from the UI); null clears the selection. */
  select(id: string | null) {
    if (this.selected) this.labels.mark(`b:${this.selected}`, "selected", false);
    this.selected = id;
    if (id) this.labels.mark(`b:${id}`, "selected", true);
    this.cb.onSelect?.(id);
  }

  describe(id: string): PropertyRow[] { return this.module ? this.module.describe(id, this.getFrame()) : []; }

  /** Capture the current view as a PNG data URL (share/export). */
  snapshot(): string {
    this.renderOnce();
    return this.renderer.domElement.toDataURL("image/png");
  }

  dispose() {
    this.unload();
    this.resizeObs.disconnect();
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onRestored);
    this.controls.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
  }
}

// ------------------------------------------------------------------ helpers for scene modules
export const toThree = (x: number, y: number, z: number, out = new THREE.Vector3()) => out.set(x, z, -y);

export function disposeObject(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose?.();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
    else mat?.dispose?.();
  });
  o.parent?.remove(o);
}

/** Smoothly move the orbit camera to look at the origin from a given distance. */
/** Camera distance at which a sphere of this radius fits the narrower field-of-view axis. */
export function fitDistance(ctx: LabContext, radius: number, margin = 1.2): number {
  const vHalf = THREE.MathUtils.degToRad(ctx.camera.fov / 2);
  const half = Math.min(vHalf, Math.atan(Math.tan(vHalf) * ctx.camera.aspect));
  return (radius / Math.sin(half)) * margin;
}

export function frameCamera(ctx: LabContext, distance: number, dir?: THREE.Vector3) {
  const d = dir ? dir.clone().normalize() : ctx.camera.position.clone().sub(ctx.controls.target).normalize();
  if (!Number.isFinite(d.x) || d.lengthSq() < 0.5) d.set(0.3, 0.45, 1).normalize();
  ctx.controls.target.set(0, 0, 0);
  ctx.camera.position.copy(d.multiplyScalar(distance));
  ctx.controls.minDistance = 1e-6;
  ctx.controls.maxDistance = 1e12;
  ctx.controls.update();
}

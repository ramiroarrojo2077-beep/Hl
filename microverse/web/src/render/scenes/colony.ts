/**
 * Colony scene: a settlement on another world built from procedural models sized by computed data
 * (dome radius, solar-field area), real sky conditions (atmosphere or vacuum, solar flux, apparent
 * Sun size) and the side-by-side throw computed with drag on that world and on Earth.
 */
import * as THREE from "three";
import type { SimOutput } from "../../engines/types";
import { seriesAt } from "../../sim/playback";
import { fmtDistance, fmtNum } from "../../core/format";
import { buildings, dome, rover, solarField, terrainGeometry } from "../models/procedural";
import { radialTexture, tiled } from "../textures";
import { disposeObject, fitDistance, frameCamera, type HudItem, type LabContext, type PropertyRow, type SceneModule, type Selectable } from "../lab";
import { getCatalogBody } from "../../catalog/bodies";

const LOOK: Record<string, { a: string; b: string; sky?: [string, string]; relief: number; craters: number }> = {
  mars: { a: "#9a5a3a", b: "#c48a5c", sky: ["#c9a27e", "#6f5544"], relief: 40, craters: 60 },
  moon: { a: "#6f6c68", b: "#9b968e", relief: 30, craters: 140 },
  mercury: { a: "#6a6660", b: "#8e877e", relief: 35, craters: 160 },
  titan: { a: "#6a4a28", b: "#8f6a3a", sky: ["#d79a4a", "#8a5a25"], relief: 20, craters: 6 },
  venus: { a: "#6b4c2e", b: "#8a6a45", sky: ["#e4b46a", "#9a6a35"], relief: 25, craters: 4 },
  europa: { a: "#cfc6b8", b: "#a88d76", relief: 10, craters: 10 },
  ganymede: { a: "#6d655c", b: "#958b80", relief: 25, craters: 90 },
  callisto: { a: "#4e4740", b: "#6c645a", relief: 25, craters: 160 },
  io: { a: "#c9ad4a", b: "#9a7d38", relief: 30, craters: 0 },
  pluto: { a: "#b59472", b: "#e8ded2", relief: 30, craters: 30 },
  ceres: { a: "#4c4a47", b: "#6a6763", relief: 25, craters: 120 },
  earth: { a: "#4d6b2e", b: "#7c8a4a", sky: ["#8fc3ff", "#2a5fa8"], relief: 30, craters: 0 },
};

export class ColonyScene implements SceneModule {
  private group = new THREE.Group();
  private ball!: THREE.Mesh;
  private ghost!: THREE.Mesh;
  private pathHere!: THREE.Line;
  private pathEarth!: THREE.Line;
  private out!: SimOutput;
  private lights: THREE.Object3D[] = [];
  private launch = new THREE.Vector3();
  private skyMesh?: THREE.Mesh;
  private xs!: Float64Array; private ys!: Float64Array; private xe!: Float64Array; private ye!: Float64Array;
  private bodyName = "";

  private ctx?: LabContext;

  init(ctx: LabContext) {
    this.out = ctx.out;
    this.ctx = ctx;

    const e = ctx.out.extra as { body: string; xs: Float64Array; ys: Float64Array; xe: Float64Array; ye: Float64Array; range: number; rangeEarth: number; apex: number; domeRadius: number; population: number; hasAtmosphere: boolean; crushed: boolean };
    this.xs = e.xs; this.ys = e.ys; this.xe = e.xe; this.ye = e.ye;
    const body = getCatalogBody(e.body);
    this.bodyName = body?.label ?? e.body;
    const look = LOOK[e.body] ?? LOOK.moon;
    const size = 4000;
    const terrain = new THREE.Mesh(
      terrainGeometry(size, ctx.quality === "basic" ? 160 : 320, 7, { relief: look.relief, craters: look.craters, colorA: new THREE.Color(look.a), colorB: new THREE.Color(look.b) }),
      // regolith detail: tiled bump relief over the vertex palette
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, bumpMap: tiled("rock_bump.jpg", "data", 220), bumpScale: 2.5 }),
    );
    this.group.add(terrain);
    const R = e.domeRadius;
    const d = dome(R);
    this.group.add(d);
    const city = buildings(R, Math.min(60, 8 + Math.round(Math.sqrt(e.population) / 2)), 3);
    this.group.add(city);
    const solarArea = ctx.out.results.find((r) => r.key === "solar")?.value ?? 1e4;
    const field = solarField(Math.min(solarArea, 3e6), 5);
    field.position.set(R * 1.6, 0, -R * 1.2);
    this.group.add(field);
    const rv = rover();
    rv.position.set(-R * 1.4, 0, R * 0.8);
    rv.rotation.y = 0.6;
    this.group.add(rv);
    // sky: atmosphere colour (catalogue) or black with stars; Sun with its real apparent size
    const flux = ctx.out.results.find((r) => r.key === "flux")?.value ?? 1361;
    const solar = Math.sqrt(flux / 1361); // apparent solar diameter ∝ 1/distance
    if (look.sky) { // any real atmosphere scatters light into a coloured daytime sky (Mars included)
      ctx.sky.mesh.visible = false;
      this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(20_000, 32, 16), new THREE.ShaderMaterial({
        uniforms: { top: { value: new THREE.Color(look.sky[1]) }, bottom: { value: new THREE.Color(look.sky[0]) } },
        vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, pow(h, 0.6)), 1.0); }`,
        side: THREE.BackSide, depthWrite: false,
      }));
      this.group.add(this.skyMesh);
      ctx.scene.fog = new THREE.Fog(new THREE.Color(look.sky[0]), 1500, 9000);
    }
    const sunDir = new THREE.Vector3(-0.6, 0.55, -0.4).normalize();
    const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture([[0, "rgba(255,255,255,1)"], [0.15, "rgba(255,245,220,1)"], [0.3, "rgba(255,220,170,0.4)"], [1, "rgba(255,200,150,0)"]]), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    sunSprite.position.copy(sunDir.clone().multiplyScalar(15_000));
    sunSprite.scale.setScalar(15_000 * 0.0093 * 4 * solar); // 0.53° × 4 (glow) scaled with distance
    this.group.add(sunSprite);
    const sun = new THREE.DirectionalLight(0xfff2e0, 3 * Math.min(1.6, Math.max(0.15, flux / 1361) ** 0.5));
    sun.position.copy(sunDir.clone().multiplyScalar(1000));
    const amb = new THREE.HemisphereLight(look.sky ? new THREE.Color(look.sky[0]) : 0x222233, 0x111111, look.sky ? (e.hasAtmosphere ? 0.6 : 0.35) : 0.08);
    this.lights.push(sun, amb);
    ctx.scene.add(this.group, sun, amb);
    // throw: launch from just outside the dome, same direction on both lanes
    // throw lane in front of the dome, running away from it so the dome stays in the background
    this.launch.set(R * 0.5, 1.5, R * 1.35 + 20);
    const pts = (xs: Float64Array, ys: Float64Array, dz: number) => {
      const p: THREE.Vector3[] = [];
      for (let i = 0; i < xs.length; i += Math.max(1, Math.floor(xs.length / 300))) p.push(new THREE.Vector3(this.launch.x + xs[i], this.launch.y + ys[i], this.launch.z + dz));
      return new THREE.BufferGeometry().setFromPoints(p);
    };
    this.pathHere = new THREE.Line(pts(this.xs, this.ys, 0), new THREE.LineBasicMaterial({ color: 0x6fd3ff }));
    this.pathEarth = new THREE.Line(pts(this.xe, this.ye, 8), new THREE.LineDashedMaterial({ color: 0x9aa7b4, dashSize: 2, gapSize: 1.5 }));
    this.pathEarth.computeLineDistances();
    this.group.add(this.pathHere, this.pathEarth);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x3a7bd5, emissiveIntensity: 0.6 }));
    this.ghost = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 8), new THREE.MeshStandardMaterial({ color: 0x9aa7b4, transparent: true, opacity: 0.7 }));
    this.group.add(this.ball, this.ghost);
    ctx.labels.set("here", `en ${this.bodyName}: ${fmtDistance(e.range)}`, "distance");
    ctx.labels.set("earth", `en la Tierra: ${fmtDistance(e.rangeEarth)}`, "vector");
    ctx.labels.set("dome", `cúpula de ${fmtNum(R)} m${e.crushed ? " — la presión exterior la aplastaría" : ""}`, e.crushed ? "warn" : "");
    ctx.labels.set("solar", `paneles: ${fmtNum(solarArea / 1e4, 3)} ha`, "");
    ctx.labels.place("dome", new THREE.Vector3(0, R * 1.08, 0));
    const ext = field.userData.extent as [number, number];
    ctx.labels.place("solar", new THREE.Vector3(R * 1.6 + ext[0] / 2, 25, -R * 1.2 + ext[1] / 2));
    this.applyCameraPreset("throw", ctx);
  }

  update(f: number, ctx: LabContext) {
    this.ball.position.set(this.launch.x + seriesAt(this.xs, f), this.launch.y + seriesAt(this.ys, f), this.launch.z);
    this.ghost.position.set(this.launch.x + seriesAt(this.xe, f), this.launch.y + seriesAt(this.ye, f), this.launch.z + 8);
    this.pathHere.visible = this.pathEarth.visible = ctx.view.trails;
    const last = this.xs.length - 1;
    ctx.labels.place("here", new THREE.Vector3(this.launch.x + this.xs[last], 8, this.launch.z));
    ctx.labels.place("earth", new THREE.Vector3(this.launch.x + this.xe[last], 8, this.launch.z + 8));
  }

  selectables(): Selectable[] { return [{ id: "ball", name: "Pelota", object: this.ball }]; }
  describe(_id: string, f: number): PropertyRow[] {
    return [
      { label: `Altura en ${this.bodyName}`, value: fmtDistance(seriesAt(this.ys, f)), origin: "computed" },
      { label: "Altura en la Tierra", value: fmtDistance(seriesAt(this.ye, f)), origin: "computed" },
      { label: `Distancia en ${this.bodyName}`, value: fmtDistance(seriesAt(this.xs, f)), origin: "computed" },
    ];
  }
  hud(f: number): HudItem[] {
    const g = this.out.results.find((r) => r.key === "g");
    return [
      { label: "Gravedad", value: g?.display ?? "" },
      { label: `Altura (${this.bodyName} / Tierra)`, value: `${fmtDistance(seriesAt(this.ys, f))} / ${fmtDistance(seriesAt(this.ye, f))}` },
      { label: `Distancia (${this.bodyName} / Tierra)`, value: `${fmtDistance(seriesAt(this.xs, f))} / ${fmtDistance(seriesAt(this.xe, f))}` },
    ];
  }
  focusTargets() { return [{ id: "colony", name: "Colonia" }]; }
  setFocus(_id: string, ctx: LabContext) { this.applyCameraPreset("colony", ctx); }
  cameraPresets() { return [{ id: "throw", label: "Lanzamiento" }, { id: "colony", label: "Colonia" }, { id: "ground", label: "A ras del suelo" }]; }
  applyCameraPreset(id: string, ctx: LabContext) {
    const e = this.out.extra as { range: number; rangeEarth: number; apex: number; domeRadius: number };
    if (id === "colony") { frameCamera(ctx, fitDistance(ctx, e.domeRadius * 1.5, 1.1), new THREE.Vector3(0.6, 0.5, 1)); return; }
    const mid = Math.max(e.range, e.rangeEarth) / 2;
    const vHalf = THREE.MathUtils.degToRad(ctx.camera.fov / 2);
    const hHalf = Math.min(vHalf, Math.atan(Math.tan(vHalf) * ctx.camera.aspect));
    // side view at eye level: the whole lane fits horizontally, the dome stands in the background
    const dist = Math.max((mid * 1.2) / Math.tan(hHalf), (e.apex * 1.4) / Math.tan(vHalf), 40);
    const target = new THREE.Vector3(this.launch.x + mid, Math.max(e.apex * 0.45, 3), this.launch.z);
    ctx.controls.target.copy(target);
    ctx.camera.position.copy(target).add(id === "ground" ? new THREE.Vector3(-mid * 1.4, 0, dist * 0.25) : new THREE.Vector3(-mid * 0.15, Math.max(e.apex * 0.25, 4), dist));
    ctx.camera.position.y = Math.max(ctx.camera.position.y, 2);
    ctx.controls.update();
  }
  legend(): string[] {
    return [
      "Trayectoria celeste: lanzamiento calculado con gravedad y arrastre aerodinámico de este mundo; gris punteada: la misma pelota en la Tierra.",
      "Tamaño de la cúpula y del campo solar: a partir de los parámetros y resultados calculados. Edificios y vehículo: modelos ilustrativos.",
    ];
  }
  dispose() {
    disposeObject(this.group);
    for (const l of this.lights) l.parent?.remove(l);
    if (this.ctx) { this.ctx.scene.fog = null; this.ctx.sky.mesh.visible = true; }
  }
}

/**
 * Relativistic travel scene. Everything shown is driven by the engine series (β, γ, proper time,
 * distance): the sky is re-projected per pixel with the exact aberration formula and Doppler
 * factor; in the Earth frame the ship is drawn with its Lorentz-contracted length.
 */
import * as THREE from "three";
import type { SimOutput } from "../../engines/types";
import { seriesAt, type Timeline } from "../../sim/playback";
import { fmtDistance, fmtDuration, fmtNum, fmtSpeed } from "../../core/format";
import { C } from "../../core/constants";
import { spacecraft } from "../models/procedural";
import { radialTexture } from "../textures";
import { disposeObject, fitDistance, frameCamera, type HudItem, type LabContext, type PropertyRow, type SceneModule, type Selectable } from "../lab";

export class RelativityScene implements SceneModule {
  private group = new THREE.Group();
  private ship!: THREE.Group;
  private ruler!: THREE.Group;
  private origin!: THREE.Sprite;
  private dest!: THREE.Sprite;
  private out!: SimOutput;
  private tl!: Timeline;
  private L = 100;
  private lights: THREE.Light[] = [];
  private s: Record<string, Float64Array> = {};
  private frame: "ship" | "earth" = "ship";

  init(ctx: LabContext) {
    this.out = ctx.out;
    this.tl = ctx.tl;
    for (const s of ctx.out.series) this.s[s.key] = s.values;
    this.L = (ctx.out.extra.objectLength as number) ?? 100;
    this.ship = spacecraft(this.L);
    this.group.add(this.ship);
    // rest-length ruler (shows contraction against the proper length)
    this.ruler = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(this.L, this.L * 0.004, this.L * 0.004), new THREE.MeshBasicMaterial({ color: 0x6fd3ff }));
    this.ruler.add(bar);
    for (const x of [-this.L / 2, this.L / 2]) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(this.L * 0.004, this.L * 0.06, this.L * 0.004), new THREE.MeshBasicMaterial({ color: 0x6fd3ff }));
      tick.position.x = x;
      this.ruler.add(tick);
    }
    this.ruler.position.y = -this.L * 0.25;
    this.group.add(this.ruler);
    const star = (c: string) => new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture([[0, "rgba(255,255,255,1)"], [0.2, c], [1, "rgba(0,0,0,0)"]]), blending: THREE.AdditiveBlending, depthWrite: false }));
    this.origin = star("rgba(255,230,180,0.8)");
    this.dest = star("rgba(255,190,150,0.8)");
    this.group.add(this.origin, this.dest);
    const key = new THREE.DirectionalLight(0xfff2e0, 2.4);
    key.position.set(-1, 0.6, 0.8);
    const fill = new THREE.AmbientLight(0x8fb0ff, 0.25);
    this.lights.push(key, fill);
    ctx.scene.add(this.group, key, fill);
    ctx.labels.set("origin", "Sol / Tierra", "star");
    ctx.labels.set("dest", String(ctx.out.extra.destination ?? "Destino"), "star");
    ctx.labels.set("ship", "Nave", "");
    ctx.labels.set("ruler", `longitud en reposo: ${fmtNum(this.L)} m`, "vector");
    this.applyCameraPreset("chase", ctx);
  }

  update(f: number, ctx: LabContext) {
    this.frame = ctx.view.frame;
    const beta = seriesAt(this.s.beta, f);
    const gamma = seriesAt(this.s.gamma, f);
    const x = seriesAt(this.s.position, f);
    const D = this.out.extra.distance as number;
    const accel = this.out.extra.profile === "accelerate-flip";
    const half = this.tl.simTimeAtFrame(f) < (this.out.extra.T as number) / 2;
    // ship points along +x (direction of travel)
    const engine = this.ship.getObjectByName("engine") as THREE.Mesh | undefined;
    if (engine) {
      engine.visible = accel;
      this.ship.rotation.y = accel && !half ? Math.PI : 0; // flip for deceleration
    }
    if (this.frame === "ship") {
      ctx.sky.uniforms.uBeta.value = beta;
      ctx.sky.uniforms.uDir.value.set(1, 0, 0);
      this.ship.scale.set(1, 1, 1);
      this.ruler.visible = false;
      ctx.labels.place("ruler", null);
    } else {
      ctx.sky.uniforms.uBeta.value = 0;
      this.ship.scale.set(1 / gamma, 1, 1); // Lorentz contraction along the motion
      this.ruler.visible = true;
      ctx.labels.place("ruler", new THREE.Vector3(0, -this.L * 0.32, 0));
    }
    // origin/destination markers: directions exact (on the axis), distances compressed for display
    const remain = Math.max(D - x, 0), done = Math.max(x, 0);
    const disp = (d: number) => this.L * (2 + 6 * Math.log10(1 + d / 1e13));
    this.dest.position.set(disp(this.frame === "ship" ? remain / gamma : remain), 0, 0);
    this.origin.position.set(-disp(this.frame === "ship" ? done / gamma : done), 0, 0);
    const sz = this.L * 0.6;
    this.dest.scale.setScalar(sz);
    this.origin.scale.setScalar(sz);
    ctx.labels.place("origin", this.origin.position.clone().add(new THREE.Vector3(0, sz * 0.4, 0)));
    ctx.labels.place("dest", this.dest.position.clone().add(new THREE.Vector3(0, sz * 0.4, 0)));
    ctx.labels.place("ship", new THREE.Vector3(0, this.L * 0.24, 0));
  }

  selectables(): Selectable[] { return [{ id: "ship", name: "Nave", object: this.ship }]; }

  describe(_id: string, f: number): PropertyRow[] {
    const beta = seriesAt(this.s.beta, f), gamma = seriesAt(this.s.gamma, f);
    const m = (this.out.extra as { objectMass?: number }).objectMass;
    return [
      { label: "Velocidad", value: `${fmtNum(beta * 100, 6)} % de c (${fmtSpeed(beta * C)})`, origin: "computed" },
      { label: "Factor de Lorentz γ", value: fmtNum(gamma, 6), origin: "computed" },
      { label: "Longitud en reposo", value: `${fmtNum(this.L)} m`, origin: "reference" },
      { label: "Longitud medida desde la Tierra", value: `${fmtNum(this.L / gamma, 5)} m`, origin: "computed" },
      ...(m ? [{ label: "Masa en reposo", value: `${fmtNum(m)} kg`, origin: "reference" as const }] : []),
    ];
  }

  hud(f: number): HudItem[] {
    const beta = seriesAt(this.s.beta, f), gamma = seriesAt(this.s.gamma, f);
    const t = this.tl.simTimeAtFrame(f), tau = seriesAt(this.s.properTime, f), x = seriesAt(this.s.position, f);
    return [
      { label: "Velocidad", value: `${fmtNum(beta * 100, 6)} % c` },
      { label: "γ", value: fmtNum(gamma, 5) },
      { label: "Reloj de la Tierra", value: fmtDuration(t) },
      { label: "Reloj de la nave", value: fmtDuration(tau) },
      { label: "Distancia recorrida", value: fmtDistance(x) },
    ];
  }

  focusTargets() { return [{ id: "ship", name: "Nave" }]; }
  setFocus(_id: string, ctx: LabContext) { this.applyCameraPreset("chase", ctx); }
  cameraPresets() { return [{ id: "chase", label: "Detrás de la nave" }, { id: "forward", label: "Mirar hacia adelante" }, { id: "side", label: "De costado" }]; }
  applyCameraPreset(id: string, ctx: LabContext) {
    const L = this.L;
    if (id === "forward") { frameCamera(ctx, L * 0.9, new THREE.Vector3(-1, 0.18, 0)); ctx.controls.target.set(L * 3, 0, 0); }
    else if (id === "side") frameCamera(ctx, fitDistance(ctx, L * 0.55, 1.1), new THREE.Vector3(0, 0.15, 1));
    else frameCamera(ctx, fitDistance(ctx, L * 0.5, 1.05), new THREE.Vector3(-1, 0.32, 0.6));
    ctx.controls.update();
  }

  legend(): string[] {
    return this.frame === "ship"
      ? ["Vista desde la nave: dirección de las estrellas por aberración relativista exacta; brillo ∝ D⁴ (Doppler).", "El color del corrimiento Doppler es una aproximación perceptual.", "Distancias al origen y al destino comprimidas (escala logarítmica); los valores son exactos en el panel."]
      : ["Vista desde la Tierra: la nave se dibuja con su longitud contraída L/γ; la barra celeste marca la longitud en reposo.", "Distancias comprimidas (escala logarítmica)."];
  }

  dispose() {
    disposeObject(this.group);
    for (const l of this.lights) l.parent?.remove(l);
  }
}

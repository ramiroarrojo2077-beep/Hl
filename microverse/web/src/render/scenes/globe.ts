/**
 * Globe scenes for planet-wide engines:
 *  - RotationScene: the solid Earth stopping, the computed wind field relative to the ground and the
 *    static equilibrium sea level once the centrifugal bulge disappears.
 *  - ThermoScene: ice cover from the climate model's ice-fraction series.
 */
import * as THREE from "three";
import type { SimOutput } from "../../engines/types";
import { seriesAt, type Timeline } from "../../sim/playback";
import { fmtDistance, fmtDuration, fmtNum, fmtSpeed, fmtTemp } from "../../core/format";
import { atmosphereMaterial, lookFor } from "../materials";
import { tex } from "../textures";
import { disposeObject, fitDistance, frameCamera, type HudItem, type LabContext, type PropertyRow, type SceneModule, type Selectable } from "../lab";

abstract class GlobeBase implements SceneModule {
  protected group = new THREE.Group();
  protected spin = new THREE.Group();
  protected earth!: THREE.Mesh;
  protected clouds?: THREE.Mesh;
  protected out!: SimOutput;
  protected tl!: Timeline;
  protected s: Record<string, Float64Array> = {};
  protected lights: THREE.Light[] = [];
  protected R = 1;

  init(ctx: LabContext) {
    this.out = ctx.out;
    this.tl = ctx.tl;
    for (const s of ctx.out.series) this.s[s.key] = s.values;
    const seg = ctx.quality === "basic" ? 64 : 128;
    const look = lookFor("earth", ctx.ecl);
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(this.R, seg, seg / 2), look.surface);
    this.spin.add(this.earth);
    if (look.clouds) {
      this.clouds = new THREE.Mesh(new THREE.SphereGeometry(this.R * 1.006, seg, seg / 2), look.clouds);
      this.spin.add(this.clouds);
    }
    const atmo = new THREE.Mesh(new THREE.SphereGeometry(this.R * 1.025, seg, seg / 2), atmosphereMaterial(new THREE.Color(0.35, 0.6, 1), 1.2));
    (atmo.material as THREE.ShaderMaterial).uniforms.uLightPos.value.set(1000, 300, 600);
    this.group.add(atmo);
    // axial tilt 23.44°
    const tilt = new THREE.Group();
    tilt.rotation.z = (-23.44 * Math.PI) / 180;
    tilt.add(this.spin);
    this.group.add(tilt);
    const sun = new THREE.DirectionalLight(0xfff4e6, 3);
    sun.position.set(1000, 300, 600);
    const amb = new THREE.AmbientLight(0xffffff, 0.04);
    this.lights.push(sun, amb);
    ctx.scene.add(this.group, sun, amb);
    ctx.ecl.uStar.value.set(1.496e5, 0, 0, 696); // virtual Sun far away (no occluders here)
    this.build(ctx);
    frameCamera(ctx, fitDistance(ctx, this.R, 1.3), new THREE.Vector3(0.3, 0.35, 1));
  }
  protected abstract build(ctx: LabContext): void;
  abstract update(f: number, ctx: LabContext): void;
  abstract hud(f: number): HudItem[];
  abstract legend(): string[];
  selectables(): Selectable[] { return [{ id: "earth", name: "Tierra", object: this.earth }]; }
  abstract describe(id: string, f: number): PropertyRow[];
  focusTargets() { return [{ id: "earth", name: "Tierra" }]; }
  setFocus(_id: string, ctx: LabContext) { frameCamera(ctx, fitDistance(ctx, this.R, 1.3)); }
  cameraPresets() { return [{ id: "globe", label: "Planeta completo" }, { id: "pole", label: "Polo norte" }, { id: "equator", label: "Ecuador de cerca" }]; }
  applyCameraPreset(id: string, ctx: LabContext) {
    if (id === "pole") frameCamera(ctx, fitDistance(ctx, this.R, 1.2), new THREE.Vector3(0.05, 1, 0.1));
    else if (id === "equator") frameCamera(ctx, this.R * 1.9, new THREE.Vector3(1, 0.05, 0.3));
    else frameCamera(ctx, fitDistance(ctx, this.R, 1.3), new THREE.Vector3(0.3, 0.35, 1));
  }
  dispose() {
    disposeObject(this.group);
    for (const l of this.lights) l.parent?.remove(l);
  }
}

// ------------------------------------------------------------------ rotation
export class RotationScene extends GlobeBase {
  private winds!: THREE.InstancedMesh;
  private sea!: THREE.Mesh;
  private angle!: Float64Array;
  private lats: number[] = [];
  private lons = 24;
  private vEq = 465;

  protected build(ctx: LabContext) {
    this.vEq = (this.out.extra.vEq as number) ?? 465;
    // cumulative rotation angle from the computed ground speed (trapezoid on stored frames)
    const g = this.s.ground, T = this.tl.frameTimes;
    const R = 6.371e6;
    this.angle = new Float64Array(T.length);
    for (let i = 1; i < T.length; i++) this.angle[i] = this.angle[i - 1] + (0.5 * (g[i] + g[i - 1]) / R) * (T[i] - T[i - 1]);
    // wind arrows on latitude circles, attached to the ground (they show wind relative to the surface)
    const base = (this.out.extra.latitudes as number[]) ?? [0, 15, 30, 45, 60, 75];
    this.lats = [...base.map((l) => -l).filter((l) => l !== 0).reverse(), ...base];
    const n = this.lats.length * this.lons;
    const geo = new THREE.ConeGeometry(0.012, 1, 6);
    geo.translate(0, 0.5, 0);
    geo.rotateZ(-Math.PI / 2); // point along +x
    this.winds = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    this.winds.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.spin.add(this.winds);
    // equilibrium ocean (exaggerated ×40), visible only where water rises above today's level
    const amp = (this.out.extra.seaAmp as number) ?? 11_000;
    const seaGeo = new THREE.SphereGeometry(1, 128, 64);
    const pos = seaGeo.attributes.position as THREE.BufferAttribute;
    const h = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const cos2 = 1 - y * y;
      h[i] = -amp * (cos2 - 2 / 3); // metres
      const r = 1 + (h[i] / 6.371e6) * 40;
      pos.setXYZ(i, pos.getX(i) * r, y * r, pos.getZ(i) * r);
    }
    seaGeo.setAttribute("aH", new THREE.BufferAttribute(h, 1));
    seaGeo.computeVertexNormals();
    this.sea = new THREE.Mesh(seaGeo, new THREE.ShaderMaterial({
      uniforms: { uAlpha: { value: 0 }, uOcean: { value: tex("earth_ocean.jpg", "data") } },
      vertexShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        attribute float aH; varying float vH; varying vec3 vN; varying vec2 vUv;
        void main() { vH = aH; vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        uniform float uAlpha; varying float vH; varying vec3 vN; varying vec2 vUv;
        void main() {
          #include <logdepthbuf_fragment>
          if (vH < 0.0) discard;
          float k = clamp(vH / 7000.0, 0.0, 1.0);
          gl_FragColor = vec4(mix(vec3(0.1, 0.45, 0.85), vec3(0.05, 0.2, 0.6), k), uAlpha * (0.35 + 0.5 * k));
        }`,
      transparent: true,
      depthWrite: false,
    }));
    this.sea.visible = false;
    this.spin.add(this.sea);
    ctx.labels.set("eq", "ecuador", "vector");
  }

  update(f: number, ctx: LabContext) {
    const i = Math.min(this.tl.n - 1, Math.floor(f)), u = f - i;
    const ang = i >= this.tl.n - 1 ? this.angle[i] : this.angle[i] + u * (this.angle[i + 1] - this.angle[i]);
    this.spin.rotation.y = ang;
    if (this.clouds) this.clouds.rotation.y = 0;
    const weq = seriesAt(this.s.wind0, f);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
    let k = 0;
    for (const lat of this.lats) {
      const wl = weq * Math.cos((lat * Math.PI) / 180);
      const len = 0.35 * Math.min(1.4, Math.abs(wl) / this.vEq);
      for (let j = 0; j < this.lons; j++) {
        const lon = (j / this.lons) * Math.PI * 2 + (lat % 30 === 0 ? 0 : Math.PI / this.lons);
        const la = (lat * Math.PI) / 180;
        p.set(Math.cos(la) * Math.cos(lon), Math.sin(la), -Math.cos(la) * Math.sin(lon)).multiplyScalar(this.R * 1.03);
        // eastward tangent
        const east = new THREE.Vector3(-Math.sin(lon), 0, -Math.cos(lon)).multiplyScalar(Math.sign(wl) || 1);
        q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), east);
        sc.set(Math.max(len, 1e-4), 1, 1);
        m.compose(p, q, sc);
        this.winds.setMatrixAt(k, m);
        const tt = Math.min(1, Math.abs(wl) / 340);
        col.setRGB(0.3 + 1.4 * tt, 0.8 - 0.4 * tt, 1.4 - 1.2 * tt);
        this.winds.setColorAt(k, col);
        k++;
      }
    }
    this.winds.instanceMatrix.needsUpdate = true;
    if (this.winds.instanceColor) this.winds.instanceColor.needsUpdate = true;
    this.winds.visible = ctx.view.vectors || true;
    // equilibrium sea level fades in once the planet has stopped (shown as the final state)
    const ground = seriesAt(this.s.ground, f);
    const stopped = ground < 1;
    this.sea.visible = stopped && ctx.view.trails;
    (this.sea.material as THREE.ShaderMaterial).uniforms.uAlpha.value = stopped ? Math.min(1, f / this.tl.n + 0.4) : 0;
    ctx.labels.place("eq", new THREE.Vector3(this.R * 1.08, 0, 0).applyQuaternion(this.spin.getWorldQuaternion(new THREE.Quaternion())));
  }

  hud(f: number): HudItem[] {
    const day = seriesAt(this.s.day, f);
    return [
      { label: "Suelo en el ecuador", value: fmtSpeed(seriesAt(this.s.ground, f)) },
      { label: "Viento en el ecuador", value: fmtSpeed(seriesAt(this.s.wind0, f)) },
      { label: "Viento a 45°", value: fmtSpeed(seriesAt(this.s.wind45, f)) },
      { label: "Día solar", value: day > 3e7 ? "≈ 1 año" : fmtDuration(day) },
    ];
  }

  describe(_id: string, f: number): PropertyRow[] {
    return [
      { label: "Velocidad del suelo (ecuador)", value: fmtSpeed(seriesAt(this.s.ground, f)), origin: "computed" },
      { label: "Viento respecto del suelo (ecuador)", value: fmtSpeed(seriesAt(this.s.wind0, f)), origin: "computed" },
      { label: "Nivel del mar final en el ecuador", value: fmtDistance(-(this.out.extra.seaAmp as number) / 3), origin: "computed" },
      { label: "Nivel del mar final en los polos", value: "+" + fmtDistance((2 * (this.out.extra.seaAmp as number)) / 3), origin: "computed" },
    ];
  }

  legend(): string[] {
    return [
      "Flechas: viento respecto del suelo calculado por el motor (largo ∝ velocidad; rojo ≥ velocidad del sonido).",
      "Agua azul (al activar «trayectorias»): nivel del mar de equilibrio final, exagerado ×40; la transición no se simula.",
    ];
  }
}

// ------------------------------------------------------------------ thermo
export class ThermoScene extends GlobeBase {
  private ice!: THREE.Mesh;

  protected build() {
    this.ice = new THREE.Mesh(
      new THREE.SphereGeometry(this.R * 1.003, 128, 64),
      new THREE.ShaderMaterial({
        uniforms: { uOcean: { value: tex("earth_ocean.jpg", "data") }, uSinLat: { value: 1 }, uLight: { value: new THREE.Vector3(1000, 300, 600).normalize() } },
        vertexShader: /* glsl */ `
          #include <common>
          #include <logdepthbuf_pars_vertex>
          varying vec2 vUv; varying vec3 vP; varying vec3 vWN;
          void main() { vUv = uv; vP = position; vWN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            #include <logdepthbuf_vertex>
          }`,
        fragmentShader: /* glsl */ `
          #include <common>
          #include <logdepthbuf_pars_fragment>
          uniform sampler2D uOcean; uniform float uSinLat; uniform vec3 uLight;
          varying vec2 vUv; varying vec3 vP; varying vec3 vWN;
          float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
          void main() {
            #include <logdepthbuf_fragment>
            float s = abs(normalize(vP).y);
            float edge = 0.02 * (h(floor(vP * 40.0)) - 0.5);
            float iced = smoothstep(uSinLat - 0.015, uSinLat + 0.015, s + edge);
            float ocean = texture2D(uOcean, vUv).g;
            float a = iced * mix(0.85, 1.0, ocean);
            if (a < 0.01) discard;
            float lit = max(dot(normalize(vWN), uLight), 0.0) * 0.95 + 0.03;
            vec3 col = mix(vec3(0.86, 0.92, 0.97), vec3(0.78, 0.88, 0.96), ocean);
            gl_FragColor = vec4(col * lit, a);
          }`,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.spin.add(this.ice);
  }

  update(f: number, ctx: LabContext) {
    this.spin.rotation.y = ctx.clock * 0.05; // cosmetic slow turn so the whole globe is visible
    // ice-covered fraction of the surface → latitude of the ice line (area above |φ| is 1 − sin|φ|)
    const frac = Math.min(1, Math.max(0, seriesAt(this.s.ice, f)));
    (this.ice.material as THREE.ShaderMaterial).uniforms.uSinLat.value = frac >= 0.999 ? -0.1 : 1 - frac; // fully frozen: no ice edge at all
  }

  hud(f: number): HudItem[] {
    return [
      { label: "Temperatura media", value: fmtTemp(seriesAt(this.s.T, f)) },
      { label: "Albedo planetario", value: fmtNum(seriesAt(this.s.albedo, f), 3) },
      { label: "Superficie con hielo", value: `${fmtNum(100 * seriesAt(this.s.ice, f), 3)} %` },
      { label: "Absorbida / emitida", value: `${fmtNum(seriesAt(this.s.asr, f), 3)} / ${fmtNum(seriesAt(this.s.olr, f), 3)} W/m²` },
    ];
  }

  describe(_id: string, f: number): PropertyRow[] {
    return [
      { label: "Temperatura media global", value: fmtTemp(seriesAt(this.s.T, f)), origin: "computed" },
      { label: "Albedo planetario", value: fmtNum(seriesAt(this.s.albedo, f), 3), origin: "computed" },
      { label: "Fracción con hielo", value: `${fmtNum(100 * seriesAt(this.s.ice, f), 3)} %`, origin: "computed" },
    ];
  }

  legend(): string[] {
    return [
      "Hielo: fracción de superficie calculada por el modelo de balance energético, dibujada desde los polos.",
      "El giro del globo es solo para mostrarlo entero (el modelo es global, 0D).",
    ];
  }
}

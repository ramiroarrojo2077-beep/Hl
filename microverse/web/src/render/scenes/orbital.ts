/**
 * Orbital scene: draws exactly what the N-body engine computed — body tracks (Hermite-interpolated
 * between stored frames using the engine velocities), spin and post-impact spin changes, debris
 * particles, impact records, Roche limits — plus purely visual aids that are labelled as such.
 */
import * as THREE from "three";
import type { BodyTrack, SimOutput } from "../../engines/types";
import type { OrbitalExtra } from "../../engines/orbital/engine";
import type { OrbitalModel, ScenarioSpec } from "../../protocol/schema";
import { spinAxis } from "../../scenario/resolve";
import { bodyScalarAt, bodyStateAt, type Timeline } from "../../sim/playback";
import { fmtDistance, fmtDuration, fmtMass, fmtNum, fmtSpeed, fmtTemp } from "../../core/format";
import { atmosphereMaterial, lookFor, MAX_OCC, ringGeometry, ringMaterial, starColorFromTemperature, starGlow } from "../materials";
import { asteroidGeometry } from "../models/procedural";
import { radialTexture, ringMarkerTexture } from "../textures";
import { disposeObject, frameCamera, toThree, type HudItem, type LabContext, type PropertyRow, type SceneModule, type Selectable } from "../lab";
import { ROCK_MELT_DT } from "../../core/constants";

const U = 1e6; // metres per world unit (1 unit = 1000 km)

interface BodyView {
  track: BodyTrack;
  index: number;
  root: THREE.Group; // positioned
  tilt: THREE.Group; // axis orientation
  spin: THREE.Group; // rotation about local Y
  mesh: THREE.Mesh;
  clouds?: THREE.Mesh;
  atmo?: THREE.Mesh;
  rings?: THREE.Mesh;
  glow?: THREE.Sprite;
  light?: THREE.PointLight;
  marker: THREE.Sprite;
  hotSpot?: THREE.Mesh;
  isStar: boolean;
  trail?: THREE.Line;
  ghost?: THREE.Line;
  arrow?: THREE.ArrowHelper;
  phys: number[]; // current physical position (m)
  alive: boolean;
}

export class OrbitalScene implements SceneModule {
  private views: BodyView[] = [];
  private group = new THREE.Group();
  private trailGroup = new THREE.Group();
  private debris?: THREE.Points;
  private debrisSizes?: Float32Array;
  private flash?: THREE.Sprite;
  private distLine?: THREE.Line;
  private rocheMesh?: THREE.Mesh;
  private focusId = "";
  private ambient = new THREE.AmbientLight(0xffffff, 0.035);
  private sunDir?: THREE.DirectionalLight;
  private out!: SimOutput;
  private spec!: ScenarioSpec & { model: OrbitalModel };
  private tl!: Timeline;
  private extra!: OrbitalExtra;
  private centerIdx = -1;
  private pair: [number, number] | null = null;
  private tmp = [0, 0, 0];
  private focusPhys = [0, 0, 0];
  private lastF = 0;
  private radiusScaleApplied = 0;
  private trailCenterOffset = new THREE.Vector3();
  /** Cinematic camera: follows the pair during the approach and moves to the impact site; off on user input. */
  private auto = false;
  private lastClock = 0;
  private camPos = new THREE.Vector3();
  private camTarget = new THREE.Vector3();

  init(ctx: LabContext) {
    this.out = ctx.out;
    this.spec = ctx.spec as ScenarioSpec & { model: OrbitalModel };
    this.tl = ctx.tl;
    this.extra = ctx.out.extra as unknown as OrbitalExtra;
    const model = this.spec.model;
    ctx.scene.add(this.group, this.trailGroup, this.ambient);
    if (ctx.view.radiusScale === 1 && model.visualRadiusScale > 1) ctx.view.radiusScale = model.visualRadiusScale;
    const seg = ctx.quality === "basic" ? 48 : ctx.quality === "intermediate" ? 96 : 160;
    const ids = this.out.bodies.map((b) => b.id);
    this.centerIdx = ids.indexOf(this.out.frameCenter);
    if (this.extra.pair) this.pair = [ids.indexOf(this.extra.pair[0]), ids.indexOf(this.extra.pair[1])];

    this.out.bodies.forEach((track, index) => {
      const look = lookFor(track.appearance, ctx.ecl, track.temperature);
      const root = new THREE.Group();
      const tilt = new THREE.Group();
      const spin = new THREE.Group();
      root.add(tilt);
      tilt.add(spin);
      const geo = look.irregular ? asteroidGeometry(track.id, ctx.quality === "basic" ? 4 : 5) : new THREE.SphereGeometry(1, seg, seg / 2);
      const mesh = new THREE.Mesh(geo, look.surface);
      spin.add(mesh);
      const v: BodyView = { track, index, root, tilt, spin, mesh, marker: this.makeMarker(), isStar: !!look.emissive, phys: [0, 0, 0], alive: true };
      if (look.clouds) {
        v.clouds = new THREE.Mesh(new THREE.SphereGeometry(1.006, seg, seg / 2), look.clouds);
        spin.add(v.clouds);
      }
      if (look.atmosphere) {
        v.atmo = new THREE.Mesh(new THREE.SphereGeometry(1 + look.atmosphere.thickness, seg, seg / 2), atmosphereMaterial(look.atmosphere.color, look.atmosphere.strength));
        root.add(v.atmo);
      }
      if (look.rings) {
        v.rings = new THREE.Mesh(ringGeometry(look.rings.inner, look.rings.outer), ringMaterial(look.rings.texture, ctx.ecl));
        tilt.add(v.rings);
      }
      if (look.emissive) {
        const col = track.temperature ? starColorFromTemperature(track.temperature) : look.starColor!;
        v.glow = new THREE.Sprite(starGlow(col));
        root.add(v.glow);
        v.light = new THREE.PointLight(col, 3.2, 0, 0);
        ctx.scene.add(v.light);
      }
      root.add(v.marker);
      // axis orientation (physics spin axis → three)
      const ax = spinAxis(track.axialTilt);
      tilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), toThree(ax[0], ax[1], ax[2]).normalize());
      this.group.add(root);
      ctx.labels.set(`b:${track.id}`, track.name, look.emissive ? "star" : "");
      this.views.push(v);
    });

    // light source when no star is simulated: a distant virtual Sun in spec.sunDirection
    if (!this.views.some((v) => v.isStar)) {
      const d = model.sunDirection;
      this.sunDir = new THREE.DirectionalLight(0xfff4e6, 3.0);
      toThree(d[0], d[1], d[2], this.sunDir.position).normalize().multiplyScalar(1000);
      ctx.scene.add(this.sunDir);
    }

    this.buildTrails(ctx);
    this.buildDebris(ctx);
    this.buildImpactFx();
    this.buildDistanceLine();
    this.buildRoche();

    // default focus & camera
    const focus = model.focus && ids.includes(model.focus) ? model.focus : this.out.frameCenter !== "barycenter" ? this.out.frameCenter : ids[0];
    this.focusId = focus;
    this.update(0, ctx);
    this.applyCameraPreset(this.pair ? "pair" : "system", ctx);
    this.auto = !!this.pair;
    ctx.controls.addEventListener("start", this.stopAuto);
    this.controls = ctx.controls;
  }

  private controls?: LabContext["controls"];
  private stopAuto = () => { this.auto = false; };

  /** Desired camera for the pair (both bodies in view) or, after the first impact, the impact site. */
  private desiredCamera(ctx: LabContext, t: number): boolean {
    if (!this.pair) return false;
    const imp = this.extra.impacts[0];
    if (imp && t >= imp.t) {
      const v = this.views.find((x) => x.track.id === imp.targetId);
      if (!v || !v.alive) return false;
      this.focusId = imp.targetId;
      const n = toThree(imp.normal[0], imp.normal[1], imp.normal[2]).normalize();
      const side = n.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
      this.camTarget.copy(v.root.position);
      this.camPos.copy(n.multiplyScalar(0.75).add(side.multiplyScalar(0.65))).normalize().multiplyScalar(v.root.scale.x * 5.6).add(v.root.position);
      return true;
    }
    const [a, b] = this.pair.map((i) => this.views[i]);
    if (!a.alive || !b.alive) return false;
    const target = a.track.mass[0] >= b.track.mass[0] ? a : b;
    const other = target === a ? b : a;
    const rel = other.root.position.clone().sub(target.root.position);
    const d0 = rel.length();
    const axis = rel.clone().normalize();
    let side = new THREE.Vector3(0, 1, 0).cross(axis);
    if (side.lengthSq() < 1e-6) side = new THREE.Vector3(1, 0, 0);
    side.normalize();
    const dir = side.add(new THREE.Vector3(0, 0.4, 0)).normalize();
    const vHalf = THREE.MathUtils.degToRad(ctx.camera.fov / 2);
    const half = Math.min(vHalf, Math.atan(Math.tan(vHalf) * ctx.camera.aspect));
    const dist = Math.max(((d0 * 0.5 + target.root.scale.x + other.root.scale.x) / Math.tan(half)) * 1.25, target.root.scale.x * 4);
    this.camTarget.copy(target.root.position).addScaledVector(rel, 0.5);
    this.camPos.copy(dir).multiplyScalar(dist).add(this.camTarget);
    return true;
  }

  private updateAutoCamera(ctx: LabContext, t: number) {
    const dt = Math.min(0.1, Math.max(0, ctx.clock - this.lastClock));
    this.lastClock = ctx.clock;
    if (!this.auto || !this.desiredCamera(ctx, t)) return;
    const k = 1 - Math.exp(-dt * 2.2);
    ctx.camera.position.lerp(this.camPos, k);
    ctx.controls.target.lerp(this.camTarget, k);
  }

  private makeMarker(): THREE.Sprite {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringMarkerTexture(), depthTest: false, transparent: true, sizeAttenuation: false }));
    s.scale.set(0.035, 0.035, 1);
    s.renderOrder = 10;
    return s;
  }

  // ---------------------------------------------------------------- trails
  /** Positions relative to the frame centre for every stored frame (world units, three axes). */
  private relativeTrack(track: BodyTrack, center: BodyTrack | null, times?: Float64Array): Float32Array {
    const n = this.tl.n;
    const arr = new Float32Array(n * 3);
    const p = this.tmp;
    for (let k = 0; k < n; k++) {
      let x: number, y: number, z: number;
      if (times) {
        // resample a control track (different frame times) at the main frame times
        const f = frameAt(times, this.tl.frameTimes[k]);
        const i = Math.min(times.length - 2, Math.floor(f)), u = f - i;
        const a = 3 * i, b = 3 * (i + 1);
        x = track.pos[a] + u * (track.pos[b] - track.pos[a]);
        y = track.pos[a + 1] + u * (track.pos[b + 1] - track.pos[a + 1]);
        z = track.pos[a + 2] + u * (track.pos[b + 2] - track.pos[a + 2]);
        if (center) {
          x -= center.pos[a] + u * (center.pos[b] - center.pos[a]);
          y -= center.pos[a + 1] + u * (center.pos[b + 1] - center.pos[a + 1]);
          z -= center.pos[a + 2] + u * (center.pos[b + 2] - center.pos[a + 2]);
        }
      } else {
        x = track.pos[3 * k]; y = track.pos[3 * k + 1]; z = track.pos[3 * k + 2];
        if (center) { x -= center.pos[3 * k]; y -= center.pos[3 * k + 1]; z -= center.pos[3 * k + 2]; }
      }
      if (Number.isNaN(x)) {
        // keep the line continuous: repeat the last valid vertex
        arr[3 * k] = k ? arr[3 * k - 3] : 0; arr[3 * k + 1] = k ? arr[3 * k - 2] : 0; arr[3 * k + 2] = k ? arr[3 * k - 1] : 0;
        continue;
      }
      p[0] = x / U; p[1] = y / U; p[2] = z / U;
      arr[3 * k] = p[0]; arr[3 * k + 1] = p[2]; arr[3 * k + 2] = -p[1];
    }
    return arr;
  }

  private buildTrails(ctx: LabContext) {
    const center = this.centerIdx >= 0 ? this.out.bodies[this.centerIdx] : null;
    const colors = [0x4fc3ff, 0xffb74d, 0x81c784, 0xe57373, 0xba68c8, 0x4db6ac, 0xfff176, 0x90a4ae];
    this.views.forEach((v, i) => {
      if (i === this.centerIdx) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(this.relativeTrack(v.track, center), 3));
      v.trail = new THREE.Line(g, new THREE.LineBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 0.75 }));
      v.trail.frustumCulled = false;
      this.trailGroup.add(v.trail);
    });
    const base = this.out.baselineBodies;
    const ctimes = this.out.extra.controlFrameTimes as Float64Array | undefined;
    if (base && ctimes) {
      const cCenter = this.centerIdx >= 0 ? base[this.centerIdx] : null;
      base.forEach((b, i) => {
        if (i === this.centerIdx) return;
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(this.relativeTrack(b, cCenter, ctimes), 3));
        const line = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0x9aa7b4, dashSize: 0.5, gapSize: 0.5, transparent: true, opacity: 0.55 }));
        line.computeLineDistances();
        const ld = g.attributes.lineDistance as THREE.BufferAttribute;
        const total = ld.getX(ld.count - 1) || 1;
        (line.material as THREE.LineDashedMaterial).dashSize = total / 400;
        (line.material as THREE.LineDashedMaterial).gapSize = total / 400;
        line.frustumCulled = false;
        this.views[i].ghost = line;
        this.trailGroup.add(line);
      });
    }
    void ctx;
  }

  // ---------------------------------------------------------------- debris
  private buildDebris(ctx: LabContext) {
    const ps = this.out.particles;
    if (!ps || ps.count === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ps.count * 3), 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(ps.count), 1));
    g.setAttribute("aAge", new THREE.BufferAttribute(new Float32Array(ps.count), 1));
    this.debrisSizes = ps.size;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: ctx.renderer.getPixelRatio() } },
      vertexShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        attribute float aSize; attribute float aAge; varying float vAge; varying float vOn;
        uniform float uPx;
        void main() {
          vAge = aAge; vOn = aSize > 0.0 ? 1.0 : 0.0;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float px = aSize / max(-mv.z, 1e-6) * 600.0;
          gl_PointSize = aSize > 0.0 ? clamp(px, 1.6, 7.0) * uPx : 0.0;
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying float vAge; varying float vOn;
        void main() {
          #include <logdepthbuf_fragment>
          if (vOn < 0.5) discard;
          vec2 c = gl_PointCoord - 0.5; float r = length(c); if (r > 0.5) discard;
          // illustrative cooling colour: incandescent at ejection → grey rock (legend says so)
          float k = clamp(vAge, 0.0, 1.0);
          vec3 hot = vec3(1.6, 0.75, 0.3), cold = vec3(0.55, 0.52, 0.5);
          gl_FragColor = vec4(mix(hot, cold, k), smoothstep(0.5, 0.2, r));
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.debris = new THREE.Points(g, mat);
    this.debris.frustumCulled = false;
    this.trailGroup.add(this.debris);
  }

  private updateDebris(f: number) {
    const ps = this.out.particles;
    if (!ps || !this.debris) return;
    const pos = this.debris.geometry.attributes.position as THREE.BufferAttribute;
    const size = this.debris.geometry.attributes.aSize as THREE.BufferAttribute;
    const age = this.debris.geometry.attributes.aAge as THREE.BufferAttribute;
    const stored = ps.pos.length / (ps.count * 3);
    const local = f - ps.startFrame;
    const t = this.tl.simTimeAtFrame(f);
    if (local < 0) { this.debris.visible = false; return; }
    this.debris.visible = true;
    const i0 = Math.min(stored - 1, Math.floor(local)), i1 = Math.min(stored - 1, i0 + 1), u = Math.min(1, local - i0);
    const base0 = i0 * ps.count * 3, base1 = i1 * ps.count * 3;
    const arr = pos.array as Float32Array;
    const sz = size.array as Float32Array, ag = age.array as Float32Array;
    for (let k = 0; k < ps.count; k++) {
      const a = base0 + 3 * k, b = base1 + 3 * k;
      let x = ps.pos[a], y = ps.pos[a + 1], z = ps.pos[a + 2];
      const x1 = ps.pos[b];
      if (Number.isNaN(x) || t < ps.birth[k]) { sz[k] = 0; continue; }
      if (!Number.isNaN(x1)) { x += u * (x1 - x); y += u * (ps.pos[b + 1] - y); z += u * (ps.pos[b + 2] - z); }
      arr[3 * k] = x / U; arr[3 * k + 1] = z / U; arr[3 * k + 2] = -y / U;
      sz[k] = Math.max(this.debrisSizes![k] / U, 1e-4) * Math.max(1, this.radiusScaleApplied ** 0.5);
      ag[k] = (t - ps.birth[k]) / 7200;
    }
    pos.needsUpdate = true; size.needsUpdate = true; age.needsUpdate = true;
  }

  // ---------------------------------------------------------------- impacts
  private buildImpactFx() {
    if (!this.extra.impacts.length) return;
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: radialTexture([[0, "rgba(255,255,255,1)"], [0.2, "rgba(255,230,180,0.9)"], [0.5, "rgba(255,140,50,0.35)"], [1, "rgba(255,80,20,0)"]]),
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }));
    this.flash.visible = false;
    this.group.add(this.flash);
    for (const imp of this.extra.impacts) {
      const v = this.views.find((x) => x.track.id === imp.targetId);
      if (!v || imp.outcome.regime === "cratering") continue;
      // molten zone: area that holds the computed melt mass as a 100 km-deep pool (capped at the whole globe)
      const R = imp.remnantRadius;
      const melt = imp.outcome.magmaOceanDepth ?? 0;
      const frac = Math.min(1, melt / 100_000);
      const theta = Math.acos(1 - 2 * frac);
      const geo = new THREE.SphereGeometry(1.004, 128, 64, 0, Math.PI * 2, 0, Math.max(theta, 0.05));
      const hot = new THREE.Mesh(geo, lavaMaterial(Math.cos(Math.max(theta, 0.05)), imp.t));
      hot.userData = { t: imp.t, normal: imp.normal, global: theta > Math.PI * 0.85 };
      hot.visible = false;
      v.spin.add(hot);
      v.hotSpot = hot;
      void R;
    }
  }

  private updateImpactFx(t: number) {
    if (!this.flash) return;
    const imp = this.extra.impacts.find((i) => t >= i.t - 1) ?? null;
    let shown = false;
    for (const i of this.extra.impacts) {
      const tv = this.views.find((x) => x.track.id === i.targetId);
      if (!tv || !tv.alive) continue;
      // characteristic duration: projectile crossing time R/v (computed quantities)
      const pv = this.views.find((x) => x.track.id === i.projectileId);
      const rProj = pv ? pv.track.radius[0] : tv.track.radius[0] * 0.1;
      const tau = Math.max(rProj / Math.max(i.vImp, 1), 1) * 4;
      const dt = t - i.t;
      if (dt >= 0 && dt < tau) {
        const n = toThree(i.normal[0], i.normal[1], i.normal[2]).normalize();
        const r = (tv.track.radius[0] / U) * this.radiusScaleApplied;
        this.flash.position.copy(tv.root.position).addScaledVector(n, r);
        const k = dt / tau;
        const s = r * (0.3 + 1.8 * Math.sqrt(k)) * (1 - 0.6 * k);
        this.flash.scale.set(s, s, s);
        (this.flash.material as THREE.SpriteMaterial).opacity = 1 - k * k;
        shown = true;
      }
      if (tv.hotSpot) {
        tv.hotSpot.visible = t >= i.t;
        // a global magma ocean evaporates the cloud deck (the vapour atmosphere itself is not modelled)
        if (tv.clouds && tv.hotSpot.userData.global) tv.clouds.visible = t < i.t;
        if (tv.hotSpot.visible) {
          const u = (tv.hotSpot.material as THREE.ShaderMaterial).uniforms;
          u.uTime.value = t;
          u.uClock.value = performance.now() / 1000;
          // orient the cap around the impact normal, expressed in the spinning frame at impact time
          const n = toThree(i.normal[0], i.normal[1], i.normal[2]).normalize();
          const inv = tv.spin.getWorldQuaternion(new THREE.Quaternion()).invert();
          if (!tv.hotSpot.userData.oriented || Math.abs(t - i.t) < 1) {
            tv.hotSpot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.applyQuaternion(inv));
            tv.hotSpot.userData.oriented = true;
          }
        }
      }
    }
    this.flash.visible = shown;
    void imp;
  }

  // ---------------------------------------------------------------- aids
  private buildDistanceLine() {
    if (!this.pair) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    this.distLine = new THREE.Line(g, new THREE.LineDashedMaterial({ color: 0x6fd3ff, dashSize: 1, gapSize: 0.6, transparent: true, opacity: 0.8 }));
    this.distLine.frustumCulled = false;
    this.group.add(this.distLine);
  }

  private buildRoche() {
    const r = this.extra.roche;
    if (!r) return;
    const g = new THREE.SphereGeometry(r.fluid / U, 48, 24);
    this.rocheMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff9f43, wireframe: true, transparent: true, opacity: 0.08, depthWrite: false }));
    this.group.add(this.rocheMesh);
  }

  // ---------------------------------------------------------------- per frame
  update(f: number, ctx: LabContext) {
    this.lastF = f;
    const t = this.tl.simTimeAtFrame(f);
    const rs = ctx.view.radiusScale;
    this.radiusScaleApplied = rs;
    // focus position (float64)
    const fv = this.views.find((v) => v.track.id === this.focusId) ?? this.views[0];
    if (!bodyStateAt(fv.track, this.tl, f, this.focusPhys)) {
      // focused body no longer exists: follow the frame centre or the first survivor
      const alt = this.views.find((v) => bodyStateAt(v.track, this.tl, f, this.focusPhys));
      if (alt) this.focusId = alt.track.id;
    }
    const occ: THREE.Vector4[] = [];
    let star: BodyView | undefined;
    for (const v of this.views) {
      const ok = bodyStateAt(v.track, this.tl, f, v.phys);
      v.alive = ok;
      v.root.visible = ok;
      if (v.light) v.light.visible = ok;
      if (!ok) { ctx.labels.place(`b:${v.track.id}`, null); continue; }
      toThree((v.phys[0] - this.focusPhys[0]) / U, (v.phys[1] - this.focusPhys[1]) / U, (v.phys[2] - this.focusPhys[2]) / U, v.root.position);
      const R = bodyScalarAt(v.track.radius, f);
      const vis = (R / U) * (v.isStar ? Math.min(rs, 10) : rs);
      v.root.scale.setScalar(Math.max(vis, 1e-9));
      // spin angle (with post-impact spin changes)
      v.spin.rotation.y = this.spinAngle(v, t);
      if (v.clouds) v.clouds.rotation.y = t * 2e-6; // cloud drift relative to the surface (cosmetic)
      if (v.glow) v.glow.scale.setScalar(8);
      if (v.light) v.light.position.copy(v.root.position);
      if (v.isStar && !star) star = v;
      if (!v.isStar && occ.length < MAX_OCC) occ.push(new THREE.Vector4(v.root.position.x, v.root.position.y, v.root.position.z, vis));
      // marker: visible when the sphere is smaller than a few pixels
      const dist = ctx.camera.position.distanceTo(v.root.position);
      const pxSize = (vis / Math.max(dist, 1e-9)) * ctx.renderer.domElement.clientHeight;
      v.marker.visible = pxSize < 4;
      v.marker.scale.set(0.035 / Math.max(vis, 1e-12), 0.035 / Math.max(vis, 1e-12), 1);
      // label above the body
      const lp = v.root.position.clone();
      lp.y += Math.max(vis * 1.15, dist * 0.02);
      ctx.labels.place(`b:${v.track.id}`, lp);
      if (v.atmo) (v.atmo.material as THREE.ShaderMaterial).uniforms.uLightPos.value.copy(star ? star.root.position : this.sunDir ? this.sunDir.position.clone().multiplyScalar(1e6) : new THREE.Vector3(1e9, 0, 0));
      if (v.isStar) ((v.mesh.material as THREE.ShaderMaterial).uniforms.uTime.value = ctx.clock);
    }
    // eclipse uniforms: occluders + the star (or a virtual Sun 1 AU away along sunDirection)
    ctx.ecl.uOccN.value = occ.length;
    occ.forEach((o, i) => ctx.ecl.uOcc.value[i].copy(o));
    if (star) ctx.ecl.uStar.value.set(star.root.position.x, star.root.position.y, star.root.position.z, star.root.scale.x);
    else if (this.sunDir) {
      const p = this.sunDir.position.clone().normalize().multiplyScalar(1.496e11 / U);
      ctx.ecl.uStar.value.set(p.x, p.y, p.z, 6.957e8 / U);
    }
    // trails (positioned at the frame centre)
    const cv = this.centerIdx >= 0 ? this.views[this.centerIdx] : null;
    if (cv && cv.alive) this.trailCenterOffset.copy(cv.root.position);
    else if (!cv) toThree(-this.focusPhys[0] / U, -this.focusPhys[1] / U, -this.focusPhys[2] / U, this.trailCenterOffset);
    this.trailGroup.position.copy(this.trailCenterOffset);
    const upto = Math.min(this.tl.n, Math.floor(f) + 1);
    for (const v of this.views) {
      if (v.trail) { v.trail.visible = ctx.view.trails; v.trail.geometry.setDrawRange(0, upto); }
      if (v.ghost) { v.ghost.visible = ctx.view.trails && ctx.view.ghosts; v.ghost.geometry.setDrawRange(0, upto); }
    }
    this.updateDebris(f);
    this.updateImpactFx(t);
    this.updateVectors(ctx);
    this.updateDistance(ctx, f);
    if (this.rocheMesh && this.extra.roche) {
      const p = this.views.find((v) => v.track.id === this.extra.roche!.primary);
      this.rocheMesh.visible = !!p?.alive && ctx.view.vectors;
      if (p) this.rocheMesh.position.copy(p.root.position);
    }
    this.updateAutoCamera(ctx, t);
  }

  private spinAngle(v: BodyView, t: number): number {
    const P0 = v.track.rotationPeriod || Infinity;
    const changes = this.extra.spinChanges.filter((s) => s.bodyId === v.track.id && s.t <= t);
    if (!changes.length) return Number.isFinite(P0) ? ((2 * Math.PI * t) / P0) % (2 * Math.PI) : 0;
    let ang = Number.isFinite(P0) ? (2 * Math.PI * changes[0].t) / P0 : 0;
    for (let k = 0; k < changes.length; k++) {
      const end = k + 1 < changes.length ? changes[k + 1].t : t;
      ang += (2 * Math.PI * (end - changes[k].t)) / changes[k].period;
    }
    return ang % (2 * Math.PI);
  }

  private updateVectors(ctx: LabContext) {
    const cv = this.centerIdx >= 0 ? this.views[this.centerIdx] : null;
    for (const v of this.views) {
      const show = ctx.view.vectors && v.alive && v !== cv && !v.isStar;
      if (!show) { if (v.arrow) v.arrow.visible = false; ctx.labels.place(`v:${v.track.id}`, null); continue; }
      const f = this.lastF;
      const i = Math.min(this.tl.n - 1, Math.round(f));
      let vx = v.track.vel[3 * i], vy = v.track.vel[3 * i + 1], vz = v.track.vel[3 * i + 2];
      if (cv && cv.alive) { vx -= cv.track.vel[3 * i]; vy -= cv.track.vel[3 * i + 1]; vz -= cv.track.vel[3 * i + 2]; }
      const speed = Math.hypot(vx, vy, vz);
      if (!Number.isFinite(speed)) continue;
      const dir = toThree(vx, vy, vz).normalize();
      const dist = ctx.camera.position.distanceTo(v.root.position);
      const len = dist * 0.12; // illustrative length; the value is printed
      if (!v.arrow) {
        v.arrow = new THREE.ArrowHelper(dir, new THREE.Vector3(), len, 0x7cff9b, len * 0.25, len * 0.12);
        this.group.add(v.arrow);
      }
      v.arrow.visible = true;
      v.arrow.position.copy(v.root.position);
      v.arrow.setDirection(dir);
      v.arrow.setLength(len, len * 0.25, len * 0.12);
      ctx.labels.set(`v:${v.track.id}`, fmtSpeed(speed), "vector");
      ctx.labels.place(`v:${v.track.id}`, v.root.position.clone().addScaledVector(dir, len * 1.1));
    }
  }

  private updateDistance(ctx: LabContext, f: number) {
    if (!this.pair || !this.distLine) return;
    const [a, b] = this.pair.map((i) => this.views[i]);
    const show = a.alive && b.alive;
    this.distLine.visible = show;
    if (!show) { ctx.labels.place("dist", null); return; }
    const pa = this.distLine.geometry.attributes.position as THREE.BufferAttribute;
    pa.setXYZ(0, a.root.position.x, a.root.position.y, a.root.position.z);
    pa.setXYZ(1, b.root.position.x, b.root.position.y, b.root.position.z);
    pa.needsUpdate = true;
    this.distLine.computeLineDistances();
    const d = Math.hypot(a.phys[0] - b.phys[0], a.phys[1] - b.phys[1], a.phys[2] - b.phys[2]);
    const m = (this.distLine.material as THREE.LineDashedMaterial);
    m.dashSize = (d / U) / 60; m.gapSize = (d / U) / 90;
    ctx.labels.set("dist", fmtDistance(d), "distance");
    ctx.labels.place("dist", a.root.position.clone().lerp(b.root.position, 0.5));
    void f;
  }

  // ---------------------------------------------------------------- interaction
  selectables(): Selectable[] {
    return this.views.filter((v) => v.alive).map((v) => ({ id: v.track.id, name: v.track.name, object: v.root }));
  }

  describe(id: string, f: number): PropertyRow[] {
    const v = this.views.find((x) => x.track.id === id);
    if (!v) return [];
    const i = Math.min(this.tl.n - 1, Math.round(f));
    const M = bodyScalarAt(v.track.mass, f), R = bodyScalarAt(v.track.radius, f);
    const rows: PropertyRow[] = [
      { label: "Tipo", value: kindLabel(v.track.kind) + " · " + compLabel(v.track.composition), origin: "reference" },
      { label: "Masa", value: fmtMass(M), origin: "computed" },
      { label: "Radio", value: fmtDistance(R), origin: "computed" },
      { label: "Densidad media", value: `${fmtNum(M / ((4 / 3) * Math.PI * R ** 3), 4)} kg/m³`, origin: "computed" },
    ];
    const cv = this.centerIdx >= 0 ? this.views[this.centerIdx] : null;
    if (cv && cv !== v && cv.alive && v.alive) {
      const d = Math.hypot(v.phys[0] - cv.phys[0], v.phys[1] - cv.phys[1], v.phys[2] - cv.phys[2]);
      const s = Math.hypot(v.track.vel[3 * i] - cv.track.vel[3 * i], v.track.vel[3 * i + 1] - cv.track.vel[3 * i + 1], v.track.vel[3 * i + 2] - cv.track.vel[3 * i + 2]);
      rows.push({ label: `Distancia a ${cv.track.name}`, value: fmtDistance(d), origin: "computed" });
      rows.push({ label: `Velocidad respecto de ${cv.track.name}`, value: fmtSpeed(s), origin: "computed" });
    } else if (v.alive) {
      const s = Math.hypot(v.track.vel[3 * i], v.track.vel[3 * i + 1], v.track.vel[3 * i + 2]);
      rows.push({ label: "Velocidad (marco del centro de masa)", value: fmtSpeed(s), origin: "computed" });
    }
    const t = this.tl.simTimeAtFrame(f);
    const sc = this.extra.spinChanges.filter((s) => s.bodyId === id && s.t <= t).pop();
    const P = sc ? Math.abs(sc.period) : v.track.rotationPeriod;
    rows.push({ label: "Período de rotación", value: Number.isFinite(P) ? fmtDuration(P) : "—", origin: sc ? "computed" : "reference" });
    rows.push({ label: "Inclinación del eje", value: `${fmtNum(v.track.axialTilt, 3)}°`, origin: "reference" });
    if (v.track.temperature) rows.push({ label: "Temperatura", value: fmtTemp(v.track.temperature), origin: "reference" });
    rows.push({ label: "Radio dibujado", value: this.radiusScaleApplied === 1 ? "escala real" : `×${fmtNum(this.radiusScaleApplied)} (solo visual)`, origin: "visual" });
    return rows;
  }

  hud(f: number): HudItem[] {
    const items: HudItem[] = [];
    if (this.pair) {
      const [a, b] = this.pair.map((i) => this.views[i]);
      if (a.alive && b.alive) {
        const i = Math.min(this.tl.n - 1, Math.round(f));
        const d = Math.hypot(a.phys[0] - b.phys[0], a.phys[1] - b.phys[1], a.phys[2] - b.phys[2]);
        const s = Math.hypot(a.track.vel[3 * i] - b.track.vel[3 * i], a.track.vel[3 * i + 1] - b.track.vel[3 * i + 1], a.track.vel[3 * i + 2] - b.track.vel[3 * i + 2]);
        const gap = d - bodyScalarAt(a.track.radius, f) - bodyScalarAt(b.track.radius, f);
        items.push({ label: "Distancia (centros)", value: fmtDistance(d) });
        items.push({ label: "Entre superficies", value: gap > 0 ? fmtDistance(gap) : "contacto" });
        items.push({ label: "Vel. relativa", value: fmtSpeed(s) });
      }
    }
    const ps = this.out.particles;
    if (ps && f >= ps.startFrame) {
      const t = this.tl.simTimeAtFrame(f);
      let n = 0;
      for (let k = 0; k < ps.count; k++) if (ps.birth[k] <= t) n++;
      if (n) items.push({ label: "Fragmentos", value: String(n) });
    }
    return items;
  }

  focusTargets() {
    return this.views.map((v) => ({ id: v.track.id, name: v.track.name }));
  }

  setFocus(id: string, ctx: LabContext) {
    if (!this.views.some((v) => v.track.id === id)) return;
    this.auto = false;
    this.focusId = id;
    this.update(this.lastF, ctx);
    const v = this.views.find((x) => x.track.id === id)!;
    frameCamera(ctx, Math.max(v.root.scale.x * 5, 0.05));
  }

  cameraPresets() {
    const p = [{ id: "system", label: "Vista del sistema" }];
    if (this.pair) p.unshift({ id: "pair", label: "Ambos cuerpos" });
    if (this.pair) p.unshift({ id: "auto", label: "Cámara automática" });
    if (this.extra.impacts.length) p.push({ id: "impact", label: "Punto de impacto" });
    p.push({ id: "top", label: "Vista cenital" });
    return p;
  }

  applyCameraPreset(id: string, ctx: LabContext) {
    const f = this.lastF;
    this.auto = id === "auto";
    if (id === "auto") return;
    if (id === "pair" && this.pair) {
      const [a, b] = this.pair.map((i) => this.views[i]);
      const target = a.track.mass[0] >= b.track.mass[0] ? a : b;
      this.focusId = target.track.id;
      this.update(f, ctx);
      const other = (target === a ? b : a).root.position.clone();
      const d0 = other.length();
      // look at the midpoint from the side, far enough that both bodies fit the narrower FOV axis
      const mid = other.clone().multiplyScalar(0.5);
      const axis = other.clone().normalize();
      let side = new THREE.Vector3(0, 1, 0).cross(axis);
      if (side.lengthSq() < 1e-6) side = new THREE.Vector3(1, 0, 0);
      side.normalize();
      const dir = side.add(new THREE.Vector3(0, 0.4, 0)).normalize();
      const vHalf = THREE.MathUtils.degToRad(ctx.camera.fov / 2);
      const half = Math.min(vHalf, Math.atan(Math.tan(vHalf) * ctx.camera.aspect));
      const dist = Math.max((d0 * 0.5 + target.root.scale.x) / Math.tan(half) * 1.25, target.root.scale.x * 4);
      frameCamera(ctx, dist, dir);
      ctx.camera.position.add(mid);
      ctx.controls.target.copy(mid);
      ctx.controls.update();
      return;
    }
    if (id === "impact" && this.extra.impacts.length) {
      const imp = this.extra.impacts[0];
      this.focusId = imp.targetId;
      this.update(f, ctx);
      const v = this.views.find((x) => x.track.id === imp.targetId)!;
      const n = toThree(imp.normal[0], imp.normal[1], imp.normal[2]).normalize();
      const side = n.clone().cross(new THREE.Vector3(0, 1, 0)).normalize();
      frameCamera(ctx, v.root.scale.x * 3.2, n.clone().multiplyScalar(0.7).add(side.multiplyScalar(0.7)));
      return;
    }
    if (id === "top" || id === "system") {
      this.focusId = this.centerIdx >= 0 ? this.views[this.centerIdx].track.id : this.focusId;
      this.update(f, ctx);
      // extent: farthest trail point from the centre
      let ext = 0;
      for (const v of this.views) {
        const a = v.trail?.geometry.attributes.position as THREE.BufferAttribute | undefined;
        if (!a) continue;
        for (let k = 0; k < a.count; k += Math.max(1, Math.floor(a.count / 200))) ext = Math.max(ext, Math.hypot(a.getX(k), a.getY(k), a.getZ(k)));
      }
      ext = Math.max(ext, ...this.views.map((v) => v.root.scale.x * 4));
      frameCamera(ctx, ext * 2.4, id === "top" ? new THREE.Vector3(0.001, 1, 0.001) : new THREE.Vector3(0.2, 0.55, 1));
    }
  }

  legend(): string[] {
    const l: string[] = [];
    if (this.radiusScaleApplied !== 1) l.push(`Radios dibujados ×${fmtNum(this.radiusScaleApplied)} para que se vean; distancias y trayectorias en escala real.`);
    else l.push("Tamaños y distancias en escala real.");
    if (this.out.particles) l.push("Fragmentos: partículas integradas por el motor. Su color incandescente→gris es ilustrativo.");
    if (this.extra.impacts.some((i) => i.outcome.regime !== "cratering")) l.push("Superficie fundida: su extensión sale de la masa fundida calculada; el dibujo de grietas y su movimiento son ilustrativos.");
    if (this.out.baselineBodies) l.push("Líneas punteadas grises: el sistema real (simulación de control).");
    if (this.extra.roche) l.push("Esfera naranja tenue (con «vectores»): límite de Roche.");
    l.push("Sombras y eclipses: geometría exacta de cada fuente de luz.");
    return l;
  }

  dispose() {
    this.controls?.removeEventListener("start", this.stopAuto);
    disposeObject(this.group);
    disposeObject(this.trailGroup);
    for (const v of this.views) if (v.light) v.light.parent?.remove(v.light);
    this.sunDir?.parent?.remove(this.sunDir);
    this.ambient.parent?.remove(this.ambient);
    this.views = [];
  }
}

function frameAt(times: Float64Array, t: number): number {
  if (t <= times[0]) return 0;
  const n = times.length;
  if (t >= times[n - 1]) return n - 1;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; }
  return lo + (t - times[lo]) / (times[hi] - times[lo] || 1);
}

const KIND: Record<string, string> = { star: "Estrella", planet: "Planeta", dwarf: "Planeta enano", moon: "Satélite", asteroid: "Asteroide", comet: "Cometa" };
const COMP: Record<string, string> = { stellar: "plasma estelar", gas: "gigante gaseoso", "ice-giant": "gigante helado", rocky: "rocoso", icy: "helado", iron: "metálico", rubble: "agregado de escombros", cometary: "hielo y polvo" };
export const kindLabel = (k: string) => KIND[k] ?? k;
export const compLabel = (c: string) => COMP[c] ?? c;

/**
 * Molten-surface material. Extent (cap angle) comes from the computed melt mass; the crack pattern,
 * its slow flow and the crust/glow palette are illustrative (stated in the legend).
 */
function lavaMaterial(cosEdge: number, tImpact: number): THREE.ShaderMaterial {
  const glow = starColorFromTemperature(ROCK_MELT_DT + 300);
  return new THREE.ShaderMaterial({
    uniforms: { uCosEdge: { value: cosEdge }, uTime: { value: tImpact }, uT0: { value: tImpact }, uClock: { value: 0 }, uGlow: { value: glow } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vP; varying vec3 vN; varying vec3 vView;
      void main() {
        vP = position;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uCosEdge; uniform float uTime; uniform float uT0; uniform float uClock; uniform vec3 uGlow;
      varying vec3 vP; varying vec3 vN; varying vec3 vView;
      float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float vnoise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 5; k++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
      void main() {
        #include <logdepthbuf_fragment>
        vec3 p = normalize(vP);
        float edge = smoothstep(uCosEdge, uCosEdge + 0.04, p.y);
        if (edge <= 0.0) discard;
        float flow = uClock * 0.02;
        vec3 q = p * 3.0 + vec3(fbm(p * 2.0 + flow), fbm(p * 2.0 + 7.3 - flow), fbm(p * 2.0 + 3.1)) * 1.6;
        float n = fbm(q * 2.2);
        float cracks = 1.0 - smoothstep(0.0, 0.09, abs(n - 0.5));          // thin bright veins
        float pools = smoothstep(0.62, 0.8, fbm(q * 1.1 + 11.0));          // larger exposed melt
        float heat = clamp(max(cracks, pools) + 0.15 * fbm(q * 6.0), 0.0, 1.0);
        vec3 crust = vec3(0.07, 0.03, 0.025) + 0.05 * vec3(fbm(q * 8.0));
        vec3 red = vec3(0.55, 0.06, 0.015), orange = vec3(1.0, 0.32, 0.04);
        vec3 col = mix(crust, red, smoothstep(0.05, 0.45, heat));
        col = mix(col, orange, smoothstep(0.45, 0.8, heat));
        col = mix(col, uGlow * 1.25, smoothstep(0.85, 1.0, heat));
        // near the rim of a partial cap the melt is thinner: more crust
        col = mix(crust, col, smoothstep(0.0, 0.6, edge));
        float rim = pow(1.0 - max(dot(normalize(vN), vView), 0.0), 2.0);
        col += vec3(0.9, 0.25, 0.05) * rim * 0.35;
        gl_FragColor = vec4(col, edge);
      }`,
    transparent: true,
    depthWrite: true,
  });
}

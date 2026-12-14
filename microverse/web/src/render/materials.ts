/**
 * Material library: appearance id → physically based material recipe.
 * Eclipse shadows are computed geometrically per fragment (fraction of the stellar disk hidden by
 * other spheres), so Moon shadows on Earth, ring shadows and eclipses are real geometry, not a
 * pre-baked effect.
 */
import * as THREE from "three";
import { radialTexture, tex } from "./textures";

export interface EclipseUniforms {
  uOcc: { value: THREE.Vector4[] };
  uOccN: { value: number };
  uStar: { value: THREE.Vector4 }; // xyz position, w radius (world units)
}
export const MAX_OCC = 4;
export function makeEclipseUniforms(): EclipseUniforms {
  return {
    uOcc: { value: Array.from({ length: MAX_OCC }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uOccN: { value: 0 },
    uStar: { value: new THREE.Vector4(1e9, 0, 0, 1) },
  };
}

const ECLIPSE_GLSL = /* glsl */ `
uniform vec4 uOcc[${MAX_OCC}];
uniform int uOccN;
uniform vec4 uStar;
varying vec3 vWPos;
float mvEclipse() {
  vec3 toS = uStar.xyz - vWPos;
  float dS = length(toS);
  vec3 ds = toS / dS;
  float aS = asin(clamp(uStar.w / dS, 0.0, 1.0));
  float light = 1.0;
  for (int k = 0; k < ${MAX_OCC}; k++) {
    if (k >= uOccN) break;
    vec3 toO = uOcc[k].xyz - vWPos;
    float dO = length(toO);
    if (dO <= uOcc[k].w * 1.0005 || dO > dS) continue;
    vec3 dirO = toO / dO;
    if (dot(dirO, ds) <= 0.0) continue;
    float aO = asin(clamp(uOcc[k].w / dO, 0.0, 1.0));
    float sep = acos(clamp(dot(dirO, ds), -1.0, 1.0));
    float full = min(1.0, (aO * aO) / max(aS * aS, 1e-12));
    float cover = full * (1.0 - smoothstep(abs(aO - aS), aO + aS, sep));
    light *= 1.0 - cover;
  }
  return light;
}
`;

/** Inject per-fragment eclipse shadowing into a built-in lit material. */
export function withEclipse<T extends THREE.Material>(mat: T, u: EclipseUniforms): T {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + ECLIPSE_GLSL)
      .replace(
        "#include <lights_fragment_end>",
        "#include <lights_fragment_end>\n{ float sh = mvEclipse(); reflectedLight.directDiffuse *= sh; reflectedLight.directSpecular *= sh; }",
      );
  };
  mat.customProgramCacheKey = () => "eclipse";
  return mat;
}

export interface BodyLook {
  surface: THREE.Material;
  clouds?: THREE.Material;
  atmosphere?: { color: THREE.Color; thickness: number; strength: number };
  rings?: { inner: number; outer: number; texture: string }; // in body radii
  emissive?: boolean; // stars
  starColor?: THREE.Color;
  /** Irregular shape (asteroids, comets). */
  irregular?: boolean;
}

const STAR_COLORS: Record<string, string> = { "star-g": "#fff1d6", "star-k": "#ffcf9a", "star-f": "#f4f6ff", "star-m": "#ffb27a" };

export function starColorFromTemperature(T: number): THREE.Color {
  // blackbody approximation (Tanner Helland fit), adequate for display colour
  const t = T / 100;
  let r: number, g: number, b: number;
  if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
  else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
  const c = (v: number) => Math.min(255, Math.max(0, v)) / 255;
  return new THREE.Color(c(r), c(g), c(b));
}

export function lookFor(appearance: string, ecl: EclipseUniforms, temperature?: number): BodyLook {
  const std = (o: THREE.MeshStandardMaterialParameters) => withEclipse(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o }), ecl);
  const rocky = (name: string, bump = 0.6) => std({ map: tex(`${name}.jpg`), bumpMap: tex(`${name}_bump.jpg`, "data"), bumpScale: bump });
  switch (appearance) {
    case "earth":
      return {
        surface: std({ map: tex("earth_day.jpg"), roughnessMap: tex("earth_rough.jpg", "data"), roughness: 1, metalness: 0 }),
        clouds: withEclipse(new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: tex("earth_clouds.jpg", "data"), transparent: true, depthWrite: false, roughness: 1 }), ecl),
        atmosphere: { color: new THREE.Color(0.35, 0.6, 1.0), thickness: 0.025, strength: 1.2 },
      };
    case "moon": return { surface: rocky("moon", 1.2) };
    case "mercury": return { surface: rocky("mercury", 1.2) };
    case "mars": return { surface: rocky("mars", 0.9), atmosphere: { color: new THREE.Color(0.95, 0.6, 0.45), thickness: 0.012, strength: 0.35 } };
    case "venus": return { surface: std({ map: tex("venus.jpg") }), atmosphere: { color: new THREE.Color(1, 0.92, 0.75), thickness: 0.03, strength: 0.9 } };
    case "jupiter": return { surface: std({ map: tex("jupiter.jpg") }), atmosphere: { color: new THREE.Color(0.95, 0.85, 0.7), thickness: 0.015, strength: 0.35 } };
    case "saturn":
      return { surface: std({ map: tex("saturn.jpg") }), rings: { inner: 74_500 / 58_232, outer: 140_300 / 58_232, texture: "saturn_rings.png" }, atmosphere: { color: new THREE.Color(1, 0.92, 0.75), thickness: 0.015, strength: 0.3 } };
    case "uranus": return { surface: std({ map: tex("uranus.jpg") }), atmosphere: { color: new THREE.Color(0.7, 0.95, 1), thickness: 0.02, strength: 0.5 } };
    case "neptune": return { surface: std({ map: tex("neptune.jpg") }), atmosphere: { color: new THREE.Color(0.4, 0.6, 1), thickness: 0.02, strength: 0.6 } };
    case "titan": return { surface: std({ map: tex("titan.jpg") }), atmosphere: { color: new THREE.Color(1, 0.7, 0.35), thickness: 0.06, strength: 1.0 } };
    case "io": return { surface: std({ map: tex("io.jpg") }) };
    case "europa": return { surface: std({ map: tex("europa.jpg"), roughness: 0.8 }) };
    case "ganymede": return { surface: rocky("ganymede") };
    case "callisto": return { surface: rocky("callisto") };
    case "pluto": return { surface: std({ map: tex("pluto.jpg") }) };
    case "ceres": return { surface: rocky("callisto", 0.8) };
    case "icy-generic": return { surface: std({ map: tex("ice.jpg"), roughness: 0.7 }) };
    case "gas-generic": return { surface: std({ map: tex("saturn.jpg") }) };
    case "rocky-generic": return { surface: rocky("rock", 1) };
    case "asteroid": return { surface: rocky("rock", 1.5), irregular: true };
    case "asteroid-dark": return { surface: std({ map: tex("comet.jpg"), bumpMap: tex("comet_bump.jpg", "data"), bumpScale: 1.5 }), irregular: true };
    case "comet": return { surface: std({ map: tex("comet.jpg"), bumpMap: tex("comet_bump.jpg", "data"), bumpScale: 1.5 }), irregular: true };
    default:
      if (appearance.startsWith("star")) {
        const col = temperature ? starColorFromTemperature(temperature) : new THREE.Color(STAR_COLORS[appearance] ?? "#fff1d6");
        return { surface: starMaterial(col), emissive: true, starColor: col };
      }
      return { surface: rocky("rock", 1) };
  }
}

export function starMaterial(color: THREE.Color): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex("sun.jpg") }, tint: { value: color }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D map; uniform vec3 tint; uniform float uTime;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        #include <logdepthbuf_fragment>
        float mu = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        // limb darkening, Eddington approximation I(mu)/I(1) = (2 + 3mu)/5
        float limb = (2.0 + 3.0 * mu) / 5.0;
        vec3 c = texture2D(map, vUv + vec2(uTime * 0.0005, 0.0)).rgb;
        gl_FragColor = vec4(tint * c * limb * 2.6, 1.0);
      }`,
  });
}

export function starGlow(color: THREE.Color): THREE.SpriteMaterial {
  return new THREE.SpriteMaterial({
    map: radialTexture([[0, "rgba(255,255,255,1)"], [0.12, "rgba(255,240,210,0.65)"], [0.35, "rgba(255,200,140,0.16)"], [1, "rgba(255,160,80,0)"]]),
    color,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
}

/** Fresnel atmosphere shell lit by the star(s). */
export function atmosphereMaterial(color: THREE.Color, strength: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color }, uLightPos: { value: new THREE.Vector3(1e9, 0, 0) }, uStrength: { value: strength } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vN; varying vec3 vW; varying vec3 vView;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uColor; uniform vec3 uLightPos; uniform float uStrength;
      varying vec3 vN; varying vec3 vW; varying vec3 vView;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 n = normalize(vN);
        float rim = pow(1.0 - abs(dot(n, normalize(vView))), 3.0);
        float lit = smoothstep(-0.35, 0.4, dot(n, normalize(uLightPos - vW)));
        gl_FragColor = vec4(uColor * rim * lit * uStrength, rim * lit);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

/** Ring geometry with radial UVs (u = 0 inner edge, 1 outer edge). */
export function ringGeometry(inner: number, outer: number, segments = 160): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(inner, outer, segments, 1);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    uv.setXY(i, (r - inner) / (outer - inner), 0.5);
  }
  g.rotateX(-Math.PI / 2);
  return g;
}

export function ringMaterial(name: string, ecl: EclipseUniforms): THREE.Material {
  const t = tex(name);
  t.wrapS = THREE.ClampToEdgeWrapping;
  return withEclipse(new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, roughness: 1, depthWrite: false }), ecl);
}

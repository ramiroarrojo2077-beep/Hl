import {
  LinearFilter, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial,
  Vector2, WebGLRenderTarget, type Object3D, type WebGLRenderer,
} from "three";
import { campoVisual, K1, K2, type Visor } from "./optica.ts";

const VERTICES = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Por cada píxel: posición física respecto del centro del lente -> ángulo real visto -> color de la escena.
const FRAGMENTOS = /* glsl */ `
  precision highp float;
  uniform sampler2D uIzquierdo;
  uniform sampler2D uDerecho;
  uniform vec2 uPantalla;
  uniform vec2 uTan;
  uniform vec2 uK;
  uniform float uSeparacion;
  uniform float uDistancia;
  uniform float uFundido;
  varying vec2 vUv;
  float ruido(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    float ojo = step(0.5, vUv.x);
    vec2 p = vUv * uPantalla - vec2(uPantalla.x * 0.5 + (ojo - 0.5) * uSeparacion, uPantalla.y * 0.5);
    vec2 t = p / uDistancia;
    float r2 = dot(t, t);
    t *= 1.0 + uK.x * r2 + uK.y * r2 * r2;
    vec2 n = t / uTan;
    vec2 borde = smoothstep(vec2(1.0), vec2(0.94), abs(n));
    float medio = smoothstep(0.0, 0.4, abs(vUv.x - 0.5) * uPantalla.x);
    vec2 uv = clamp(n * 0.5 + 0.5, 0.002, 0.998);
    vec3 color = mix(texture2D(uIzquierdo, uv).rgb, texture2D(uDerecho, uv).rgb, ojo);
    color *= borde.x * borde.y * medio * uFundido;
    gl_FragColor = vec4(color + (ruido(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
  }`;

/** Dibuja la escena una vez por ojo y la acomoda detrás de cada lente. */
export class Estereo {
  readonly ojos = [new PerspectiveCamera(), new PerspectiveCamera()] as const;
  readonly mono = new PerspectiveCamera(50, 1, 0.05, 600);
  distanciaOjos = 0.063;
  fundido = 1;
  enEstereo = true;
  // Una imagen por ojo: Three.js descarta la profundidad después de cada dibujo con antialias,
  // así que los dos ojos no pueden compartir la misma.
  private objetivos: WebGLRenderTarget[] = [];
  private readonly escenaFinal = new Scene();
  private readonly camaraFinal = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new ShaderMaterial({
    vertexShader: VERTICES,
    fragmentShader: FRAGMENTOS,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uIzquierdo: { value: null },
      uDerecho: { value: null },
      uPantalla: { value: new Vector2() },
      uTan: { value: new Vector2() },
      uK: { value: new Vector2() },
      uSeparacion: { value: 62 },
      uDistancia: { value: 42 },
      uFundido: { value: 1 },
    },
  });
  private readonly renderer: WebGLRenderer;
  private proporcion = 1;

  constructor(renderer: WebGLRenderer, cabeza: Object3D) {
    this.renderer = renderer;
    const plano = new Mesh(new PlaneGeometry(2, 2), this.material);
    plano.frustumCulled = false;
    this.escenaFinal.add(plano);
    cabeza.add(...this.ojos, this.mono);
  }

  configurar(visor: Visor): void {
    const u = this.material.uniforms;
    const { tanX, tanY } = campoVisual(visor);
    u.uPantalla.value.set(visor.anchoMm, visor.altoMm);
    u.uTan.value.set(tanX, tanY);
    u.uK.value.set(K1, K2).multiplyScalar(visor.curvatura);
    u.uSeparacion.value = visor.separacionMm;
    u.uDistancia.value = visor.distanciaMm;
    this.proporcion = tanY / tanX;
    for (const ojo of this.ojos) {
      ojo.near = 0.05;
      ojo.far = 600;
      ojo.fov = (Math.atan(tanY) * 360) / Math.PI;
      ojo.aspect = tanX / tanY;
      ojo.updateProjectionMatrix();
    }
  }

  /** Resolución por ojo. Se cambia en caliente según lo que aguante el teléfono. */
  resolucion(ancho: number, muestras: number): void {
    const alto = Math.round(ancho * this.proporcion);
    const actual = this.objetivos[0];
    if (actual && actual.width === ancho && actual.height === alto && actual.samples === muestras) return;
    this.objetivos.forEach((o) => o.dispose());
    this.objetivos = this.ojos.map(() => new WebGLRenderTarget(ancho, alto, { samples: muestras, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false }));
    this.material.uniforms.uIzquierdo.value = this.objetivos[0].texture;
    this.material.uniforms.uDerecho.value = this.objetivos[1].texture;
  }

  dibujar(escena: Scene, anchoCss: number, altoCss: number): void {
    const { renderer } = this;
    if (!this.enEstereo || !this.objetivos.length) {
      this.mono.aspect = anchoCss / altoCss;
      // En pantallas angostas se abre el ángulo para que entren los paneles a lo ancho.
      this.mono.fov = (2 * Math.atan(Math.max(Math.tan((25 * Math.PI) / 180), 0.74 / this.mono.aspect)) * 180) / Math.PI;
      this.mono.updateProjectionMatrix();
      renderer.setRenderTarget(null);
      renderer.render(escena, this.mono);
      return;
    }
    this.ojos.forEach((ojo, i) => {
      ojo.position.x = (i - 0.5) * this.distanciaOjos;
      ojo.updateMatrixWorld();
      renderer.setRenderTarget(this.objetivos[i]);
      renderer.render(escena, ojo);
    });
    renderer.setRenderTarget(null);
    this.material.uniforms.uFundido.value = this.fundido;
    renderer.render(this.escenaFinal, this.camaraFinal);
  }
}

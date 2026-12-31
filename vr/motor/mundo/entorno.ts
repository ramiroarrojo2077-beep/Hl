import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute,
  Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, type Scene,
} from "three";

/** Azar repetible: el paisaje es siempre el mismo. */
export function azar(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CIELO = /* glsl */ `
  uniform float uNoche;
  vec3 cielo(vec3 d) {
    float h = max(d.y, 0.0);
    float sol = max(dot(normalize(vec3(d.x, 0.0, d.z)), vec3(-0.35, 0.0, -0.9367)), 0.0);
    vec3 alto = vec3(0.035, 0.075, 0.17);
    vec3 medio = vec3(0.13, 0.25, 0.43);
    vec3 bajo = mix(vec3(0.36, 0.40, 0.55), vec3(0.98, 0.64, 0.36), pow(sol, 2.5));
    vec3 c = mix(bajo, medio, smoothstep(0.0, 0.24, h));
    c = mix(c, alto, smoothstep(0.18, 0.75, h));
    c += vec3(0.35, 0.16, 0.04) * pow(sol, 10.0) * smoothstep(0.16, 0.0, h);
    return mix(c, vec3(0.012, 0.02, 0.05) + c * 0.10, uNoche);
  }`;

/** El mirador: un muelle de madera frente a un lago, con montañas, a la hora en que se va el sol. */
export class Entorno {
  readonly grupo = new Group();
  /** La app reemplaza el paisaje entero. */
  oculto = false;
  readonly muelle = new Group();
  readonly suelo = new Group();
  readonly sol = new DirectionalLight("#ffd2a0", 2.4);
  readonly ambiente = new HemisphereLight("#9fb8e8", "#3a2f35", 2.2);
  private readonly noche = { value: 0 };
  private readonly tiempo = { value: 0 };
  private nocheDeseada = 0;
  private readonly luciernagas: Points;

  constructor(escena: Scene) {
    const r = azar(7);
    const cielo = new Mesh(
      new SphereGeometry(420, 40, 24),
      new ShaderMaterial({
        side: BackSide, depthWrite: false, uniforms: { uNoche: this.noche },
        vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
        fragmentShader: `precision highp float; varying vec3 vD; ${CIELO} void main(){ gl_FragColor = vec4(cielo(normalize(vD)), 1.0); }`,
      }),
    );
    cielo.renderOrder = -20;
    cielo.frustumCulled = false;
    this.grupo.add(cielo, this.estrellas(r), this.montanas(r, 330, 78, 34, "#5f7096", 0.5), this.montanas(r, 250, 50, 30, "#3c5078", 0.32), this.montanas(r, 180, 24, 18, "#22345a", 0.12));

    const lago = new Mesh(
      new PlaneGeometry(720, 720, 9, 9),
      new ShaderMaterial({
        uniforms: { uNoche: this.noche, uTiempo: this.tiempo },
        vertexShader: "varying vec3 vP; void main(){ vec4 p = modelMatrix * vec4(position,1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
        fragmentShader: /* glsl */ `
          precision highp float; varying vec3 vP; uniform float uTiempo; ${CIELO}
          void main(){
            vec3 v = normalize(vP - cameraPosition);
            float lejos = length(vP.xz - cameraPosition.xz);
            float fuerza = 0.055 / (1.0 + lejos * 0.02);
            float o = sin(vP.x*1.3 + uTiempo*0.9 + sin(vP.z*0.7)) + sin(vP.z*2.1 - uTiempo*1.3 + sin(vP.x*0.9)) + 0.6*sin((vP.x+vP.z)*3.7 + uTiempo*1.7);
            vec3 n = normalize(vec3(o*fuerza*0.5, 1.0, cos(vP.z*1.7 + uTiempo + o)*fuerza));
            vec3 refl = reflect(v, n); refl.y = abs(refl.y);
            float fresnel = 0.22 + 0.78 * pow(1.0 - max(dot(-v, n), 0.0), 4.0);
            vec3 hondo = mix(vec3(0.03, 0.09, 0.15), vec3(0.008, 0.016, 0.035), uNoche);
            vec3 c = mix(hondo, cielo(refl) * 0.86, fresnel);
            gl_FragColor = vec4(mix(c, cielo(vec3(v.x, 0.02, v.z)) * 0.8, smoothstep(120.0, 330.0, lejos)), 1.0);
          }`,
      }),
    );
    lago.rotation.x = -Math.PI / 2;
    // Corrido a propósito: un vértice justo debajo de los ojos se proyecta mal en algunos GPU.
    lago.position.set(11, -1.1, 17);
    this.suelo.add(lago);

    this.construirMuelle(r);
    this.luciernagas = this.puntos(46, 0.05, "#ffcf7a", () => {
      const a = r() * Math.PI * 2;
      const d = 3.5 + r() * 9;
      return [Math.cos(a) * d, 0.2 + r() * 2.4, Math.sin(a) * d];
    });
    this.muelle.add(this.luciernagas);
    this.sol.position.set(-35, 18, -90);
    this.grupo.add(this.suelo, this.muelle);
    escena.add(this.grupo, this.sol, this.ambiente);
  }

  /** 0 atardecer, 1 noche cerrada (cine, juegos). */
  oscurecer(v: number): void {
    this.nocheDeseada = v;
  }

  actualizar(dt: number, t: number): void {
    this.tiempo.value = t % 1000;
    this.noche.value += (this.nocheDeseada - this.noche.value) * Math.min(1, dt * 1.8);
    this.sol.intensity = 2.4 * (1 - this.noche.value * 0.85);
    this.ambiente.intensity = 2.2 * (1 - this.noche.value * 0.6);
    this.luciernagas.position.y = Math.sin(t * 0.4) * 0.15;
    this.luciernagas.rotation.y = Math.sin(t * 0.07) * 0.15;
  }

  private puntos(n: number, tam: number, color: string, lugar: () => number[]): Points {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(Array.from({ length: n }, lugar).flat(), 3));
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uColor: { value: new Color(color) }, uTam: { value: tam }, uTiempo: this.tiempo },
      vertexShader: "uniform float uTam; uniform float uTiempo; varying float vB; void main(){ vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; vB = 0.55 + 0.45*sin(uTiempo*1.6 + position.x*13.0 + position.z*7.0); gl_PointSize = clamp(uTam * 900.0 / -p.z, 1.5, 26.0); }",
      fragmentShader: "precision mediump float; uniform vec3 uColor; varying float vB; void main(){ float d = length(gl_PointCoord - 0.5)*2.0; gl_FragColor = vec4(uColor, vB * pow(max(0.0, 1.0-d), 2.0)); }",
    });
    return new Points(g, m);
  }

  private estrellas(r: () => number): Points {
    const p = this.puntos(520, 0.85, "#dfe8ff", () => {
      const a = r() * Math.PI * 2;
      const y = 0.22 + r() * 0.78;
      const h = Math.sqrt(1 - y * y);
      return [Math.cos(a) * h * 400, y * 400, Math.sin(a) * h * 400];
    });
    p.renderOrder = -19;
    return p;
  }

  private montanas(r: () => number, radio: number, alto: number, base: number, color: string, bruma: number): Mesh {
    const n = 180;
    const fases = Array.from({ length: 6 }, () => r() * 6.28);
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const cima = new Color(color);
    const pie = new Color(color).lerp(new Color("#c79a86"), bruma);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const y = base + (alto - base) * Math.abs(0.55 * Math.sin(a * 5 + fases[0]) + 0.3 * Math.sin(a * 11 + fases[1]) + 0.2 * Math.sin(a * 23 + fases[2])) + 3 * Math.abs(((i * 7919) % 13) / 13 - 0.5);
      const x = Math.cos(a) * radio;
      const z = Math.sin(a) * radio;
      pos.push(x, -2, z, x, y, z);
      col.push(pie.r, pie.g, pie.b, cima.r, cima.g, cima.b);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    material.onBeforeCompile = (s) => {
      s.uniforms.uNoche = this.noche;
      s.fragmentShader = `uniform float uNoche;\n${s.fragmentShader}`.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb *= mix(1.0, 0.12, uNoche);");
    };
    return new Mesh(g, material);
  }

  private construirMuelle(r: () => number): void {
    const tablas = new InstancedMesh(new BoxGeometry(5.6, 0.06, 0.27), new MeshLambertMaterial({ color: "#ffffff" }), 20);
    const m = new Matrix4();
    for (let i = 0; i < 20; i++) {
      tablas.setMatrixAt(i, m.makeTranslation((r() - 0.5) * 0.06, -0.03 + r() * 0.008, -2.9 + i * 0.29));
      tablas.setColorAt(i, new Color("#8a6243").offsetHSL(0, (r() - 0.5) * 0.06, (r() - 0.5) * 0.09));
    }
    const madera = new MeshLambertMaterial({ color: "#5d4231" });
    const postes = new InstancedMesh(new CylinderGeometry(0.07, 0.08, 1, 10), madera, 8);
    const sogas: number[] = [];
    const xs = [-2.65, 2.65];
    let k = 0;
    for (const x of xs)
      for (const z of [-2.8, -0.9, 1, 2.6]) {
        m.makeScale(1, 2, 1).setPosition(x, -0.15, z);
        postes.setMatrixAt(k++, m);
      }
    for (const x of xs) for (const [a, b] of [[-2.8, -0.9], [-0.9, 1], [1, 2.6]]) for (let i = 0; i < 8; i++) for (const j of [i, i + 1]) sogas.push(x, 0.7 - Math.sin((j / 8) * Math.PI) * 0.16, a + ((b - a) * j) / 8);
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(sogas, 3));
    this.muelle.add(tablas, postes);
    // Sogas como tubitos: las líneas de 1 px titilan en el visor.
    const tramos = sogas.length / 6;
    const soga = new InstancedMesh(new CylinderGeometry(0.016, 0.016, 1, 5), new MeshLambertMaterial({ color: "#c9ab7d" }), tramos);
    const eje = new Mesh();
    for (let i = 0; i < tramos; i++) {
      const [ax, ay, az, , by, bz] = sogas.slice(i * 6, i * 6 + 6);
      eje.position.set(ax, (ay + by) / 2, (az + bz) / 2);
      eje.scale.set(1, Math.hypot(by - ay, bz - az), 1);
      eje.rotation.x = Math.atan2(bz - az, by - ay);
      eje.updateMatrix();
      soga.setMatrixAt(i, eje.matrix);
    }
    this.muelle.add(soga);
    // Faroles en los postes de adelante
    for (const x of xs) {
      const farol = new Group();
      farol.add(new Mesh(new CylinderGeometry(0.075, 0.075, 0.18, 8), new MeshBasicMaterial({ color: "#ffd591" })));
      const techo = new Mesh(new ConeGeometry(0.12, 0.1, 8), madera);
      techo.position.y = 0.14;
      const halo = new Mesh(new SphereGeometry(0.3, 16, 12), new ShaderMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending,
        vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 p = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix*p; }",
        fragmentShader: "precision mediump float; varying vec3 vN; varying vec3 vV; void main(){ gl_FragColor = vec4(1.0,0.66,0.3, pow(max(dot(vN,vV),0.0),3.0)*0.55); }",
      }));
      farol.add(techo, halo);
      farol.position.set(x, 0.94, -2.8);
      this.muelle.add(farol);
    }
  }
}

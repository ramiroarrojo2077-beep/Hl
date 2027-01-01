import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, TorusGeometry, TubeGeometry, Vector3, CatmullRomCurve3, Color } from "three";
import { azar } from "../mundo/entorno.ts";
import type { Fabrica } from "../nucleo/nucleo.ts";
import { COLOR } from "../ui/panel.ts";
import { Cartel, Chispas } from "./comun.ts";
import { acelerar, LARGO, VIAS } from "./recorrido.ts";

const ARRIBA = new Vector3(0, 1, 0);
const AGUA = -1.1;

export const montana: Fabrica = (n) => {
  const grupo = new Group();
  const chispas = new Chispas();
  grupo.add(chispas.malla);
  const r = azar(21);

  // Dos rieles paralelos, separados según el costado de cada punto.
  const N = 420;
  const centros = Array.from({ length: N }, (_, i) => VIAS.getPointAt(i / N));
  const costados = centros.map((_, i) => {
    const t = VIAS.getTangentAt(i / N);
    return new Vector3().crossVectors(t, ARRIBA).normalize();
  });
  const metal = new MeshLambertMaterial({ color: COLOR.coral, emissive: "#4a1710" });
  for (const lado of [-0.45, 0.45]) {
    const curva = new CatmullRomCurve3(centros.map((c, i) => c.clone().addScaledVector(costados[i], lado)), true);
    grupo.add(new Mesh(new TubeGeometry(curva, 900, 0.055, 6, true), metal));
  }
  const cuantos = Math.floor(LARGO / 1.3);
  const durmientes = new InstancedMesh(new BoxGeometry(1.15, 0.07, 0.16), new MeshLambertMaterial({ color: "#8fa1c2" }), cuantos);
  const pilares = new InstancedMesh(new CylinderGeometry(0.09, 0.12, 1, 7), new MeshLambertMaterial({ color: "#45587d" }), Math.floor(cuantos / 5));
  const m = new Matrix4();
  const q = new Quaternion();
  const auxiliar = new Group();
  let k = 0;
  for (let i = 0; i < cuantos; i++) {
    const u = i / cuantos;
    const p = VIAS.getPointAt(u);
    auxiliar.position.copy(p);
    auxiliar.up.copy(ARRIBA);
    auxiliar.lookAt(p.clone().add(VIAS.getTangentAt(u)));
    auxiliar.translateY(-0.07);
    auxiliar.updateMatrix();
    durmientes.setMatrixAt(i, auxiliar.matrix);
    if (i % 5 === 0 && k < pilares.count) {
      const alto = p.y - AGUA;
      // No se pone un pilar donde atravesaría otra parte de la vía.
      const choca = centros.some((c) => c.y < p.y - 2 && Math.hypot(c.x - p.x, c.z - p.z) < 1.6);
      m.compose(new Vector3(p.x, AGUA + alto / 2 - 0.1, p.z), q.identity(), choca ? new Vector3(0, 0, 0) : new Vector3(1, alto, 1));
      pilares.setMatrixAt(k++, m);
    }
  }
  pilares.count = k;
  durmientes.frustumCulled = pilares.frustumCulled = false;
  grupo.add(durmientes, pilares);

  // Islas con pinos, y anillos de luz que se cruzan a toda velocidad
  const islas: [number, number, number][] = [[-30, -30, 13], [18, -110, 16], [85, -40, 17], [38, -8, 8], [-45, 25, 14], [70, 40, 18], [5, 55, 15], [-8, -62, 11]];
  const tierra = new MeshLambertMaterial({ color: "#2f4a3d", flatShading: true });
  const pinos = new InstancedMesh(new ConeGeometry(1, 3.4, 7), new MeshLambertMaterial({ color: "#ffffff", flatShading: true }), 170);
  let j = 0;
  for (const [x, z, radio] of islas) {
    const isla = new Mesh(new CylinderGeometry(radio * 0.72, radio, 2.4, 18), tierra);
    isla.position.set(x, AGUA + 0.4, z);
    grupo.add(isla);
    for (let i = 0; i < 26 && j < 170; i++) {
      const a = r() * 6.28;
      const d = Math.sqrt(r()) * radio * 0.66;
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      if (centros.some((c) => c.y < 8 && Math.hypot(c.x - px, c.z - pz) < 3)) continue;
      const s = 0.7 + r() * 1.3;
      pinos.setMatrixAt(j, m.compose(new Vector3(px, AGUA + 1.6 + 1.7 * s, pz), q.identity(), new Vector3(s, s, s)));
      pinos.setColorAt(j++, new Color("#2f6b55").offsetHSL(0, 0, (r() - 0.5) * 0.09));
    }
  }
  pinos.count = j;
  pinos.frustumCulled = false;
  grupo.add(pinos);
  const anillos = [0.3, 0.315, 0.33, 0.49, 0.51, 0.66, 0.675, 0.69, 0.84, 0.86].map((u, i) => {
    const a = new Mesh(new TorusGeometry(2.3, 0.07, 8, 40), new MeshBasicMaterial({ color: [COLOR.ambar, COLOR.agua, COLOR.violeta][i % 3] }));
    a.position.copy(VIAS.getPointAt(u)).y += 1.2;
    a.lookAt(a.position.clone().add(VIAS.getTangentAt(u)));
    grupo.add(a);
    return { u, a, sono: false };
  });

  // Carrito: referencia fija alrededor del cuerpo, que ayuda mucho a no marearse.
  const carro = new Group();
  const chapa = new MeshLambertMaterial({ color: "#31507f" });
  const pieza = (w: number, h: number, d: number, x: number, y: number, z: number, mat = chapa) => {
    const b = new Mesh(new BoxGeometry(w, h, d), mat);
    b.position.set(x, y, z);
    carro.add(b);
    return b;
  };
  pieza(1.1, 0.08, 1.9, 0, 0.1, 0);
  pieza(0.08, 0.5, 1.9, -0.54, 0.34, 0);
  pieza(0.08, 0.5, 1.9, 0.54, 0.34, 0);
  pieza(1.1, 0.62, 0.1, 0, 0.4, -0.95).rotation.x = -0.25;
  pieza(1.1, 1, 0.12, 0, 0.6, 0.75);
  pieza(0.9, 0.06, 0.06, 0, 0.78, -0.62, new MeshLambertMaterial({ color: COLOR.ambar, emissive: "#6b4310" }));
  n.jugador.add(carro);

  let u = 0;
  let v = 0;
  let andando = false;
  let cuenta = 0;
  const viento = n.sonido.viento();
  const cartel = new Cartel(n, carro);
  cartel.panel.ubicar(0, 1.55, -1.7, 0, 1.3, 0);
  const partir = () => {
    u = 0;
    v = 0;
    cuenta = 3;
    andando = true;
    anillos.forEach((a) => (a.sono = false));
  };
  cartel.mostrar("Montaña rusa", "Una vuelta sobre el lago. Mirá para todos lados. Mejor sentado: si te mareás, " + (n.sinVisor ? "tocá Menú." : "bajá la vista y elegí Menú."), "Arrancar", partir);

  const p = new Vector3();
  const t = new Vector3();
  const rumboDeseado = new Quaternion();
  const mirarA = new Group();
  const ubicar = (dt: number) => {
    VIAS.getPointAt(u, p);
    VIAS.getTangentAt(u, t);
    n.jugador.position.copy(p);
    // El carro acompaña la pendiente a medias y no se inclina de costado: es lo que más marea.
    mirarA.position.set(0, 0, 0);
    mirarA.lookAt(-t.x, -t.y * 0.6, -t.z);
    rumboDeseado.copy(mirarA.quaternion);
    n.jugador.quaternion.slerp(rumboDeseado, dt ? 1 - Math.exp(-dt * 7) : 1);
  };
  ubicar(0);

  let proximoClac = 0;
  return {
    grupo,
    noche: 0,
    conMuelle: false,
    actualizar(dt) {
      chispas.actualizar(dt);
      if (andando) {
        if (cuenta > 0) {
          const antes = Math.ceil(cuenta);
          cuenta -= dt;
          if (Math.ceil(cuenta) !== antes) n.sonido.tono({ hz: cuenta > 0 ? 520 : 1040, s: 0.18, vol: 0.2 });
        } else {
          VIAS.getTangentAt(u, t);
          v = acelerar(v, u, t.y, dt);
          const antes = u;
          u += (v * dt) / LARGO;
          proximoClac -= v * dt;
          if (proximoClac < 0) {
            proximoClac = u < 0.24 ? 0.9 : 2.6;
            n.sonido.ruido({ s: 0.04, vol: u < 0.24 ? 0.16 : 0.07, hz: 900 });
          }
          for (const a of anillos) {
            if (!a.sono && antes < a.u && u >= a.u) {
              a.sono = true;
              n.sonido.tono({ hz: 500, a: 1100, s: 0.25, vol: 0.14, tipo: "triangle" });
            }
          }
          if (u >= 1) {
            u = 0;
            andando = false;
            v = 0;
            cartel.mostrar("¡Llegaste!", "¿Otra vuelta?", "Otra vuelta", partir);
          }
        }
      }
      viento.fuerza(andando ? Math.min(1, v / 24) ** 1.5 : 0);
      ubicar(dt);
    },
    salir() {
      viento.parar();
      carro.removeFromParent();
      n.interfaz.quitar(cartel.panel);
      n.jugador.position.set(0, 0, 0);
      n.jugador.quaternion.identity();
      chispas.soltar();
    },
  };
};

import { AdditiveBlending, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, TorusGeometry, Vector3 } from "three";
import type { Fabrica } from "../nucleo/nucleo.ts";
import { COLOR, Panel, TITULO } from "../ui/panel.ts";
import { anotar, Cartel, Chispas } from "./comun.ts";

const VIDAS = 5;
const LLEGADA = 1.5; // a esta distancia pegan
const ARRIBA = new Vector3(0, 1, 0);

interface Dron {
  g: Group;
  aro: Mesh;
  velocidad: number;
  fase: number;
  vaiven: number;
  vida: number;
  valor: number;
  color: string;
  radio: number;
}

export const drones: Fabrica = (n) => {
  const grupo = new Group();
  const chispas = new Chispas(2);
  grupo.add(chispas.malla);
  const vivos: Dron[] = [];
  const rayos: { m: Mesh<CylinderGeometry, MeshBasicMaterial>; vida: number }[] = [];
  const geoRayo = new CylinderGeometry(0.012, 0.012, 1, 6);
  const geoCuerpo = new IcosahedronGeometry(0.3, 0);
  const geoOjo = new IcosahedronGeometry(0.13, 1);
  const geoAro = new TorusGeometry(0.44, 0.035, 6, 24);

  let jugando = false;
  let puntos = 0;
  let vidas = VIDAS;
  let oleada = 0;
  let porSalir = 0;
  let espera = 0;
  let pausa = 0;
  let recarga = 0;
  let mirando = 0;

  const marcador = new Panel(760, 170, 1.15, (g) => {
    g.fondo(COLOR.noche);
    g.texto(String(puntos), 40, 116, { px: 92, peso: 700, familia: TITULO });
    g.texto(`Oleada ${Math.max(1, oleada)}`, g.w - 40, 68, { px: 36, alinear: "right", color: COLOR.suave });
    for (let i = 0; i < VIDAS; i++) g.caja(g.w - 40 - (i + 1) * 50, 92, 40, 40, 20, i < vidas ? COLOR.verde : COLOR.elevado);
  }).ubicar(0, n.sinVisor ? 0.9 : 0.72, -2.0, 0, 1.6, 0);
  n.interfaz.agregar(grupo, marcador);

  // Flechas a los costados de la vista: avisan de drones que vienen de donde no se mira.
  const flechas = [-1, 1].map((lado) => {
    const m = new Mesh(new ConeGeometry(0.035, 0.09, 3), new MeshBasicMaterial({ color: COLOR.coral, depthTest: false, transparent: true }));
    m.position.set(lado * 0.42, 0, -1);
    m.rotation.z = (-lado * Math.PI) / 2;
    m.renderOrder = 40;
    m.visible = false;
    n.cabezaObj.add(m);
    return m;
  });

  const cartel = new Cartel(n, grupo);
  const limpiar = () => {
    vivos.forEach((d) => d.g.removeFromParent());
    vivos.length = 0;
  };
  const empezar = () => {
    limpiar();
    jugando = true;
    puntos = oleada = porSalir = 0;
    vidas = VIDAS;
    pausa = 0.6;
    marcador.ensuciar();
  };
  cartel.mostrar("Drones", n.sinVisor
    ? "Vienen por el lago, desde cualquier lado. Tocalos para dispararles. Las flechas rojas avisan de qué costado llegan."
    : "Vienen por el lago, desde cualquier lado. Apuntales con la mano y pellizcá para disparar. Sin manos, alcanza con mirarlos.", "Jugar", empezar);

  const lanzar = () => {
    const rapido = oleada >= 3 && Math.random() < 0.25;
    const pesado = !rapido && oleada >= 2 && Math.random() < 0.2;
    const color = pesado ? COLOR.violeta : rapido ? COLOR.ambar : COLOR.coral;
    const g = new Group();
    const aro = new Mesh(geoAro, new MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.45 }));
    g.add(new Mesh(geoCuerpo, new MeshLambertMaterial({ color: "#6d7d9c", flatShading: true })), aro);
    const ojo = new Mesh(geoOjo, new MeshBasicMaterial({ color }));
    ojo.position.z = 0.2;
    g.add(ojo);
    const abanico = Math.min(1.5, 0.65 + oleada * 0.14);
    const az = (Math.random() * 2 - 1) * abanico;
    const el = 0.03 + Math.random() * 0.5;
    const d = 20;
    g.position.set(Math.sin(az) * Math.cos(el) * d, 1.6 + Math.sin(el) * d, -Math.cos(az) * Math.cos(el) * d);
    const escala = pesado ? 1.5 : rapido ? 0.8 : 1;
    g.scale.setScalar(escala);
    grupo.add(g);
    vivos.push({ g, aro, color, velocidad: (rapido ? 5.4 : pesado ? 2 : 3) * (1 + oleada * 0.06), fase: Math.random() * 6, vaiven: rapido ? 0.4 : 1.1, vida: pesado ? 3 : 1, valor: pesado ? 300 : rapido ? 200 : 100, radio: 0.48 * escala });
  };

  const eje = new Vector3();
  const aux = new Vector3();
  const q = new Quaternion();
  const dibujarRayo = (desde: Vector3, hasta: Vector3) => {
    const m = new Mesh(geoRayo, new MeshBasicMaterial({ color: COLOR.agua, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    aux.subVectors(hasta, desde);
    const largo = aux.length();
    m.position.copy(desde).addScaledVector(aux, 0.5);
    m.quaternion.copy(q.setFromUnitVectors(ARRIBA, aux.normalize()));
    m.scale.y = largo;
    grupo.add(m);
    rayos.push({ m, vida: 0.12 });
  };

  /** El dron que está en la mira. Hay una ayuda de 1,5° para compensar el pulso de la mano. */
  const enMira = (origen: Vector3, dir: Vector3): Dron | null => {
    let mejor: Dron | null = null;
    let menor = 1;
    for (const d of vivos) {
      eje.subVectors(d.g.position, origen);
      const dist = eje.length();
      const angulo = Math.acos(Math.min(1, eje.dot(dir) / dist)) / (Math.atan(d.radio / dist) + 0.026);
      if (angulo < menor) {
        menor = angulo;
        mejor = d;
      }
    }
    return mejor;
  };

  const disparar = (origen: Vector3, dir: Vector3, desde: Vector3) => {
    recarga = 0.16;
    const d = enMira(origen, dir);
    n.sonido.laser(desde);
    dibujarRayo(desde, d ? d.g.position : aux.copy(origen).addScaledVector(dir, 40).clone());
    if (!d) return;
    d.vida--;
    if (d.vida > 0) {
      chispas.lanzar(d.g.position, d.color, 8, 2, 0.04);
      n.sonido.tono({ hz: 320, a: 200, s: 0.1, vol: 0.2, tipo: "square", donde: d.g.position });
      return;
    }
    puntos += d.valor;
    chispas.lanzar(d.g.position, d.color, 26, 4.5, 0.07);
    n.sonido.explosion(d.g.position);
    d.g.removeFromParent();
    vivos.splice(vivos.indexOf(d), 1);
    marcador.ensuciar();
  };

  const ojo = new Vector3();
  const mira = new Vector3();
  return {
    grupo,
    noche: 0.55,
    actualizar(dt, t) {
      n.interfaz.distanciaLibre = 8;
      chispas.actualizar(dt);
      for (let i = rayos.length - 1; i >= 0; i--) {
        const r = rayos[i];
        r.vida -= dt;
        r.m.material.opacity = Math.max(0, r.vida / 0.12);
        if (r.vida <= 0) {
          r.m.removeFromParent();
          r.m.material.dispose();
          rayos.splice(i, 1);
        }
      }
      flechas.forEach((f) => (f.visible = false));
      if (!jugando) return;

      n.ojo(ojo);
      n.mirada(mira);
      if (porSalir > 0) {
        espera -= dt;
        if (espera <= 0) {
          lanzar();
          porSalir--;
          espera = Math.max(0.55, 1.7 - oleada * 0.12) * (0.7 + Math.random() * 0.6);
        }
      } else if (!vivos.length) {
        pausa -= dt;
        if (pausa <= 0) {
          oleada++;
          porSalir = 4 + oleada * 2;
          espera = 0.5;
          pausa = 2;
          if (oleada > 1) {
            puntos += 250;
            n.sonido.acierto();
          }
          marcador.ensuciar();
        }
      }

      recarga -= dt;
      for (const p of n.punteros) if (p.activo && p.inicio && recarga <= 0) disparar(p.origen, p.dir, p.mano ? p.mano.pinza : aux.set(ojo.x + 0.15, ojo.y - 0.25, ojo.z).clone());
      if (!n.conManos() && !n.sinVisor) {
        // Con la mirada dispara solo al mantener un dron en la mira.
        mirando = enMira(ojo, mira) ? mirando + dt : 0;
        if (mirando > 0.28 && recarga <= 0) {
          disparar(ojo, mira, aux.set(ojo.x + 0.15, ojo.y - 0.25, ojo.z).clone());
          recarga = 0.3;
        }
      }

      for (let i = vivos.length - 1; i >= 0; i--) {
        const d = vivos[i];
        eje.subVectors(ojo, d.g.position);
        const dist = eje.length();
        eje.divideScalar(dist);
        d.g.position.addScaledVector(eje, d.velocidad * dt);
        aux.crossVectors(eje, ARRIBA).normalize();
        d.g.position.addScaledVector(aux, Math.sin(t * 2.2 + d.fase) * d.vaiven * dt * Math.min(1, dist / 6));
        d.g.lookAt(ojo);
        d.aro.rotation.set(Math.PI / 2 + Math.sin(t * 3 + d.fase) * 0.3, 0, t * 5);
        if (dist < 9) {
          const lado = aux.dot(mira) * -1; // hacia qué costado de la vista está
          if (-eje.dot(mira) < 0.72) flechas[lado > 0 ? 0 : 1].visible = Math.sin(t * 14) > -0.4;
        }
        if (dist < LLEGADA) {
          vidas--;
          chispas.lanzar(d.g.position, COLOR.coral, 30, 3, 0.06);
          n.sonido.error(d.g.position);
          d.g.removeFromParent();
          vivos.splice(i, 1);
          marcador.ensuciar();
          if (vidas <= 0) {
            jugando = false;
            limpiar();
            cartel.mostrar("Te pasaron por arriba", `${puntos} puntos en ${oleada} ${oleada === 1 ? "oleada" : "oleadas"}.\n${anotar(n, "drones", puntos)}`, "Otra vez", empezar);
            return;
          }
        }
      }
    },
    salir() {
      n.interfaz.distanciaLibre = 4;
      flechas.forEach((f) => f.removeFromParent());
      n.interfaz.quitar(marcador, cartel.panel);
      chispas.soltar();
    },
  };
};

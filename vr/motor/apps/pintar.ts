import { CapsuleGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, SphereGeometry, Vector3 } from "three";
import type { Fabrica } from "../nucleo/nucleo.ts";
import type { Puntero } from "../ui/interfaz.ts";
import * as icono from "../ui/iconos.ts";
import { COLOR, Panel } from "../ui/panel.ts";

const MAXIMO = 9000;
const COLORES = [COLOR.crema, COLOR.coral, COLOR.ambar, COLOR.verde, COLOR.agua, "#6fa8ff", COLOR.violeta, "#ff9ec4"];
const GROSORES = [0.006, 0.014, 0.03];
const ALCANCE = 1.7; // el pincel va más lejos que la mano: se puede dibujar grande sin perderla de la cámara
const ARRIBA = new Vector3(0, 1, 0);

export const pintar: Fabrica = (n) => {
  const grupo = new Group();
  let color = 2;
  let grosor = 1;
  let arcoiris = false;
  let usados = 0;
  const trazos: number[] = []; // dónde empieza cada trazo
  const material = new MeshLambertMaterial({ color: "#ffffff", emissive: "#444444" });
  const malla = new InstancedMesh(new CapsuleGeometry(1, 1, 3, 7), material, MAXIMO);
  malla.instanceMatrix.setUsage(DynamicDrawUsage);
  malla.frustumCulled = false;
  malla.count = 0;
  malla.setColorAt(0, new Color());
  const puntas = [0, 1].map(() => new Mesh(new SphereGeometry(1, 14, 10), new MeshLambertMaterial({ emissive: "#555555" })));
  grupo.add(malla, ...puntas);

  const m = new Matrix4();
  const q = new Quaternion();
  const d = new Vector3();
  const c = new Vector3();
  const e = new Vector3();
  const tono = new Color();
  const agregar = (a: Vector3, b: Vector3) => {
    if (usados >= MAXIMO) return;
    const r = GROSORES[grosor];
    d.subVectors(b, a);
    const largo = Math.max(0.001, d.length());
    q.setFromUnitVectors(ARRIBA, d.divideScalar(largo));
    malla.setMatrixAt(usados, m.compose(c.addVectors(a, b).multiplyScalar(0.5), q, e.set(r, (largo + 2 * r) / 3, r)));
    malla.setColorAt(usados, arcoiris ? tono.setHSL((usados * 0.012) % 1, 0.85, 0.65) : tono.set(COLORES[color]));
    malla.instanceMatrix.addUpdateRange(usados * 16, 16);
    malla.instanceColor!.addUpdateRange(usados * 3, 3);
    malla.instanceMatrix.needsUpdate = malla.instanceColor!.needsUpdate = true;
    malla.count = ++usados;
  };

  const paleta = new Panel(620, 760, 0.8, (g) => {
    g.fondo();
    COLORES.forEach((hex, i) => {
      const x = 40 + (i % 4) * 138;
      const y = 40 + Math.floor(i / 4) * 138;
      const elegido = !arcoiris && color === i;
      const est = g.zona({ id: `c${i}`, x, y, w: 124, h: 124, accion: () => { color = i; arcoiris = false; paleta.ensuciar(); } });
      g.caja(x + 8, y + 8, 108, 108, 54, hex, elegido || est ? COLOR.crema : undefined, elegido ? 12 : 6);
      if (elegido) g.caja(x + 47, y + 47, 30, 30, 15, COLOR.noche);
    });
    g.boton("arcoiris", 40, 326, 540, 88, { texto: "Arcoíris", activo: arcoiris, accion: () => { arcoiris = !arcoiris; paleta.ensuciar(); } });
    ["Fino", "Medio", "Grueso"].forEach((t, i) => g.boton(`g${i}`, 40 + i * 184, 430, 172, 88, { texto: t, activo: grosor === i, accion: () => { grosor = i; paleta.ensuciar(); } }));
    g.boton("deshacer", 40, 534, 264, 88, { texto: "Deshacer", icono: icono.deshacer, px: 30, apagado: !trazos.length, accion: () => { malla.count = usados = trazos.pop() ?? 0; paleta.ensuciar(); } });
    g.boton("limpiar", 316, 534, 264, 88, { texto: "Borrar todo", px: 30, apagado: !trazos.length, accion: () => { malla.count = usados = trazos.length = 0; paleta.ensuciar(); } });
    g.texto(n.conManos() || n.ajustes.puntero === "manos" ? "Pellizcá y mové la mano para pintar" : n.sinVisor ? "Pintá con el dedo" : "Mostrá una mano para pintar", g.w / 2, 684, { px: 29, alinear: "center", color: COLOR.suave });
  }).ubicar(n.sinVisor ? -0.98 : -1.15, n.sinVisor ? 1.6 : 1.45, n.sinVisor ? -1.75 : -1.25, 0, 1.6, 0);
  n.interfaz.agregar(grupo, paleta);
  n.interfaz.distanciaLibre = 2;

  const ultimo = new Map<Puntero, Vector3>();
  const ojo = new Vector3();
  const punta = new Vector3();
  let conManos = n.conManos();
  return {
    grupo,
    noche: 0.45,
    conDedo: true,
    actualizar() {
      if (conManos !== n.conManos()) {
        conManos = n.conManos();
        paleta.ensuciar();
      }
      n.ojo(ojo);
      puntas.forEach((p) => (p.visible = false));
      n.punteros.forEach((p) => {
        const pintando = p.activo && p.apretado && !p.tomada && !p.panel;
        if (p.mano) punta.subVectors(p.mano.pinza, ojo).multiplyScalar(ALCANCE).add(ojo);
        else punta.copy(ojo).addScaledVector(p.dir, 1.4);
        const esfera = p.mano ? puntas[p.mano.lado] : null;
        if (esfera && p.activo && !p.panel) {
          esfera.visible = true;
          esfera.position.copy(punta);
          esfera.scale.setScalar(GROSORES[grosor] * 1.15);
          esfera.material.color.set(arcoiris ? COLOR.crema : COLORES[color]);
        }
        const antes = ultimo.get(p);
        if (!pintando) return void ultimo.delete(p);
        if (!antes) {
          if (!trazos.length) paleta.ensuciar();
          trazos.push(usados);
          ultimo.set(p, punta.clone());
          agregar(punta, punta);
        } else if (antes.distanceTo(punta) > Math.max(0.008, GROSORES[grosor] * 0.5)) {
          agregar(antes, punta);
          antes.copy(punta);
        }
      });
    },
    salir() {
      n.interfaz.distanciaLibre = 4;
      n.interfaz.quitar(paleta);
      malla.dispose();
      malla.geometry.dispose();
      material.dispose();
    },
  };
};

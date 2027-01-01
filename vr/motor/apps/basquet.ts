import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry, TorusGeometry, Vector3 } from "three";
import type { Fabrica } from "../nucleo/nucleo.ts";
import type { Puntero } from "../ui/interfaz.ts";
import { COLOR, Panel, TITULO } from "../ui/panel.ts";
import { anotar, Cartel, Chispas } from "./comun.ts";
import { ARO, avanzar, lanzamiento, RADIO, TABLERO } from "./tiro.ts";

const DURACION = 60;
const PASO = 1 / 180;

interface Pelota {
  m: Mesh;
  v: Vector3;
  libre: boolean;
  entro: boolean;
  toco: boolean;
  edad: number;
}

const ABAJO = new Vector3(0, -0.34, 0); // dónde espera la pelota en modo celular

export const basquet: Fabrica = (n) => {
  const grupo = new Group();
  const chispas = new Chispas();
  grupo.add(chispas.malla);

  const naranja = new MeshLambertMaterial({ color: "#f07f35", emissive: "#4a1f06" });
  const tablero = new Mesh(new BoxGeometry(TABLERO.ancho, TABLERO.alto, 0.05), new MeshLambertMaterial({ color: COLOR.crema, emissive: "#8a857b" }));
  tablero.position.set(0, TABLERO.y, TABLERO.z - 0.025);
  const cuadro = new Group();
  for (const [x, y, w, h] of [[0, 0.16, 0.52, 0.03], [0, -0.2, 0.52, 0.03], [-0.245, -0.02, 0.03, 0.36], [0.245, -0.02, 0.03, 0.36]]) {
    const b = new Mesh(new BoxGeometry(w, h, 0.01), new MeshBasicMaterial({ color: COLOR.coral }));
    b.position.set(x, TABLERO.y + y - 0.08, TABLERO.z + 0.006);
    cuadro.add(b);
  }
  const aro = new Mesh(new TorusGeometry(ARO.radio, 0.018, 8, 36), new MeshLambertMaterial({ color: COLOR.coral, emissive: "#7a2016" }));
  aro.rotation.x = Math.PI / 2;
  aro.position.set(ARO.x, ARO.y, ARO.z);
  const poste = new Mesh(new CylinderGeometry(0.06, 0.08, 4.6, 12), new MeshLambertMaterial({ color: "#33435f" }));
  poste.position.set(0, 1.0, TABLERO.z - 0.14);
  // Red: hilos que se cierran hacia abajo
  const red = new Group();
  const hilo = new CylinderGeometry(0.006, 0.006, 0.42, 4);
  const blanco = new MeshBasicMaterial({ color: "#e9eef7" });
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    const a = (i / 12) * Math.PI * 2;
    const h = new Mesh(hilo, blanco);
    const arriba = new Vector3(Math.cos(a) * ARO.radio, 0, Math.sin(a) * ARO.radio);
    const abajo = new Vector3(Math.cos(a + s * 0.52) * 0.15, -0.38, Math.sin(a + s * 0.52) * 0.15);
    h.position.addVectors(arriba, abajo).multiplyScalar(0.5);
    h.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), arriba.sub(abajo).normalize());
    red.add(h);
  }
  red.position.copy(aro.position);
  grupo.add(tablero, cuadro, aro, poste, red);

  const geo = new SphereGeometry(RADIO, 24, 16);
  const pelotas: Pelota[] = Array.from({ length: 6 }, () => {
    const m = new Mesh(geo, naranja);
    const banda = new Mesh(new TorusGeometry(RADIO * 1.003, 0.0035, 4, 32), new MeshBasicMaterial({ color: "#2b1608" }));
    const otra = banda.clone();
    otra.rotation.y = Math.PI / 2;
    m.add(banda, otra);
    m.visible = false;
    grupo.add(m);
    return { m, v: new Vector3(), libre: false, entro: false, toco: false, edad: 0 };
  });

  let jugando = false;
  let queda = DURACION;
  let puntos = 0;
  let racha = 0;
  let enMano: Pelota | null = null;
  let quien: Puntero | null = null;
  let aviso = "";
  let sacudida = 0;
  let segundo = -1;
  let carga = 0;

  const marcador = new Panel(620, 260, 1.2, (g) => {
    g.fondo(COLOR.noche);
    g.texto(String(puntos), 50, 150, { px: 128, peso: 700, familia: TITULO });
    g.texto(`${Math.ceil(queda)} s`, g.w - 50, 100, { px: 64, peso: 700, familia: TITULO, alinear: "right", color: queda <= 10 && jugando ? COLOR.coral : COLOR.ambar });
    g.texto(aviso || (racha > 1 ? `${racha} seguidos` : ""), g.w - 50, 160, { px: 34, alinear: "right", color: COLOR.suave });
    g.texto(n.conManos() ? "Pellizcá, llevá la mano hacia arriba y soltá" : n.sinVisor ? "Deslizá el dedo hacia arriba" : "Mirá el cuadrito rojo sin moverte", g.w / 2, 222, { px: 28, alinear: "center", color: COLOR.suave });
  }).ubicar(1.75, 2.2, -3.1, 0, 1.6, 0);
  n.interfaz.agregar(grupo, marcador);

  const cartel = new Cartel(n, grupo);
  cartel.panel.ubicar(0, 1.45, -1.7, 0, 1.6, 0);
  const empezar = () => {
    jugando = true;
    queda = DURACION;
    puntos = racha = carga = 0;
    aviso = "";
    marcador.ensuciar();
  };
  cartel.mostrar("Básquet", `Tenés 60 segundos. ${n.sinVisor ? "Deslizá el dedo hacia arriba, rápido, para tirar." : "Pellizcá para agarrar la pelota, movela hacia arriba y soltala."} Limpia vale 3, tocando el aro vale 2.`, "Jugar", empezar);

  const tomar = (): Pelota => {
    const p = pelotas.find((x) => !x.m.visible) ?? pelotas.reduce((a, b) => (a.edad > b.edad ? a : b));
    Object.assign(p, { libre: false, entro: false, toco: false, edad: 0 });
    p.m.visible = true;
    return p;
  };
  const lanzar = (p: Pelota, fuerza: number, desvio: number) => {
    const v = lanzamiento(p.m.position, fuerza, desvio);
    p.v.set(v.x, v.y, v.z);
    p.libre = true;
    n.sonido.ruido({ s: 0.12, vol: 0.12, hz: 700, a: 1500, donde: p.m.position });
  };

  const ojo = new Vector3();
  const mira = new Vector3();
  const aux = new Vector3();
  let agarrada = false;
  const antesMira = new Vector3(0, 0, -1);
  let acumulado = 0;

  const conLaMano = () => {
    for (const p of n.punteros) {
      if (p.tipo !== "mano" || !p.activo || !p.inicio || p.panel || enMano) continue;
      enMano = tomar();
      quien = p;
      n.sonido.tono({ hz: 240, s: 0.06, vol: 0.15 });
    }
    if (!enMano || !quien?.mano) return;
    const mano = quien.mano;
    if (mano.visible) enMano.m.position.copy(mano.pinza).add(new Vector3(0, 0.05, -0.05));
    if (quien.apretado) return;
    const v = mano.velocidad;
    const rapidez = v.length();
    if (!mano.visible || rapidez < 0.35) {
      enMano.libre = true; // la soltó sin tirar
      enMano.v.set(0, 0, 0);
    } else {
      // La cámara mide bien el gesto pero no la fuerza exacta: se ayuda a acercar el tiro al ideal.
      const fuerza = 1 + Math.max(-0.16, Math.min(0.16, (rapidez / 1.5 - 1) * 0.11));
      const costado = Math.max(-0.22, Math.min(0.22, (v.x / Math.max(0.6, rapidez)) * 0.16));
      lanzar(enMano, fuerza, costado);
    }
    enMano = quien = null;
  };

  // Modo celular: la pelota espera abajo, se agarra con el dedo y se tira deslizando hacia arriba.
  const rastro: { t: number; x: number; y: number }[] = [];
  const conElDedo = () => {
    const p = n.dedo;
    n.ojo(ojo);
    n.mirada(mira);
    enMano ??= tomar();
    if (p.inicio && !p.panel) {
      agarrada = true;
      rastro.length = 0;
    }
    const ahora = performance.now();
    if (agarrada) {
      rastro.push({ t: ahora, x: Math.atan2(p.dir.x, -p.dir.z), y: Math.asin(p.dir.y) });
      while (rastro.length > 2 && ahora - rastro[0].t > 140) rastro.shift();
    }
    const destino = agarrada ? aux.copy(ojo).addScaledVector(p.dir, 1.05) : aux.copy(ojo).addScaledVector(mira, 1.05).add(ABAJO);
    enMano.m.position.lerp(destino, enMano.edad ? 0.5 : 1);
    enMano.edad = 1;
    if (!agarrada || p.apretado) return;
    agarrada = false;
    const a = rastro[0];
    const b = rastro[rastro.length - 1];
    const s = Math.max(0.03, (b.t - a.t) / 1000);
    const sube = (b.y - a.y) / s;
    if (sube < 0.5) return; // no llegó a ser un tiro: la pelota vuelve a su lugar
    enMano.edad = 0;
    lanzar(enMano, 1.05 + Math.max(-0.15, Math.min(0.15, (sube / 2.6 - 1) * 0.09)), Math.max(-0.22, Math.min(0.22, ((b.x - a.x) / s / sube) * 0.3)));
    enMano = null;
  };

  const conLaMirada = (dt: number) => {
    // Con la cabeza quieta se carga el tiro; sale hacia donde se está mirando.
    n.ojo(ojo);
    n.mirada(mira);
    const quieta = mira.angleTo(antesMira) / Math.max(dt, 0.001) < 0.35;
    antesMira.copy(mira);
    enMano ??= tomar();
    enMano.m.position.copy(ojo).addScaledVector(mira, 0.75);
    enMano.m.position.y -= 0.32;
    const haciaElAro = mira.z < -0.6;
    carga = quieta && haciaElAro ? carga + dt : Math.max(0, carga - dt * 2);
    const apreto = n.punteros.some((p) => p.activo && p.inicio && !p.panel);
    if (carga < 1.3 && !apreto) return;
    const ideal = Math.atan2(TABLERO.y - 0.1 - ojo.y, ojo.z - TABLERO.z);
    const altura = Math.asin(mira.y) - ideal;
    const desvio = Math.atan2(mira.x, -mira.z) - Math.atan2(ARO.x - ojo.x, ojo.z - ARO.z);
    lanzar(enMano, 1 + Math.max(-0.3, Math.min(0.3, altura * 0.75)), desvio);
    enMano = null;
    carga = 0;
  };

  return {
    grupo,
    noche: 0.15,
    conDedo: true,
    actualizar(dt) {
      chispas.actualizar(dt);
      sacudida = Math.max(0, sacudida - dt * 2.4);
      red.scale.set(1 + Math.sin(sacudida * 18) * sacudida * 0.16, 1 + sacudida * 0.18, 1 + Math.sin(sacudida * 18) * sacudida * 0.16);
      if (jugando) {
        queda -= dt;
        if (Math.ceil(queda) !== segundo) {
          segundo = Math.ceil(queda);
          marcador.ensuciar();
          if (queda <= 5 && queda > 0) n.sonido.tono({ hz: 880, s: 0.08, vol: 0.12 });
        }
        if (n.conManos()) {
          if (enMano && !quien) { enMano.m.visible = false; enMano = null; }
          conLaMano();
        } else {
          quien = null;
          if (n.sinVisor) conElDedo();
          else conLaMirada(dt);
        }
        if (queda <= 0) {
          jugando = false;
          if (enMano) enMano.m.visible = false;
          enMano = quien = null;
          agarrada = false;
          n.sonido.tono({ hz: 220, s: 0.8, vol: 0.25, tipo: "sawtooth", corte: 900 });
          cartel.mostrar("¡Tiempo!", `${puntos} puntos.\n${anotar(n, "basquet", puntos)}`, "Otra vez", empezar);
        }
      }
      acumulado = Math.min(acumulado + dt, 0.1);
      for (; acumulado >= PASO; acumulado -= PASO) {
        for (const p of pelotas) {
          if (!p.libre || !p.m.visible) continue;
          const pos = p.m.position;
          const fuerte = p.v.length();
          const que = avanzar(pos, p.v, PASO);
          if (que === "gol" && !p.entro && jugando) {
            p.entro = true;
            p.v.multiplyScalar(0.55);
            racha++;
            puntos += p.toco ? 2 : 3;
            aviso = p.toco ? "+2" : "¡Limpia! +3";
            sacudida = 1;
            n.sonido.ruido({ s: 0.3, vol: 0.3, hz: 2600, a: 900, donde: pos });
            n.sonido.acierto(aro.position);
            chispas.lanzar(aro.position, COLOR.ambar, 22, 2.4);
            marcador.ensuciar();
          } else if ((que === "aro" || que === "tablero") && fuerte > 0.8) {
            p.toco = true;
            n.sonido.tono({ hz: que === "aro" ? 420 : 190, s: 0.12, vol: Math.min(0.3, fuerte * 0.05), tipo: "triangle", donde: pos });
          } else if (que === "piso" && fuerte > 0.8) {
            n.sonido.tono({ hz: 120, a: 70, s: 0.1, vol: Math.min(0.3, fuerte * 0.06), donde: pos });
            if (!p.entro && racha && !p.toco) { racha = 0; aviso = ""; marcador.ensuciar(); }
          }
        }
      }
      for (const p of pelotas) {
        if (!p.libre) continue;
        p.edad += dt;
        p.m.rotation.x -= p.v.length() * dt * 2;
        if (p.edad > 5 || p.m.position.y < -1.2) {
          if (p.m.position.y < -1.2 && p.m.visible) chispas.lanzar(p.m.position.setY(-1), "#bcd6f5", 10, 1.8, 0.03); // cayó al lago
          if (!p.entro && racha) { racha = 0; aviso = ""; marcador.ensuciar(); }
          p.m.visible = p.libre = false;
        }
      }
    },
    salir() {
      n.interfaz.quitar(marcador, cartel.panel);
      chispas.soltar();
    },
  };
};

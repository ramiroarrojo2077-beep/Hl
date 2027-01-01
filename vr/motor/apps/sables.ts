import { AdditiveBlending, BoxGeometry, CapsuleGeometry, Color, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from "three";
import type { Fabrica } from "../nucleo/nucleo.ts";
import { COLOR, Panel, TITULO } from "../ui/panel.ts";
import { anotar, Cartel, Chispas } from "./comun.ts";
import { COMPASES, componer, PULSO, type Bloque } from "./partitura.ts";

const VELOCIDAD = 7; // m/s
const PLANO = -1.0; // dónde está el bloque justo en el pulso
const LARGO = 0.95;
const COLORES = [COLOR.coral, COLOR.agua];
const COLUMNAS = [-0.45, -0.16, 0.16, 0.45];
const FILAS = [1.26, 1.52, 1.78];
const NOTAS = [55, 65.41, 49, 58.27]; // La, Do, Sol, Sib
const ARRIBA = new Vector3(0, 1, 0);

interface Volador {
  dato: Bloque;
  malla: Mesh;
}

export const sables: Fabrica = (n) => {
  const grupo = new Group();
  const chispas = new Chispas(4);
  grupo.add(chispas.malla);

  // Pista
  const piso = new Mesh(new PlaneGeometry(1.7, 44), new MeshBasicMaterial({ color: "#0d1a33", transparent: true, opacity: 0.88 }));
  piso.rotation.x = -Math.PI / 2;
  piso.position.set(0, 0.02, -23);
  const rieles = [-0.86, 0.86].map((x, i) => {
    const m = new Mesh(new BoxGeometry(0.035, 0.035, 44), new MeshBasicMaterial({ color: COLORES[i] }));
    m.position.set(x, 0.04, -23);
    return m;
  });
  const arcos = Array.from({ length: 6 }, (_, i) => {
    const g = new Group();
    const mat = new MeshBasicMaterial({ color: "#2c4675" });
    for (const [x, y, w, h] of [[-1.9, 1.6, 0.06, 3.4], [1.9, 1.6, 0.06, 3.4], [0, 3.3, 3.86, 0.06]]) {
      const b = new Mesh(new BoxGeometry(w, h, 0.06), mat);
      b.position.set(x, y, 0);
      g.add(b);
    }
    g.position.z = -6 - i * 7;
    g.userData.mat = mat;
    return g;
  });
  grupo.add(piso, ...rieles, ...arcos);

  // Sables
  const filos = [0, 1].map((i) => {
    const g = new Group();
    const hoja = new Mesh(new CapsuleGeometry(0.011, LARGO, 4, 10), new MeshBasicMaterial({ color: new Color(COLORES[i]).lerp(new Color("#ffffff"), 0.65) }));
    const brillo = new Mesh(new CapsuleGeometry(0.034, LARGO, 4, 12), new MeshBasicMaterial({ color: COLORES[i], transparent: true, opacity: 0.38, blending: AdditiveBlending, depthWrite: false }));
    hoja.position.y = brillo.position.y = LARGO / 2 + 0.09;
    const mango = new Mesh(new CapsuleGeometry(0.02, 0.15, 4, 10), new MeshLambertMaterial({ color: "#c8d2e4" }));
    g.add(hoja, brillo, mango);
    g.visible = false;
    grupo.add(g);
    return { g, base: new Vector3(), punta: new Vector3(), antesBase: new Vector3(), antesPunta: new Vector3(), dir: new Vector3(0, 1, 0), activo: false };
  });

  const geoBloque = new BoxGeometry(0.27, 0.27, 0.27);
  const geoBorde = new EdgesGeometry(geoBloque);
  const geoMitad = new BoxGeometry(0.13, 0.27, 0.27);
  const materiales = COLORES.map((c) => new MeshLambertMaterial({ color: c, emissive: new Color(c).multiplyScalar(0.7) }));
  const borde = new LineBasicMaterial({ color: "#ffffff" });
  const reserva: Mesh[] = [];
  const voladores: Volador[] = [];
  const mitades: { m: Mesh; v: Vector3; giro: number; vida: number }[] = [];

  let jugando = false;
  let comienzo = 0;
  let notas: Bloque[] = [];
  let proxima = 0;
  let puntos = 0;
  let racha = 0;
  let mejorRacha = 0;
  let cortados = 0;
  let energia = 1;
  let pasoMusica = 0;

  const marcador = new Panel(560, 330, 0.95, (g) => {
    g.fondo(COLOR.noche);
    g.texto(String(puntos), g.w / 2, 130, { px: 116, peso: 700, familia: TITULO, alinear: "center" });
    g.texto(racha > 1 ? `Racha ${racha} · ×${multiplicador()}` : " ", g.w / 2, 196, { px: 38, alinear: "center", color: COLOR.ambar });
    g.caja(50, 240, g.w - 100, 30, 15, COLOR.elevado);
    if (energia > 0.02) g.caja(50, 240, Math.max(30, (g.w - 100) * energia), 30, 15, energia < 0.3 ? COLOR.coral : COLOR.verde);
  }).ubicar(n.sinVisor ? -1.3 : -1.55, n.sinVisor ? 2.1 : 1.75, -2.4, 0, 1.6, 0);
  n.interfaz.agregar(grupo, marcador);
  const multiplicador = () => (racha >= 24 ? 4 : racha >= 12 ? 3 : racha >= 5 ? 2 : 1);

  const cartel = new Cartel(n, grupo);
  const empezar = () => {
    jugando = true;
    comienzo = n.sonido.ahora() + 1.6;
    notas = componer(Math.floor(Math.random() * 1e6));
    proxima = puntos = racha = mejorRacha = cortados = pasoMusica = 0;
    energia = 1;
    marcador.ensuciar();
  };
  const terminar = (completo: boolean) => {
    jugando = false;
    while (voladores.length) guardar(voladores.pop()!.malla);
    const total = notas.length;
    cartel.mostrar(completo ? "¡Canción completa!" : "Se cortó la música", `${puntos} puntos · ${cortados} de ${total} bloques · mejor racha ${mejorRacha}.\n${anotar(n, "sables", puntos)}`, "Otra vez", empezar);
  };
  const guardar = (m: Mesh) => {
    m.visible = false;
    reserva.push(m);
  };
  cartel.mostrar("Sables", "Cortá los bloques cuando llegan a vos. Coral con la izquierda, turquesa con la derecha: el color correcto vale doble. " + (n.sinVisor ? "Cortalos pasando el dedo por la pantalla." : "Sin manos, cortás con la mirada."), "Jugar", empezar);

  /** Música: batería, bajo y arpegio, programados apenas antes de que suenen. */
  const musica = (ahora: number) => {
    while (pasoMusica < COMPASES * 16 && comienzo + pasoMusica * (PULSO / 4) < ahora + 0.12) {
      const t = comienzo + pasoMusica * (PULSO / 4);
      const compas = Math.floor(pasoMusica / 16);
      const p = pasoMusica % 16;
      const estribillo = Math.floor(compas / 8) % 2 === 1;
      const raiz = NOTAS[Math.floor(compas / 2) % 4];
      if (p % 4 === 0) n.sonido.tono({ hz: 130, a: 42, s: 0.2, vol: 0.5, t });
      if (compas >= 2 && p % 8 === 4) n.sonido.ruido({ s: 0.14, vol: 0.2, hz: 1900, t });
      if (compas >= 1 && p % 4 === 2) n.sonido.ruido({ s: 0.045, vol: 0.09, hz: 8000, tipo: "highpass", t });
      if (compas >= 2 && [0, 3, 6, 10, 12].includes(p)) n.sonido.tono({ hz: raiz, s: 0.2, vol: 0.24, tipo: "sawtooth", corte: 420, t });
      if ((estribillo || compas >= 28) && p % 2 === 0) n.sonido.tono({ hz: raiz * [4, 6, 8, 9.6, 8, 6, 12, 8][p / 2], s: 0.16, vol: 0.07, tipo: "square", corte: 2400, t });
      else if (compas >= 4 && p % 8 === 0) n.sonido.tono({ hz: raiz * (p ? 6 : 8), s: 0.7, vol: 0.07, tipo: "triangle", t });
      pasoMusica++;
    }
  };

  const ojo = new Vector3();
  const mira = new Vector3();
  const q = new Quaternion();
  const a = new Vector3();
  const b = new Vector3();
  const p = new Vector3();

  const moverSables = (dt: number) => {
    const conManos = n.conManos();
    filos.forEach((f, i) => {
      f.antesBase.copy(f.base);
      f.antesPunta.copy(f.punta);
      const antes = f.activo;
      const mano = n.rastreador.manos[i];
      if (conManos) {
        f.activo = mano.visible;
        if (f.activo) {
          mano.direccion(p);
          p.y += 0.35; // el sable apunta un poco más arriba que la mano: menos cansancio
          f.dir.lerp(p.normalize(), 1 - Math.exp(-dt * 22)).normalize();
          f.base.copy(mano.puntos[9]).lerp(mano.puntos[0], 0.35);
        }
      } else {
        // Sin manos, un solo sable sigue la mirada, o el dedo en modo celular.
        f.activo = i === 1;
        if (f.activo) {
          n.ojo(ojo);
          f.base.set(ojo.x + 0.12, ojo.y - 0.5, ojo.z - 0.35);
          f.dir.copy(ojo).addScaledVector(n.sinVisor ? mira.copy(n.dedo.dir) : n.mirada(mira), 1.15).sub(f.base).normalize();
        }
      }
      f.g.visible = f.activo && !cartel.abierto;
      f.g.position.copy(f.base);
      f.g.quaternion.copy(q.setFromUnitVectors(ARRIBA, f.dir));
      f.punta.copy(f.base).addScaledVector(f.dir, LARGO + 0.1);
      if (!antes) {
        f.antesBase.copy(f.base);
        f.antesPunta.copy(f.punta);
      }
    });
  };

  /** ¿El filo pasó por el bloque entre el cuadro anterior y este? */
  const toca = (f: (typeof filos)[number], centro: Vector3): boolean => {
    for (let paso = 0; paso <= 4; paso++) {
      a.lerpVectors(f.antesBase, f.base, paso / 4);
      b.lerpVectors(f.antesPunta, f.punta, paso / 4).sub(a);
      const t = Math.max(0, Math.min(1, p.subVectors(centro, a).dot(b) / b.lengthSq()));
      if (a.addScaledVector(b, t).distanceTo(centro) < 0.21) return true;
    }
    return false;
  };

  const cortar = (v: Volador, filo: number, mirada: boolean) => {
    const bien = mirada || filo === v.dato.mano;
    racha++;
    mejorRacha = Math.max(mejorRacha, racha);
    cortados++;
    puntos += (bien ? 100 : 50) * multiplicador();
    energia = Math.min(1, energia + 0.03);
    const donde = v.malla.position;
    chispas.lanzar(donde, COLORES[v.dato.mano], 14, 2.6);
    n.sonido.ruido({ s: 0.1, vol: 0.28, hz: 3200, a: 900, donde });
    n.sonido.tono({ hz: 440 * 2 ** (([0, 3, 5, 7, 10, 12][racha % 6]) / 12), s: 0.16, vol: 0.14, tipo: "triangle", donde });
    for (const lado of [-1, 1]) {
      const m = new Mesh(geoMitad, materiales[v.dato.mano]);
      m.position.copy(donde);
      m.position.x += lado * 0.07;
      grupo.add(m);
      mitades.push({ m, v: new Vector3(lado * 1.6, 1.2, 1.5), giro: lado * -6, vida: 0.7 });
    }
    marcador.ensuciar();
  };

  return {
    grupo,
    noche: 0.92,
    sinManos: true,
    conDedo: true,
    actualizar(dt) {
      moverSables(dt);
      chispas.actualizar(dt);
      for (let i = mitades.length - 1; i >= 0; i--) {
        const x = mitades[i];
        x.vida -= dt;
        x.v.y -= 9 * dt;
        x.m.position.addScaledVector(x.v, dt);
        x.m.rotation.z += x.giro * dt;
        if (x.vida <= 0) {
          x.m.removeFromParent();
          mitades.splice(i, 1);
        }
      }
      if (!jugando) return;
      const ahora = n.sonido.ahora();
      musica(ahora);
      const pulso = (ahora - comienzo) / PULSO;
      arcos.forEach((g, i) => (g.userData.mat as MeshBasicMaterial).color.set("#2c4675").lerp(new Color(COLORES[i % 2]), Math.max(0, 1 - (((pulso % 1) + 1) % 1) * 2.2) * 0.7));

      while (proxima < notas.length && notas[proxima].pulso * PULSO + comienzo - ahora < 40 / VELOCIDAD) {
        const dato = notas[proxima++];
        let malla = reserva.pop();
        if (!malla) {
          malla = new Mesh(geoBloque, materiales[0]);
          malla.add(new LineSegments(geoBorde, borde));
          grupo.add(malla);
        }
        malla.material = materiales[dato.mano];
        malla.visible = true;
        malla.rotation.set(0, 0, 0);
        voladores.push({ dato, malla });
      }
      const conManos = n.conManos();
      for (let i = voladores.length - 1; i >= 0; i--) {
        const v = voladores[i];
        const falta = v.dato.pulso * PULSO + comienzo - ahora;
        v.malla.position.set(COLUMNAS[v.dato.columna], FILAS[v.dato.fila], PLANO - falta * VELOCIDAD);
        const z = v.malla.position.z;
        if (z > -1.55 && z < 0.1) {
          const filo = filos.findIndex((f) => f.activo && toca(f, v.malla.position));
          if (filo >= 0) {
            cortar(v, filo, !conManos);
            guardar(v.malla);
            voladores.splice(i, 1);
            continue;
          }
        }
        if (z > 0.5) {
          racha = 0;
          energia -= 0.09;
          marcador.ensuciar();
          n.sonido.tono({ hz: 110, a: 70, s: 0.12, vol: 0.12 });
          guardar(v.malla);
          voladores.splice(i, 1);
        }
      }
      if (energia <= 0) {
        n.sonido.error();
        terminar(false);
      } else if (pulso > COMPASES * 4 + 1) terminar(true);
    },
    salir() {
      n.interfaz.quitar(marcador, cartel.panel);
      chispas.soltar();
    },
  };
};

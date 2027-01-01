import { ColorManagement, Group, LinearSRGBColorSpace, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Scene, Vector3, VideoTexture, WebGLRenderer } from "three";
import { ajustes as appAjustes } from "./apps/ajustes.ts";
import { basquet } from "./apps/basquet.ts";
import { cine } from "./apps/cine.ts";
import { calibrar } from "./apps/calibrar.ts";
import { drones } from "./apps/drones.ts";
import { inicio } from "./apps/inicio.ts";
import { montana } from "./apps/montana.ts";
import { navegador } from "./apps/navegador.ts";
import { pintar } from "./apps/pintar.ts";
import { sables } from "./apps/sables.ts";
import { Rastreador } from "./manos/rastreador.ts";
import { VistaMano } from "./manos/vista.ts";
import { Entorno } from "./mundo/entorno.ts";
import { combinar, type Ajustes } from "./nucleo/ajustes.ts";
import { ALTURA, Cabeza, posicionOjos, rumbo } from "./nucleo/cabeza.ts";
import { Estereo } from "./nucleo/estereo.ts";
import type { App, Fabrica, Nucleo } from "./nucleo/nucleo.ts";
import { medidasPantalla } from "./nucleo/optica.ts";
import { Sonido } from "./nucleo/sonido.ts";
import { guardarAjustes, leerAjustes, sistema as leerSistema, type Sistema } from "./nucleo/telefono.ts";
import * as icono from "./ui/iconos.ts";
import { Interfaz, Puntero } from "./ui/interfaz.ts";
import { COLOR, Panel, TITULO } from "./ui/panel.ts";

// Se trabaja directo en los colores de pantalla: ahorra una conversión por píxel y evita franjas en los cielos oscuros.
ColorManagement.enabled = false;

const APPS: Record<string, Fabrica> = { inicio, navegador, cine, sables, drones, basquet, montana, pintar, ajustes: appAjustes, calibrar };
const CAMARA_ADELANTE = 0.06; // m entre los ojos y la cámara con el teléfono en el visor
const NIVELES = [1, 0.82, 0.66, 0.52];
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function arrancar(): Promise<void> {
  const [guardado, telefono] = await Promise.all([leerAjustes().catch(() => null), leerSistema().catch(() => null), document.fonts.load("700 40px Bricolage"), document.fonts.load("500 40px Atkinson")]);
  const ajustes: Ajustes = combinar(guardado);
  const sistema: Sistema = telefono ?? { anchoMm: 0, altoMm: 0, camara: true, microfono: false, galeria: false, voz: false, bateria: -1 };

  const lienzo = $<HTMLCanvasElement>("lienzo");
  const renderer = new WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  const escena = new Scene();
  const jugador = new Group();
  const cabezaObj = new Group();
  jugador.add(cabezaObj);
  escena.add(jugador);
  const estereo = new Estereo(renderer, cabezaObj);
  estereo.ojos[0].layers.enable(1);
  estereo.ojos[1].layers.enable(2);
  estereo.mono.layers.enable(1);

  const cabeza = new Cabeza();
  cabeza.iniciar();
  const sonido = new Sonido();
  const interfaz = new Interfaz(sonido);
  const entorno = new Entorno(escena);
  const origenOjos = new Vector3(0, ALTURA, 0);
  const rastreador = new Rastreador(cabeza, ajustes);
  const vistas = rastreador.manos.map((m, i) => new VistaMano(m, i ? "#cfe9ec" : "#f3dcd0"));
  jugador.add(...vistas.map((v) => v.grupo));

  // ---- Punteros ----
  const deManos = rastreador.manos.map((m) => new Puntero("mano", m, escena));
  const deMirada = new Puntero("mirada", null, escena);
  const deRaton = new Puntero("raton", null, escena);
  const punteros = [...deManos, deMirada, deRaton];
  const ojo = new Vector3();
  const mirada = new Vector3();
  let ultimaMano = -1e9;
  let ultimoControl = -1e9;
  let ultimoDedo = -1e9;
  let pulsado = false; // botón del control Bluetooth o toque en la pantalla

  // ---- Estado ----
  let modo: "portada" | "colocando" | "vr" = "portada";
  let nombre = "";
  let app: App | null = null;
  let siguiente: string | null = null;
  let fundido = 0;
  let nivel = 0;

  const aplicarAjustes = () => {
    const css = { w: window.innerWidth, h: window.innerHeight };
    const mm = medidasPantalla(sistema, css.w, css.h);
    estereo.configurar({ ...mm, separacionMm: ajustes.separacion, distanciaMm: ajustes.distancia, curvatura: ajustes.curvatura });
    if (ajustes.calidad !== "auto") nivel = { alta: 0, media: 1, baja: 3 }[ajustes.calidad];
    const maximo = estereo.enEstereo ? 2560 : 1920 * NIVELES[nivel];
    const densidad = Math.min(window.devicePixelRatio || 1, maximo / Math.max(css.w, css.h));
    renderer.setPixelRatio(densidad);
    renderer.setSize(css.w, css.h, false);
    const base = Math.min(1280, Math.round((css.w * densidad) / 2));
    estereo.resolucion(Math.round(base * NIVELES[nivel]), nivel < 2 ? 4 : 2);
    sonido.volumen(ajustes.volumen);
  };

  let guardarLuego = 0;
  const nucleo: Nucleo = {
    escena, jugador, cabezaObj, cabeza, rastreador, interfaz, sonido, entorno, ajustes, sistema, punteros, aplicarAjustes, dedo: deRaton,
    get sinVisor() {
      return !estereo.enEstereo;
    },
    guardar() {
      clearTimeout(guardarLuego);
      guardarLuego = window.setTimeout(() => void guardarAjustes(ajustes).catch(() => {}), 400);
    },
    ir: (cual) => {
      if (APPS[cual]) siguiente = cual;
    },
    conManos() {
      const ahora = performance.now();
      if (app?.calibrando || ajustes.puntero === "mirada" || ahora - ultimoControl < 6000 || ahora - ultimoDedo < 4000 || (!estereo.enEstereo && rastreador.estado !== "listo")) return false;
      return ajustes.puntero === "manos" ? rastreador.estado === "listo" : ahora - ultimaMano < 2500;
    },
    pedirManos: () => {
      if (!quiereManos()) {
        if (nucleo.sinVisor) alternarManos();
        else {
          ajustes.puntero = "auto";
          void rastreador.iniciar();
        }
      }
    },
    ojo: (salida) => cabezaObj.getWorldPosition(salida),
    mirada: (salida) => salida.set(0, 0, -1).transformDirection(cabezaObj.matrixWorld),
  };

  const cambiar = (cual: string) => {
    app?.salir?.();
    app?.grupo.removeFromParent();
    nombre = cual;
    app = APPS[cual](nucleo);
    escena.add(app.grupo);
    entorno.oscurecer(app.noche ?? 0);
    entorno.muelle.visible = app.conMuelle ?? true;
  };

  // ---- Botonera a los pies: siempre está al bajar la vista ----
  let afuera = false;
  const botonera = new Panel(780, 200, 0.62, (g) => {
    g.fondo(COLOR.noche, 60);
    const boton = (i: number, id: string, texto: string, dibujo: (c: CanvasRenderingContext2D, s: number) => void, accion: () => void, activo = false) =>
      g.boton(id, 24 + i * 248, 24, 236, 152, { texto, icono: dibujo, px: 34, radio: 44, activo, accion });
    boton(0, "menu", "Menú", icono.casa, () => nucleo.ir("inicio"));
    boton(1, "centrar", "Centrar", icono.centrar, () => {
      cabeza.centrar();
      rumboBotonera = 0;
    });
    boton(2, "afuera", "Afuera", icono.ojo, () => alternarAfuera(), afuera);
  });
  let rumboBotonera = 0;
  interfaz.agregar(jugador, botonera);

  // ---- Ver afuera: lo que filma la cámara, puesto donde corresponde ----
  let texturaCamara: VideoTexture | null = null;
  const ventana = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ depthTest: false, depthWrite: false, toneMapped: false }));
  ventana.renderOrder = -15;
  ventana.frustumCulled = false;
  ventana.visible = false;
  jugador.add(ventana);
  const mostrarAfuera = (ahora: number) => {
    const ver = afuera && rastreador.estado === "listo" && modo === "vr" && !entorno.oculto;
    ventana.visible = ver;
    entorno.grupo.visible = !ver && !entorno.oculto;
    if (!ver) return;
    if (texturaCamara?.image !== rastreador.video) {
      texturaCamara?.dispose();
      texturaCamara = new VideoTexture(rastreador.video);
      ventana.material.map = texturaCamara;
      ventana.material.needsUpdate = true;
    }
    const w = rastreador.video.videoWidth || 4;
    const h = rastreador.video.videoHeight || 3;
    const largo = 2 * 10 * Math.tan((ajustes.campoCamara * Math.PI) / 360);
    ventana.scale.set((largo * w) / Math.max(w, h), (largo * h) / Math.max(w, h), 1);
    cabeza.en(ahora - ajustes.retrasoCamara, ventana.quaternion);
    ventana.position.set(0, 0, -10).applyQuaternion(ventana.quaternion).add(origenOjos);
  };

  // ---- Cartel pegado a la vista mientras se coloca el teléfono ----
  let cuenta = 0;
  const colocar = new Panel(900, 460, 0.95, (g) => {
    g.fondo();
    g.texto("Poné el teléfono en el visor", g.w / 2, 110, { px: 56, peso: 700, familia: TITULO, alinear: "center" });
    g.texto("Mirá al frente. Si ves doble, ajustá las perillas de los lentes.", g.w / 2, 176, { px: 36, alinear: "center", ancho: 780, color: COLOR.suave });
    g.texto(String(Math.max(1, Math.ceil(cuenta))), g.w / 2, 400, { px: 170, peso: 700, familia: TITULO, alinear: "center", color: COLOR.ambar });
  });
  colocar.malla.position.set(0, 0, -1.5);
  colocar.malla.visible = false;
  interfaz.agregar(cabezaObj, colocar);

  // ---- Entrar y salir ----
  const portada = $("portada");
  const entrar = async (enEstereo: boolean) => {
    void sonido.ctx.resume();
    portada.hidden = true;
    estereo.enEstereo = enEstereo;
    aplicarAjustes();
    if (enEstereo) {
      // En la app ya es pantalla completa; esto es para cuando se abre en un navegador.
      await document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
      modo = "colocando";
      cuenta = new URLSearchParams(location.search).has("rapido") ? 0.3 : 7;
      colocar.malla.visible = true;
      fundido = 1;
    } else {
      modo = "vr";
      cabeza.centrar(true);
      fundido = 0;
      cambiar("inicio");
    }
    verMandos();
    if (quiereManos()) void rastreador.iniciar();
  };
  // ---- Mandos del modo celular: botones comunes a los costados de la pantalla ----
  const alternarAfuera = () => {
    if (rastreador.estado !== "listo") {
      if (!sistema.camara) pedirPermiso("camara");
      else sonido.error();
      return;
    }
    afuera = !afuera;
    botonera.ensuciar();
    verMandos();
  };
  // Con el celular en la mano, la cámara ve los dedos que lo sostienen: las manos se prenden a propósito.
  let manosCelular = false;
  const quiereManos = () => ajustes.puntero !== "mirada" && (estereo.enEstereo || manosCelular);
  const alternarManos = () => {
    manosCelular = !manosCelular;
    if (manosCelular) {
      if (ajustes.puntero === "mirada") ajustes.puntero = "auto";
      if (sistema.camara) void rastreador.iniciar();
      else pedirPermiso("camara");
    } else {
      rastreador.detener();
      afuera = false;
    }
    verMandos();
  };
  const verMandos = () => {
    $("mandos").hidden = modo === "portada" || estereo.enEstereo;
    $("m-girar").hidden = !cabeza.conSensor;
    $("m-girar").setAttribute("aria-pressed", String(cabeza.seguir));
    $("m-manos").setAttribute("aria-pressed", String(manosCelular));
    $("m-afuera").hidden = !manosCelular;
    $("m-afuera").setAttribute("aria-pressed", String(afuera));
  };
  $("m-salir").onclick = () => salir();
  $("m-menu").onclick = () => nucleo.ir("inicio");
  $("m-centrar").onclick = () => cabeza.centrar(true);
  $("m-girar").onclick = () => {
    cabeza.alternar();
    verMandos();
  };
  $("m-manos").onclick = alternarManos;
  $("m-afuera").onclick = alternarAfuera;

  const salir = () => {
    modo = "portada";
    app?.salir?.();
    app?.grupo.removeFromParent();
    app = null;
    nombre = "";
    siguiente = null;
    afuera = manosCelular = false;
    botonera.ensuciar();
    colocar.malla.visible = false;
    rastreador.detener();
    entorno.oscurecer(0);
    entorno.muelle.visible = true;
    estereo.enEstereo = false;
    if (!cabeza.seguir) cabeza.alternar();
    portada.hidden = false;
    verMandos();
    aplicarAjustes();
    if (document.fullscreenElement) void document.exitFullscreen();
  };
  $("entrar").onclick = () => void entrar(true);
  $("probar").onclick = () => void entrar(false);
  (window as unknown as { miradorAtras: () => boolean }).miradorAtras = () => {
    if (modo === "portada") return false;
    if (modo === "vr" && nombre !== "inicio") nucleo.ir("inicio");
    else salir();
    return true;
  };

  const pedirPermiso = (cual: string) => void fetch(`api/permisos?cual=${cual}`, { method: "POST" }).catch(() => {});
  const verPermisos = () =>
    document.querySelectorAll<HTMLButtonElement>("[data-permiso]").forEach((b) => {
      const cual = b.dataset.permiso as "camara" | "microfono" | "galeria";
      b.classList.toggle("listo", sistema[cual]);
      b.onclick = () => {
        if (!sistema[cual]) pedirPermiso(cual);
      };
    });
  const refrescarSistema = async () => {
    const nuevo = await leerSistema().catch(() => null);
    const sinCamara = !sistema.camara;
    if (nuevo) Object.assign(sistema, nuevo);
    if (sinCamara && sistema.camara && modo !== "portada" && quiereManos()) void rastreador.iniciar();
    verPermisos();
  };
  verPermisos();
  window.addEventListener("mirador-permisos", () => void refrescarSistema());
  setInterval(() => void refrescarSistema(), 60_000);

  // ---- Entradas ----
  // Los toques del modo celular van a una cola y se aplican de a uno por cuadro: así un toque más corto que
  // un cuadro no se pierde, y al escribir rápido con dos pulgares cuentan todas las teclas.
  const cola: { que: "baja" | "mueve" | "sube"; x: number; y: number }[] = [];
  let quienToca = -1;
  const dedo = { x: 0, y: 0, antes: false, mouse: false, arrastra: false };
  const apuntarDedo = () => {
    estereo.mono.updateWorldMatrix(true, false);
    const v = new Vector3((dedo.x / window.innerWidth) * 2 - 1, 1 - (dedo.y / window.innerHeight) * 2, 0.5).unproject(estereo.mono);
    estereo.mono.getWorldPosition(deRaton.origen);
    deRaton.dir.copy(v).sub(deRaton.origen).normalize();
  };
  const leerDedo = (ahora: number) => {
    dedo.antes = deRaton.apretado;
    while (cola.length) {
      const e = cola.shift()!;
      if (e.que === "mueve" && dedo.arrastra && deRaton.apretado && !deRaton.tomada && !app?.conDedo) cabeza.arrastrar((e.x - dedo.x) * 0.003, (e.y - dedo.y) * 0.003);
      dedo.x = e.x;
      dedo.y = e.y;
      if (e.que === "mueve") continue;
      deRaton.apretado = e.que === "baja";
      dedo.arrastra = false;
      break;
    }
    if (deRaton.apretado) ultimoDedo = ahora;
    deRaton.activo = modo === "vr" && !estereo.enEstereo && (dedo.mouse || deRaton.apretado || dedo.antes);
  };
  lienzo.addEventListener("pointerdown", (e) => {
    void sonido.ctx.resume();
    if (estereo.enEstereo) {
      pulsado = true;
      return;
    }
    dedo.mouse = e.pointerType === "mouse";
    if (quienToca >= 0) cola.push({ que: "sube", x: cola.at(-1)?.x ?? dedo.x, y: cola.at(-1)?.y ?? dedo.y });
    quienToca = e.pointerId;
    cola.push({ que: "baja", x: e.clientX, y: e.clientY });
  });
  lienzo.addEventListener("pointermove", (e) => {
    if (estereo.enEstereo || (quienToca >= 0 && e.pointerId !== quienToca)) return;
    cola.push({ que: "mueve", x: e.clientX, y: e.clientY });
  });
  const soltar = (e: PointerEvent) => {
    pulsado = false;
    if (e.pointerId !== quienToca) return;
    quienToca = -1;
    cola.push({ que: "sube", x: e.clientX, y: e.clientY });
  };
  window.addEventListener("pointerup", soltar);
  window.addEventListener("pointercancel", soltar);
  window.addEventListener("keydown", (e) => {
    if (modo !== "vr") return;
    if (e.key === "Escape") nucleo.ir("inicio");
    else if (app?.tecla) app.tecla(e);
    else if (e.key === "Enter" || e.key === " " || e.key === "MediaPlayPause") {
      pulsado = true;
      ultimoControl = performance.now();
    } else return;
    e.preventDefault();
  });
  window.addEventListener("keyup", () => (pulsado = false));
  let botonAntes = false;
  let menuAntes = false;
  const leerControl = (ahora: number) => {
    let boton = false;
    let menu = false;
    for (const g of navigator.getGamepads()) {
      g?.buttons.forEach((b, i) => {
        if (!b.pressed) return;
        if (i === 1 || i === 8 || i === 9) menu = true;
        else boton = true;
      });
    }
    if (boton !== botonAntes) pulsado = boton;
    if (boton) ultimoControl = ahora;
    if (menu && !menuAntes && modo === "vr") nucleo.ir("inicio");
    botonAntes = boton;
    menuAntes = menu;
  };
  window.addEventListener("resize", aplicarAjustes);
  document.addEventListener("visibilitychange", () => {
    if (modo === "portada") return;
    if (document.hidden) {
      rastreador.detener();
      void sonido.ctx.suspend();
    } else {
      void sonido.ctx.resume();
      if (quiereManos()) void rastreador.iniciar();
      app?.volver?.();
    }
  });
  lienzo.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    location.reload();
  });

  // ---- Puntería con la mano ----
  // Al juntar los dedos el punto medio se corre. Cuando empieza el pellizco se usa hacia dónde apuntaba 90 ms antes.
  const memoria = deManos.map(() => ({ dirs: Array.from({ length: 16 }, () => ({ t: -1, d: new Vector3() })), i: 0, correccion: new Quaternion(), fuerza: 0 }));
  const identidad = new Quaternion();
  const q = new Quaternion();
  const apuntarManos = (dt: number, ahora: number, activas: boolean) => {
    deManos.forEach((p, k) => {
      const mano = p.mano!;
      const mem = memoria[k];
      const estaba = p.apretado;
      p.activo = activas && mano.visible;
      p.apretado = p.activo && mano.apretando;
      p.cierre = mano.cierre;
      if (mano.visible) ultimaMano = ahora;
      if (!p.activo) {
        mem.fuerza = 0;
        for (const d of mem.dirs) d.t = -1;
        return;
      }
      p.origen.copy(ojo);
      jugador.localToWorld(p.dir.copy(mano.pinza)).sub(ojo).normalize();
      if (p.apretado && !estaba) {
        const viejo = mem.dirs.filter((d) => d.t > 0 && ahora - d.t >= 90 && ahora - d.t < 260).sort((a, b) => b.t - a.t)[0];
        mem.correccion.setFromUnitVectors(p.dir, viejo?.d ?? p.dir);
        mem.fuerza = 1;
      } else if (!p.apretado) mem.fuerza = Math.max(0, mem.fuerza - dt * 4);
      mem.i = (mem.i + 1) % mem.dirs.length;
      mem.dirs[mem.i].t = ahora;
      mem.dirs[mem.i].d.copy(p.dir);
      if (mem.fuerza > 0) p.dir.applyQuaternion(q.slerpQuaternions(identidad, mem.correccion, mem.fuerza));
    });
  };

  // ---- Bucle ----
  let antes = performance.now();
  let lento = 0;
  let segundos = 0;
  let habiaSensor = false;
  const cuadro = (ahora: number) => {
    const real = (ahora - antes) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, real));
    antes = ahora;
    segundos += dt;

    if (ajustes.calidad === "auto" && modo === "vr" && real < 0.5) {
      lento = Math.max(0, lento + (real > 1 / 46 ? dt : -dt * 0.7));
      if (lento > 3 && nivel < NIVELES.length - 1) {
        nivel++;
        lento = 0;
        aplicarAjustes();
      }
    }

    leerControl(ahora);
    leerDedo(ahora);
    if (modo === "portada" && !cabeza.conSensor) cabeza.arrastrar(dt * 0.02, 0);
    if (cabeza.conSensor !== habiaSensor) {
      habiaSensor = cabeza.conSensor;
      if (modo === "vr" && nucleo.sinVisor) cabeza.centrar(true);
      verMandos();
    }
    cabeza.actualizar(dt, ahora);
    cabezaObj.quaternion.copy(cabeza.q);
    posicionOjos(cabeza.q, cabezaObj.position);
    // Viendo por la cámara, la mano dibujada tiene que caer sobre la filmada: ahí no se corrige nada.
    const [cx, cy] = ajustes.calibracion.desfase;
    if (afuera || nucleo.sinVisor) rastreador.desfase.set(0, 0, 0);
    else rastreador.desfase.set(cx, cy, -CAMARA_ADELANTE);
    origenOjos.copy(cabezaObj.position);
    rastreador.actualizar(dt, ahora);
    escena.updateMatrixWorld();
    nucleo.ojo(ojo);
    nucleo.mirada(mirada);
    apuntarDedo();

    const enVr = modo === "vr";
    const conManos = enVr && nucleo.conManos();
    apuntarManos(dt, ahora, enVr && quiereManos() && !app?.calibrando && !(nucleo.sinVisor && ahora - ultimoDedo < 4000));
    deMirada.activo = enVr && estereo.enEstereo && !conManos;
    deMirada.origen.copy(ojo);
    deMirada.dir.copy(mirada);
    deMirada.apretado = deMirada.activo && pulsado;
    for (const p of punteros) p.marcarBordes();

    // La botonera acompaña el giro del cuerpo, pero se queda quieta cuando se la mira.
    botonera.malla.visible = enVr && estereo.enEstereo;
    const inclinacion = Math.asin(new Vector3(0, 0, -1).applyQuaternion(cabeza.q).y);
    if (inclinacion > -0.45) {
      const falta = Math.atan2(Math.sin(rumbo(cabeza.q) - rumboBotonera), Math.cos(rumbo(cabeza.q) - rumboBotonera));
      rumboBotonera += falta * Math.min(1, dt * 5);
    }
    botonera.malla.position.set(-Math.sin(rumboBotonera) * 0.62, 0.72, -Math.cos(rumboBotonera) * 0.62);
    botonera.malla.rotation.set(-0.95, rumboBotonera, 0, "YXZ");

    interfaz.actualizar(punteros, dt, ajustes.espera);
    app?.actualizar(dt, segundos);
    entorno.actualizar(dt, segundos);
    mostrarAfuera(ahora);
    vistas.forEach((v) => v.actualizar((conManos || (enVr && !!app?.calibrando)) && !app?.sinManos));
    dedo.arrastra = deRaton.apretado;
    for (const p of punteros) p.dibujar(cabezaObj.getWorldQuaternion(q), enVr);

    if (modo === "colocando") {
      const previo = Math.ceil(cuenta);
      cuenta -= dt;
      if (Math.ceil(cuenta) !== previo) {
        colocar.ensuciar();
        if (cuenta > 0 && cuenta < 3) sonido.tono({ hz: 520, s: 0.1, vol: 0.12 });
      }
      if (cuenta <= 0) {
        colocar.malla.visible = false;
        cabeza.centrar();
        rumboBotonera = 0;
        modo = "vr";
        fundido = 0;
        cambiar("inicio");
        sonido.acierto();
      }
    }
    if (siguiente && modo === "vr") {
      fundido -= dt / 0.2;
      if (fundido <= 0) {
        const cual = siguiente;
        siguiente = null;
        cambiar(cual);
      }
    } else fundido = Math.min(1, fundido + dt / 0.35);
    estereo.fundido = Math.max(0, fundido);

    sonido.oyente(cabezaObj);
    estereo.dibujar(escena, window.innerWidth, window.innerHeight);
  };

  estereo.enEstereo = false;
  aplicarAjustes();
  renderer.setAnimationLoop(cuadro);

  if (new URLSearchParams(location.search).has("prueba")) Object.assign(window, { __mirador: { nucleo, renderer, estereo, cambiar, get app() { return nombre; }, get modo() { return modo; } } });
}

arrancar().catch((e: unknown) => {
  console.error(e);
  $("portada").hidden = false;
  $("mensaje").textContent = "No se pudo iniciar la imagen 3D. Actualizá Android System WebView y Chrome desde Play Store.";
});

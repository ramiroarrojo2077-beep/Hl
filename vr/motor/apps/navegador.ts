import { Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, Texture } from "three";
import type { Fabrica } from "../nucleo/nucleo.ts";
import { cuadroWeb, escuchar, estadoWeb, mandar, type EstadoWeb } from "../nucleo/telefono.ts";
import * as icono from "../ui/iconos.ts";
import { COLOR, geometriaCurva, Panel, type Pluma, TITULO, type Toque } from "../ui/panel.ts";
import { Teclado, type Tecla } from "../ui/teclado.ts";
import { destino, mostrarUrl } from "../ui/direccion.ts";

const ANCHO = 1120;
const ALTO = 700;
const ANCHO_M = 2.3;
const RADIO = 2.3;
const VACIO: EstadoWeb = { url: "", titulo: "", progreso: 100, atras: false, adelante: false, campo: false, error: "", planB: false };
const SITIOS: [string, string][] = [
  ["Google", "https://www.google.com/"],
  ["YouTube", "https://m.youtube.com/"],
  ["Wikipedia", "https://es.wikipedia.org/"],
  ["Mapas", "https://www.google.com/maps"],
  ["Noticias", "https://news.google.com/?hl=es-419&gl=AR"],
];

export const navegador: Fabrica = (n) => {
  const grupo = new Group();
  const corte = new AbortController();
  let web = VACIO;
  let aviso = "";
  let borrador = "";
  /** A dónde va lo que se escribe: a la barra de direcciones o a la página. */
  let enBarra = true;
  let portada = true;

  // ---- La página: textura con los cuadros que manda Android, y encima un panel transparente que recibe los toques ----
  const textura = new Texture();
  textura.flipY = false; // createImageBitmap ya la da vuelta
  textura.minFilter = LinearMipmapLinearFilter;
  textura.magFilter = LinearFilter;
  textura.anisotropy = 4;
  const pagina = new Mesh(geometriaCurva(ANCHO_M, (ANCHO_M * ALTO) / ANCHO, RADIO), new MeshBasicMaterial({ map: textura, toneMapped: false }));
  pagina.visible = false;

  let ultimoMovimiento = 0;
  const alTocar = (t: Toque) => {
    const ahora = performance.now();
    if (t.fase === 1 && ahora - ultimoMovimiento < 30) return;
    ultimoMovimiento = ahora;
    void mandar("nav/toque", { fase: t.fase, x: (t.x / ANCHO).toFixed(4), y: (t.y / ALTO).toFixed(4) }).catch(() => {});
  };

  const tactil = new Panel(ANCHO, ALTO, ANCHO_M, (g) => {
    g.c.clearRect(0, 0, g.w, g.h);
    if (portada) return dibujarPortada(g);
    if (web.error || !pagina.visible) {
      g.fondo();
      g.texto(web.error || "Abriendo…", g.w / 2, g.h / 2 - 20, { px: 42, alinear: "center", ancho: g.w - 200 });
      if (web.error) g.boton("reintentar", g.w / 2 - 170, g.h / 2 + 70, 340, 90, { texto: "Reintentar", color: COLOR.agua, accion: () => void mandar("nav/recargar") });
      return;
    }
    g.zona({ id: "pagina", x: 0, y: 0, w: g.w, h: g.h, toque: alTocar });
  }, RADIO);

  const dibujarPortada = (g: Pluma) => {
    g.fondo();
    g.texto("¿Qué buscamos?", g.w / 2, 130, { px: 72, peso: 700, familia: TITULO, alinear: "center" });
    const w = 196;
    SITIOS.forEach(([nombre, url], i) => {
      g.boton(`sitio${i}`, 40 + i * (w + 15), 190, w, 100, { texto: nombre, px: 34, accion: () => abrir(url) });
    });
    const r = n.ajustes.recientes;
    if (!r.length) {
      g.texto(n.sinVisor ? "Tocá la barra de arriba para escribir o dictar." : "Escribí con el teclado de abajo o dictá con el micrófono.", g.w / 2, 440, { px: 36, color: COLOR.suave, alinear: "center" });
      return;
    }
    g.texto("Búsquedas recientes", 44, 366, { px: 32, color: COLOR.suave });
    r.forEach((q, i) => {
      const x = 40 + (i % 2) * 530;
      g.boton(`r${i}`, x, 390 + Math.floor(i / 2) * 96, 510, 80, { texto: g.renglones(q, 420, 1)[0], px: 32, accion: () => buscar(q) });
    });
  };

  /** Imita un dedo que arrastra: anda igual en cualquier página, con o sin manos. */
  let deslizando = false;
  const deslizar = async (sentido: 1 | -1) => {
    if (deslizando || portada || !pagina.visible) return;
    deslizando = true;
    const pasos = 9;
    for (let i = 0; i <= pasos; i++) {
      const y = 0.5 + sentido * 0.32 - (sentido * 0.64 * i) / pasos;
      await mandar("nav/toque", { fase: i === 0 ? 0 : i === pasos ? 2 : 1, x: 0.5, y: y.toFixed(3) }).catch(() => {});
      await new Promise((ok) => setTimeout(ok, 18));
    }
    deslizando = false;
  };
  const costado = new Panel(130, 420, 0.24, (g) => {
    g.fondo(COLOR.noche, 40);
    g.boton("subir", 15, 15, 100, 190, { icono: icono.subir, px: 46, tecla: true, accion: () => void deslizar(-1) });
    g.boton("bajar", 15, 215, 100, 190, { icono: icono.bajar, px: 46, tecla: true, accion: () => void deslizar(1) });
  }).ubicar(1.27, 1.5, -1.83, 0, 1.6, 0);

  const barra = new Panel(1280, 130, 2.3, (g) => {
    g.fondo(COLOR.noche, 40);
    const y = 20;
    const h = 90;
    const accion = (ruta: string) => () => void mandar(ruta).catch(() => {});
    g.boton("atras", 20, y, 90, h, { icono: icono.atras, px: 40, apagado: !web.atras && portada, accion: () => (web.atras ? accion("nav/atras")() : irAPortada()) });
    g.boton("adelante", 120, y, 90, h, { icono: icono.adelante, px: 40, apagado: !web.adelante, accion: accion("nav/adelante") });
    g.boton("recargar", 220, y, 90, h, { icono: icono.recargar, px: 40, apagado: portada, accion: accion("nav/recargar") });
    const x = 324;
    const w = g.w - x - 230;
    const e = g.zona({ id: "direccion", x, y, w, h, accion: () => { enBarra = true; borrador = ""; mostrarTeclado(true); } });
    g.caja(x, y, w, h, 28, enBarra ? COLOR.elevado : COLOR.panel, e || enBarra ? COLOR.agua : COLOR.borde, 4);
    if (web.progreso < 100 && !portada) g.caja(x + 24, y + h - 12, ((w - 48) * web.progreso) / 100, 6, 3, COLOR.ambar);
    const vacio = enBarra ? "Buscá o escribí una dirección" : portada ? "" : mostrarUrl(web.url);
    const texto = aviso || (enBarra && borrador ? borrador : vacio);
    g.fuente(38, 550);
    let visible = texto;
    while (enBarra && borrador && g.c.measureText(visible).width > w - 70) visible = visible.slice(1); // se ve siempre el final
    g.texto(visible, x + 28, y + 59, { px: 38, peso: 550, ancho: w - 50, maximo: 1, color: aviso ? COLOR.ambar : enBarra && !borrador ? COLOR.suave : COLOR.crema });
    if (enBarra && !aviso) g.caja(x + 30 + (borrador ? Math.min(g.c.measureText(visible).width, w - 60) + 4 : -8), y + 22, 4, 46, 2, COLOR.agua);
    g.boton("teclado", g.w - 216, y, 96, h, { icono: icono.teclado, px: 44, activo: teclado.malla.visible, accion: () => mostrarTeclado(!teclado.malla.visible) });
    g.boton("inicio", g.w - 110, y, 90, h, { icono: icono.casa, px: 42, accion: () => irAPortada() });
  }, RADIO);

  const teclado = new Teclado((t) => alEscribir(t), n.sistema.voz);

  const mostrarTeclado = (si: boolean) => {
    teclado.malla.visible = si;
    barra.ensuciar();
  };
  const irAPortada = () => {
    portada = enBarra = true;
    borrador = "";
    pagina.visible = false;
    mostrarTeclado(!n.sinVisor);
    tactil.ensuciar();
    void mandar("nav/ir", { url: "https://www.google.com/" }).catch(() => {}); // corta el audio de lo que estaba abierto
  };
  const abrir = (url: string) => {
    portada = enBarra = false;
    borrador = aviso = "";
    web = { ...web, url, error: "", progreso: 5 };
    mostrarTeclado(false);
    tactil.ensuciar();
    void mandar("nav/ir", { url }).catch(() => decir("No se pudo abrir el navegador."));
  };
  const buscar = (texto: string) => {
    const limpio = texto.trim();
    if (!limpio) return;
    const url = destino(limpio);
    if (url.startsWith("https://www.google.com/search")) {
      n.ajustes.recientes = [limpio, ...n.ajustes.recientes.filter((x) => x !== limpio)].slice(0, 6);
      n.guardar();
    }
    abrir(url);
  };
  let borrarAviso = 0;
  const decir = (texto: string) => {
    aviso = texto;
    barra.ensuciar();
    clearTimeout(borrarAviso);
    borrarAviso = window.setTimeout(() => { aviso = ""; barra.ensuciar(); }, 3500);
  };
  const dictar = async () => {
    if (teclado.escuchando) return;
    if (!n.sistema.microfono) return decir("Activá el micrófono en la portada de la app");
    teclado.escuchando = true;
    teclado.ensuciar();
    try {
      const r = await escuchar();
      if (corte.signal.aborted) return;
      if (r.error) decir(r.error);
      else if (r.texto) {
        if (enBarra) buscar(r.texto);
        else void mandar("nav/texto", { t: r.texto });
      }
    } catch {
      decir("Falló el dictado. Probá de nuevo.");
    } finally {
      teclado.escuchando = false;
      teclado.ensuciar();
    }
  };
  const alEscribir = (t: Tecla) => {
    if (t === "voz") return void dictar();
    if (enBarra) {
      if (t === "enter") return buscar(borrador);
      borrador = t === "borrar" ? [...borrador].slice(0, -1).join("") : borrador + t.texto;
      aviso = "";
      barra.ensuciar();
    } else if (typeof t === "string") void mandar("nav/tecla", { t }).catch(() => {});
    else void mandar("nav/texto", { t: t.texto }).catch(() => {});
  };

  barra.ubicar(0, 2.36, -2.13, 0, 1.6, 0);
  tactil.ubicar(0, 1.58, -2.2, 0, 1.58, 0);
  pagina.position.set(0, 1.58, -2.205);
  tactil.malla.material.depthWrite = false;
  if (n.sinVisor) {
    // Modo celular: el teclado va pegado a la mitad de abajo de la pantalla y aparece al tocar la barra.
    teclado.malla.position.set(0, -0.285, -1.2);
    teclado.malla.visible = false;
  } else teclado.ubicar(0, 0.93, -1.12, 0, 1.6, -0.05);
  teclado.malla.renderOrder = 8;
  grupo.add(pagina);
  n.interfaz.agregar(grupo, tactil, barra, costado);
  n.interfaz.agregar(n.sinVisor ? n.cabezaObj : grupo, teclado);

  // ---- Cuadros y estado ----
  const recibirCuadros = async () => {
    let visto = 0;
    while (!corte.signal.aborted) {
      try {
        const r = await cuadroWeb(visto, corte.signal);
        if (!r) continue;
        visto = r.numero;
        if (corte.signal.aborted) return r.foto.close();
        (textura.image as ImageBitmap | null)?.close?.();
        textura.image = r.foto;
        textura.needsUpdate = true;
        await new Promise((ok) => setTimeout(ok, 12)); // respiro para que no se trabe la imagen del visor
      } catch {
        if (corte.signal.aborted) return;
        await new Promise((ok) => setTimeout(ok, 700));
      }
    }
  };
  const seguirEstado = async () => {
    while (!corte.signal.aborted) {
      try {
        const nuevo = await estadoWeb();
        if (corte.signal.aborted) return;
        if (JSON.stringify(nuevo) !== JSON.stringify(web)) {
          const abrioCampo = nuevo.campo && !web.campo && !portada;
          if (nuevo.error !== web.error) tactil.ensuciar();
          web = nuevo;
          barra.ensuciar();
          if (abrioCampo) {
            enBarra = false;
            mostrarTeclado(true);
          }
        }
      } catch {
        // La app se está cerrando o pausando.
      }
      await new Promise((ok) => setTimeout(ok, 300));
    }
  };
  void mandar("nav/abrir").catch(() => decir("El navegador solo funciona dentro de la app."));
  void recibirCuadros();
  void seguirEstado();

  return {
    grupo,
    noche: 0.35,
    actualizar() {
      // Se mira en cada cuadro y no solo al llegar una foto: una página quieta no manda más fotos.
      if (!portada && !pagina.visible && !web.error && web.progreso > 30 && textura.image) {
        pagina.visible = true;
        tactil.ensuciar();
      }
      costado.malla.visible = !portada && pagina.visible && !n.sinVisor;
    },
    volver: () => void mandar("nav/abrir").catch(() => {}),
    tecla(e) {
      if (e.key === "Enter") alEscribir("enter");
      else if (e.key === "Backspace") alEscribir("borrar");
      else if ([...e.key].length === 1 && !e.ctrlKey && !e.metaKey) alEscribir({ texto: e.key });
    },
    salir() {
      corte.abort();
      clearTimeout(borrarAviso);
      void mandar("nav/pausar").catch(() => {});
      n.interfaz.quitar(tactil, barra, costado, teclado);
      (textura.image as ImageBitmap | null)?.close?.();
      textura.dispose();
      pagina.geometry.dispose();
      pagina.material.dispose();
    },
  };
};

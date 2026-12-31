import { BackSide, FrontSide, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, Texture, TextureLoader, VideoTexture, type BufferGeometry } from "three";
import type { Fabrica } from "../nucleo/nucleo.ts";
import { listarMedios, urlMedio, urlMiniatura, type Medio } from "../nucleo/telefono.ts";
import * as icono from "../ui/iconos.ts";
import { COLOR, geometriaCurva, Panel, TITULO } from "../ui/panel.ts";
import { adivinarFormato, FORMATOS, reloj, type Formato } from "./formatos.ts";

const POR_PAGINA = 8;

export const cine: Fabrica = (n) => {
  const grupo = new Group();
  let tipo: "video" | "foto" = "video";
  let lista: Medio[] | null = null;
  let hoja = 0;
  let actual: Medio | null = null;
  let formato: Formato = "plana";
  let error = "";
  const minis = new Map<string, HTMLImageElement>();
  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  let textura: Texture | null = null;
  let pantallas: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];

  const mini = (m: Medio): HTMLImageElement => {
    const clave = `${tipo}${m.id}`;
    let img = minis.get(clave);
    if (!img) {
      img = new Image();
      img.onload = () => galeria.ensuciar();
      img.src = urlMiniatura(tipo, m.id);
      minis.set(clave, img);
    }
    return img;
  };

  const cargar = async (t: typeof tipo) => {
    tipo = t;
    lista = null;
    hoja = 0;
    galeria.ensuciar();
    const nueva = await listarMedios(t).catch(() => []);
    if (t !== tipo) return;
    lista = nueva;
    galeria.ensuciar();
  };

  const galeria = new Panel(1280, 860, 2.35, (g) => {
    g.fondo();
    g.texto("Cine", 48, 92, { px: 68, peso: 700, familia: TITULO });
    g.boton("videos", 760, 34, 230, 80, { texto: "Videos", activo: tipo === "video", accion: () => void cargar("video") });
    g.boton("fotos", 1006, 34, 230, 80, { texto: "Fotos", activo: tipo === "foto", accion: () => void cargar("foto") });
    if (!lista?.length) {
      const texto = !lista ? "Buscando…" : !n.sistema.galeria
        ? "Falta el permiso para ver tus archivos.\nSacate el visor y activalo en la portada."
        : `No hay ${tipo === "video" ? "videos" : "fotos"} en este teléfono.`;
      g.texto(texto, g.w / 2, 420, { px: 40, alinear: "center", ancho: 1000, color: COLOR.suave });
      return;
    }
    const w = 284;
    const h = 292;
    lista.slice(hoja * POR_PAGINA, (hoja + 1) * POR_PAGINA).forEach((m, i) => {
      const x = 44 + (i % 4) * (w + 18);
      const y = 140 + Math.floor(i / 4) * (h + 16);
      const e = g.zona({ id: `m${m.id}`, x, y, w, h, accion: () => reproducir(m) });
      g.caja(x, y, w, h, 24, COLOR.elevado, e ? COLOR.crema : undefined, 7);
      const img = mini(m);
      if (img.complete && img.naturalWidth) {
        const { c } = g;
        const alto = 196;
        const k = Math.max((w - 16) / img.naturalWidth, alto / img.naturalHeight);
        const sw = (w - 16) / k;
        const sh = alto / k;
        c.save();
        c.beginPath();
        c.roundRect(x + 8, y + 8, w - 16, alto, 18);
        c.clip();
        c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x + 8, y + 8, w - 16, alto);
        c.restore();
      }
      g.texto(m.nombre.replace(/\.\w+$/, ""), x + 16, y + 240, { px: 27, ancho: w - 32, maximo: 1 });
      g.texto(tipo === "video" ? reloj(m.segundos) : `${m.ancho} × ${m.alto}`, x + 16, y + 275, { px: 25, color: COLOR.suave });
    });
    const hojas = Math.ceil(lista.length / POR_PAGINA);
    if (hojas > 1) {
      g.boton("antes", 44, 766, 200, 72, { icono: icono.atras, apagado: hoja === 0, accion: () => { hoja--; galeria.ensuciar(); } });
      g.texto(`${hoja + 1} de ${hojas}`, g.w / 2, 814, { px: 32, alinear: "center", color: COLOR.suave });
      g.boton("despues", g.w - 244, 766, 200, 72, { icono: icono.adelante, apagado: hoja >= hojas - 1, accion: () => { hoja++; galeria.ensuciar(); } });
    }
  }, 2.3).ubicar(0, 1.62, -2.1, 0, 1.6, 0);

  const controles = new Panel(1180, 230, 1.5, (g) => {
    g.fondo(COLOR.noche, 40);
    const esVideo = tipo === "video";
    const total = Number.isFinite(video.duration) ? video.duration : 0;
    if (error) g.texto(error, g.w / 2, 72, { px: 34, alinear: "center", color: COLOR.coral, ancho: g.w - 80, maximo: 1 });
    else if (esVideo) {
      const x = 170;
      const w = g.w - 340;
      g.texto(reloj(video.currentTime), 40, 72, { px: 32 });
      g.texto(reloj(total), g.w - 40, 72, { px: 32, alinear: "right", color: COLOR.suave });
      g.caja(x, 54, w, 14, 7, COLOR.elevado);
      if (total) g.caja(x, 54, Math.max(14, (w * video.currentTime) / total), 14, 7, COLOR.ambar);
      g.zona({ id: "barra", x, y: 22, w, h: 78, toque: (t) => { if (t.fase < 2 && total) video.currentTime = Math.min(total - 0.2, Math.max(0, ((t.x - x) / w) * total)); } });
    } else g.texto(actual?.nombre ?? "", g.w / 2, 72, { px: 32, alinear: "center", ancho: g.w - 80, maximo: 1 });
    const y = 112;
    const h = 94;
    g.boton("volver", 30, y, 210, h, { texto: "Volver", icono: icono.atras, accion: cerrar });
    if (esVideo) {
      g.boton("menos", 262, y, 130, h, { texto: "−10 s", px: 30, accion: () => (video.currentTime -= 10) });
      g.boton("pausa", 404, y, 170, h, { icono: video.paused ? icono.reproducir : icono.pausa, px: 48, color: COLOR.ambar, accion: () => { if (video.paused) void video.play(); else video.pause(); } });
      g.boton("mas", 586, y, 130, h, { texto: "+10 s", px: 30, accion: () => (video.currentTime += 10) });
    }
    g.boton("formato", g.w - 440, y, 410, h, { texto: FORMATOS[formato], px: 32, accion: () => {
      const claves = Object.keys(FORMATOS) as Formato[];
      formato = claves[(claves.indexOf(formato) + 1) % claves.length];
      armar();
      controles.ensuciar();
    } });
  }).ubicar(0, 0.92, -1.5, 0, 1.6, 0);
  controles.malla.renderOrder = 9;
  controles.malla.visible = false;
  n.interfaz.agregar(grupo, galeria, controles);

  const desarmar = () => {
    for (const p of pantallas) {
      p.removeFromParent();
      p.geometry.dispose();
      p.material.dispose();
    }
    pantallas = [];
    n.entorno.oculto = false;
  };

  /** Arma la pantalla según el formato. En 3D hay una por ojo, cada una con su mitad del cuadro. */
  const armar = () => {
    desarmar();
    if (!textura || !actual) return;
    const enTresD = formato.endsWith("3d");
    n.entorno.oculto = !formato.startsWith("plana"); // en 360° el video es el mundo
    const ancho = video.videoWidth || actual.ancho || 16;
    const alto = video.videoHeight || actual.alto || 9;
    for (const ojo of enTresD ? [0, 1] : [-1]) {
      let g: BufferGeometry;
      if (formato.startsWith("360")) g = new SphereGeometry(60, 60, 40);
      else if (formato.startsWith("180")) g = new SphereGeometry(60, 60, 40, Math.PI, Math.PI);
      else {
        const proporcion = (enTresD && ancho / alto > 2.4 ? ancho / 2 : ancho) / alto;
        const w = Math.min(5.4, 3.3 * proporcion);
        g = proporcion > 1.2 ? geometriaCurva(w, w / proporcion, 6) : new PlaneGeometry(w, w / proporcion);
      }
      const esfera = !formato.startsWith("plana");
      const uv = g.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) {
        const u = esfera ? 1 - uv.getX(i) : uv.getX(i); // la esfera se mira desde adentro: hay que espejarla
        uv.setX(i, ojo < 0 ? u : (u + ojo) * 0.5);
      }
      const m = new Mesh(g, new MeshBasicMaterial({ map: textura, side: esfera ? BackSide : FrontSide, depthWrite: !esfera, toneMapped: false }));
      if (esfera) {
        m.rotation.y = formato.startsWith("360") ? Math.PI / 2 : 0;
        m.position.y = 1.6;
        m.renderOrder = -10;
      } else m.position.set(0, 2.05, -4.3);
      m.frustumCulled = false;
      m.layers.set(ojo < 0 ? 0 : ojo + 1);
      grupo.add(m);
      pantallas.push(m);
    }
  };

  const reproducir = (m: Medio) => {
    actual = m;
    error = "";
    formato = adivinarFormato(m.nombre, m.ancho, m.alto);
    galeria.malla.visible = false;
    controles.malla.visible = true;
    controles.ensuciar();
    n.entorno.oscurecer(1);
    if (tipo === "video") {
      video.src = urlMedio("video", m.id);
      textura = new VideoTexture(video);
      video.onloadedmetadata = armar;
      video.play().catch((e: Error) => {
        if (e.name === "AbortError") return;
        error = "Este teléfono no puede reproducir ese video.";
        controles.ensuciar();
      });
    } else {
      new TextureLoader().load(urlMedio("foto", m.id), (t) => {
        if (actual !== m) return t.dispose();
        t.anisotropy = 4;
        t.minFilter = LinearFilter;
        t.generateMipmaps = false;
        textura = t;
        const img = t.image as HTMLImageElement;
        m.ancho = img.naturalWidth; // contempla fotos giradas
        m.alto = img.naturalHeight;
        armar();
      }, undefined, () => { error = "No se pudo abrir la foto."; controles.ensuciar(); });
    }
  };
  const cerrar = () => {
    video.pause();
    video.removeAttribute("src");
    video.load();
    actual = null;
    desarmar();
    textura?.dispose();
    textura = null;
    galeria.malla.visible = true;
    controles.malla.visible = false;
    n.entorno.oscurecer(0.6);
  };
  for (const e of ["play", "pause", "seeked", "ended"]) video.addEventListener(e, () => controles.ensuciar());
  video.addEventListener("error", () => {
    if (!actual) return;
    error = "Este teléfono no puede reproducir ese video.";
    controles.ensuciar();
  });
  void cargar("video");

  let quieto = 0;
  let segundo = -1;
  return {
    grupo,
    noche: 0.6,
    actualizar(dt) {
      if (!actual) return;
      // Los controles se esconden mientras se mira la película y vuelven al apretar o bajar la vista.
      const activo = n.punteros.some((p) => p.activo && (p.panel === controles || p.apretado || p.dir.y < -0.38));
      quieto = activo ? 0 : quieto + dt;
      controles.malla.visible = quieto < 4 || video.paused || !!error;
      const s = Math.floor(video.currentTime);
      if (s !== segundo && controles.malla.visible) {
        segundo = s;
        controles.ensuciar();
      }
    },
    salir() {
      cerrar();
      n.interfaz.quitar(galeria, controles);
    },
  };
};

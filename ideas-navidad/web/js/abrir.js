// Página del dueño: con la clave del link abre la caja desde el 25 a las 00:00.
import { crearEscena, ajustarEscala } from "./escena.js";
import { leerIdeas, estado as pedirEstado, ErrorApi } from "./api.js";
import { spriteSobre } from "./sprites.js";
import { guirnalda, cieloDeFondo } from "./decoracion.js";

const $ = (id) => document.getElementById(id);
const canvas = $("escena");
const escena = crearEscena(canvas, { candado: true });
const sub = $("sub");
const regresiva = $("regresiva");
const lineaEstado = $("estado");
const sobres = $("sobres");
const velo = $("velo");
const clave = decodeURIComponent(location.hash.slice(1));
const LEIDAS = "ideas-leidas";

ajustarEscala(canvas, () => ({ ancho: innerWidth - 28, alto: Math.max(260, innerHeight * 0.55) }));
cieloDeFondo($("cielo"));
guirnalda($("guirnalda"));
requestAnimationFrame(function bucle(t) {
  escena.dibujar(t);
  requestAnimationFrame(bucle);
});

function avisar(mensaje, esError = false) {
  lineaEstado.textContent = mensaje;
  lineaEstado.classList.toggle("error", esError);
}

const dos = (n) => String(n).padStart(2, "0");
let temporizador = null;

function contarHasta(abreEn) {
  regresiva.hidden = false;
  sub.textContent = "La caja se abre el 25 de diciembre a las 00:00";
  clearInterval(temporizador);
  const tic = () => {
    const falta = new Date(abreEn).getTime() - Date.now();
    if (falta <= 0) {
      clearInterval(temporizador);
      regresiva.textContent = "¡Ya es Navidad!";
      setTimeout(cargar, 800);
      return;
    }
    const s = Math.floor(falta / 1000);
    const d = Math.floor(s / 86400);
    regresiva.textContent = `Faltan ${d > 0 ? `${d}d ` : ""}${dos(Math.floor((s % 86400) / 3600))}:${dos(Math.floor((s % 3600) / 60))}:${dos(s % 60)}`;
  };
  tic();
  temporizador = setInterval(tic, 1000);
}

function leidas() {
  try {
    return new Set(JSON.parse(localStorage.getItem(LEIDAS) ?? "[]"));
  } catch {
    return new Set();
  }
}

function marcarLeida(id) {
  const s = leidas();
  s.add(id);
  localStorage.setItem(LEIDAS, JSON.stringify([...s]));
}

function abrirCarta(idea, boton) {
  $("carta-titulo").textContent = `Idea #${idea.id}`;
  $("carta-texto").textContent = idea.texto;
  const fecha = new Date(idea.creada).toLocaleString("es-AR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  $("carta-firma").textContent = `— ${idea.nombre ?? "Anónimo"}, ${fecha}`;
  velo.hidden = false;
  marcarLeida(idea.id);
  boton.classList.add("leido");
  $("cerrar-carta").focus();
  $("cerrar-carta").onclick = () => {
    velo.hidden = true;
    boton.focus();
  };
}

function mostrarIdeas(ideas) {
  regresiva.hidden = true;
  clearInterval(temporizador);
  escena.estado.cantidad = ideas.length;
  escena.estado.cajaAbierta = true;
  sub.textContent = ideas.length ? "¡Feliz Navidad! Tocá un sobre para leerlo." : "¡Feliz Navidad! La caja está vacía por ahora.";
  $("acciones").hidden = ideas.length === 0;
  const yaLeidas = leidas();
  sobres.replaceChildren(
    ...ideas.map((idea, i) => {
      const b = document.createElement("button");
      b.className = "sobre" + (yaLeidas.has(idea.id) ? " leido" : "");
      b.type = "button";
      b.style.animationDelay = `${Math.min(i, 20) * 60}ms`;
      b.setAttribute("aria-label", `Leer idea ${idea.id}${idea.nombre ? ` de ${idea.nombre}` : ""}`);
      const c = spriteSobre();
      const etiqueta = document.createElement("span");
      etiqueta.textContent = idea.nombre ?? "Anónimo";
      b.append(c, etiqueta);
      b.addEventListener("click", () => abrirCarta(idea, b));
      return b;
    }),
  );
  $("descargar").onclick = () => {
    const blob = new Blob([JSON.stringify(ideas, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ideas-navidad.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
}

async function cargar() {
  if (!clave) {
    sub.textContent = "Este link no abre la caja.";
    return;
  }
  avisar("");
  try {
    const { ideas } = await leerIdeas(clave, () => avisar("Despertando el buzón… (puede tardar un minuto)"));
    avisar("");
    mostrarIdeas(ideas);
  } catch (err) {
    if (err instanceof ErrorApi && err.estado === 423) {
      pedirEstado()
        .then((e) => {
          escena.estado.cantidad = e.cantidad;
          avisar(e.cantidad === 1 ? "Hay 1 idea esperando" : `Hay ${e.cantidad} ideas esperando`);
        })
        .catch(() => {});
      contarHasta(err.datos.abreEn);
    } else if (err instanceof ErrorApi && err.estado === 401) {
      sub.textContent = "Este link no abre la caja.";
      avisar("");
    } else {
      avisar("No pude conectar con el buzón. Probá recargar en un rato.", true);
    }
  }
}

document.addEventListener("keydown", (e) => e.key === "Escape" && !velo.hidden && $("cerrar-carta").click());
cargar();

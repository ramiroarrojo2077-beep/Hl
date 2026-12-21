import { crearEscena, ajustarEscala } from "./escena.js";
import { animarEnvio } from "./carta.js";
import { estado as pedirEstado, mandarIdea } from "./api.js";
import { guirnalda, cieloDeFondo, icono } from "./decoracion.js";

const $ = (id) => document.getElementById(id);
const canvas = $("escena");
const escena = crearEscena(canvas);
const lineaEstado = $("estado");
const botonAbrir = $("abrir-hoja");
const velo = $("velo");
const form = $("hoja");
const texto = $("texto");
const nombre = $("nombre");
const cuenta = $("cuenta");
const MAX = 500;

ajustarEscala(canvas, () => ({ ancho: innerWidth - 28, alto: innerHeight - 230 }));
cieloDeFondo($("cielo"));
guirnalda($("guirnalda"));
document.querySelectorAll("[data-icono]").forEach((el) => el.append(icono(el.dataset.icono)));

const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
function bucle(t) {
  escena.dibujar(quieto && escena.estado.capas.length === 0 ? 0 : t);
  requestAnimationFrame(bucle);
}
requestAnimationFrame(bucle);

function avisar(mensaje, esError = false) {
  lineaEstado.textContent = mensaje;
  lineaEstado.classList.toggle("error", esError);
}

// Marcador: cuántas ideas hay, cuánto falta para abrir la caja y cuándo llegó la última.
const dos = (n) => String(n).padStart(2, "0");
let abreEn = new Date("2026-12-25T00:00:00-03:00");
let ultima = null;
const relativo = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
function haceCuanto(fecha) {
  const seg = Math.round((fecha.getTime() - Date.now()) / 1000);
  for (const [unidad, s] of [["day", 86400], ["hour", 3600], ["minute", 60]]) {
    if (Math.abs(seg) >= s) return relativo.format(Math.round(seg / s), unidad);
  }
  return "recién";
}
function actualizarMarcador() {
  const n = escena.estado.cantidad;
  $("dato-cantidad").textContent = String(n);
  $("dato-cantidad-etiqueta").textContent = n === 1 ? "idea en la caja" : "ideas en la caja";
  const falta = abreEn.getTime() - Date.now();
  if (falta <= 0) {
    $("dato-falta").textContent = "¡Ya!";
  } else {
    const s = Math.floor(falta / 1000);
    const d = Math.floor(s / 86400);
    $("dato-falta").textContent = `${d > 0 ? `${d}d ` : ""}${dos(Math.floor((s % 86400) / 3600))}:${dos(Math.floor((s % 3600) / 60))}:${dos(s % 60)}`;
  }
  $("dato-ultima").textContent = ultima ? haceCuanto(ultima) : "–";
}
actualizarMarcador();
setInterval(actualizarMarcador, 1000);

// Apenas se abre la página se despierta al servidor, así cuando mandes la idea ya está listo.
pedirEstado(() => avisar("Despertando el buzón…"))
  .then((e) => {
    escena.estado.cantidad = e.cantidad;
    abreEn = new Date(e.abreEn);
    ultima = e.ultima ? new Date(e.ultima) : null;
    avisar("");
    actualizarMarcador();
  })
  .catch(() => avisar("No pude conectar con el buzón. Probá recargar en un rato.", true));

function abrirHoja() {
  velo.hidden = false;
  actualizarCuenta();
  texto.focus();
}
function cerrarHoja() {
  velo.hidden = true;
  botonAbrir.focus();
}
function actualizarCuenta() {
  const n = [...texto.value].length;
  cuenta.textContent = `${n}/${MAX}`;
  cuenta.classList.toggle("limite", n >= MAX);
}

botonAbrir.addEventListener("click", abrirHoja);
document.querySelectorAll(".chispa").forEach((b) =>
  b.addEventListener("click", () => {
    if (!texto.value.trim()) texto.value = b.textContent.replace("…", " ").trimEnd() + " ";
    abrirHoja();
    texto.setSelectionRange(texto.value.length, texto.value.length);
  }),
);
$("cancelar").addEventListener("click", cerrarHoja);
texto.addEventListener("input", actualizarCuenta);
velo.addEventListener("click", (e) => e.target === velo && cerrarHoja());
document.addEventListener("keydown", (e) => e.key === "Escape" && !velo.hidden && cerrarHoja());

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const idea = texto.value.trim();
  if (!idea) {
    texto.focus();
    return;
  }
  velo.hidden = true;
  botonAbrir.disabled = true;
  avisar("Doblando tu idea…");

  const envio = mandarIdea(idea, nombre.value.trim(), () => avisar("Despertando el buzón… (puede tardar un minuto)"));
  try {
    let cantidadNueva = null;
    await animarEnvio(escena, {
      largoTexto: idea.length,
      esperarEnvio: envio.then((r) => (cantidadNueva = r.cantidad)),
      alCaer: () => {
        escena.estado.cantidad = cantidadNueva ?? escena.estado.cantidad + 1;
        ultima = new Date();
        actualizarMarcador();
      },
    });
    texto.value = "";
    avisar("¡Listo! Tu idea está en la caja. Podés mandar otra.");
  } catch (err) {
    avisar(err?.message ?? "No se pudo mandar. Probá de nuevo.", true);
    abrirHoja();
  } finally {
    botonAbrir.disabled = false;
  }
});

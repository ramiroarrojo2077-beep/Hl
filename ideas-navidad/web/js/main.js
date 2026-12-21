import { crearEscena, ajustarEscala } from "./escena.js";
import { animarEnvio } from "./carta.js";
import { estado as pedirEstado, mandarIdea } from "./api.js";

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

ajustarEscala(canvas, () => ({ ancho: innerWidth - 28, alto: innerHeight - 190 }));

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

// Apenas se abre la página se despierta al servidor, así cuando mandes la idea ya está listo.
pedirEstado(() => avisar("Despertando el buzón…"))
  .then((e) => {
    escena.estado.cantidad = e.cantidad;
    avisar(e.cantidad === 1 ? "Hay 1 idea en la caja" : `Hay ${e.cantidad} ideas en la caja`);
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

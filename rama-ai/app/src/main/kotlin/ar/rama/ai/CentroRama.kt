package ar.rama.ai

import android.app.AlertDialog
import android.content.Intent
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.animation.DecelerateInterpolator
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import ar.rama.ai.aprendizaje.Adaptacion
import ar.rama.ai.aprendizaje.Categoria
import ar.rama.ai.aprendizaje.EstadoCorreccion
import ar.rama.ai.aprendizaje.EstadoRecuerdo
import ar.rama.ai.aprendizaje.RamaLearning
import ar.rama.ai.coder.ArchivosCoder
import ar.rama.ai.aprendizaje.ConocimientoOffline
import ar.rama.ai.descargas.EstadoDl
import ar.rama.ai.descargas.GestorDescargas
import ar.rama.ai.descargas.GestorModelos
import ar.rama.ai.motor.Catalogo
import ar.rama.ai.motor.NivelPensar
import ar.rama.ai.motor.PerfilRespuesta
import ar.rama.ai.nucleo.EstadoTarea
import ar.rama.ai.nucleo.GestorTareas
import ar.rama.ai.nucleo.Nucleo
import ar.rama.ai.nucleo.Rendimiento
import ar.rama.ai.nucleo.Respuestas
import ar.rama.ai.nucleo.Tarea
import ar.rama.ai.nucleo.TipoTarea
import ar.rama.ai.nucleo.TrabajoMantenimiento
import ar.rama.ai.nucleo.TrabajoAprendizaje
import ar.rama.ai.nucleo.SegundoPlano
import android.net.Uri
import android.os.Build
import java.io.OutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

/**
 * Centro RAMA: una pantalla con Modelos, Descargas, RAMA LEARNING, Actividad,
 * Rendimiento y Configuración. Mismo lenguaje visual que el resto de la app
 * (colores, fuentes, botones, interruptores). Todo lo que muestra sale de los
 * gestores reales; ningún botón es decorativo.
 */
class CentroRama(private val act: MainActivity, raiz: FrameLayout) {
    private val principal = Handler(Looper.getMainLooper())
    private val fondo = Executors.newSingleThreadExecutor { r -> Thread(r, "rama-centro").apply { isDaemon = true } }
    // Nunca se reconstruye la pantalla con el dedo apoyado: si las vistas se rehacen
    // entre el toque y la soltada, el botón no recibe el clic.
    private var tocando = false
    private var ultimoToque = 0L
    private var pendiente = false
    private var ultimaFirma = ""
    private val vista = object : FrameLayout(act) {
        override fun dispatchTouchEvent(ev: android.view.MotionEvent): Boolean {
            when (ev.actionMasked) {
                android.view.MotionEvent.ACTION_DOWN -> tocando = true
                android.view.MotionEvent.ACTION_UP, android.view.MotionEvent.ACTION_CANCEL -> { tocando = false; ultimoToque = System.currentTimeMillis() }
            }
            return super.dispatchTouchEvent(ev)
        }
    }
    private val contenido = LinearLayout(act).apply { orientation = LinearLayout.VERTICAL }
    private val pestanias = LinearLayout(act).apply { orientation = LinearLayout.HORIZONTAL }
    private val scroll = ScrollView(act)
    private var actual = "actividad"
    private var mensajeHasta = 0L
    /** Aviso arriba de la sección; dura 6 s aunque la pantalla se refresque. */
    private var mensaje: String? = null
        set(v) { field = v; mensajeHasta = 0L }
    private var busqueda = ""
    private val pestaniasScroll by lazy { HorizontalScrollView(act).apply { isHorizontalScrollBarEnabled = false } }
    private val refresco = Runnable {
        if (visible) {
            val f = firma()
            val vencioMensaje = mensaje != null && System.currentTimeMillis() > mensajeHasta
            if (f != ultimaFirma || pendiente || vencioMensaje) refrescarSiConviene()
        }
        programarRefresco()
    }
    private val alCambiar = Runnable { if (visible && (actual == "descargas" || actual == "actividad" || actual == "learning" || actual == "coder")) refrescarSiConviene() }
    private val alCambiarArchivos = Runnable { principal.post(alCambiar) }

    /** Lo que cambia solo (sin que el usuario toque nada) en la sección abierta. */
    private fun firma(): String = try {
        when (actual) {
            "descargas" -> GestorDescargas.lista(act).joinToString(";") { "${it.id}:${it.estado}:${it.bajados / (1L shl 20)}:${it.error}" } +
                "|" + (GestorDescargas.hayRed(act)) + "|" + GestorDescargas.espacioLibre(act) / (1L shl 26)
            "actividad" -> GestorTareas.listar(120).joinToString(";") { "${it.id}:${it.estado}:${(it.progreso * 100).toInt()}:${it.detalle}" }
            else -> ultimaFirma
        }
    } catch (e: Exception) { ultimaFirma }

    private fun refrescarSiConviene() {
        if (tocando || System.currentTimeMillis() - ultimoToque < 700) { pendiente = true; return }
        refrescar()
    }

    val visible: Boolean get() = vista.visibility == View.VISIBLE

    companion object {
        val SECCIONES = listOf(
            "modelos" to "Modelos", "descargas" to "Descargas", "coder" to "Archivos RAMA CODE", "learning" to "RAMA LEARNING",
            "actividad" to "Actividad RAMA", "rendimiento" to "Rendimiento", "configuracion" to "Configuración"
        )
    }

    init {
        vista.setBackgroundColor(Colores.FONDO)
        vista.visibility = View.GONE
        VistasKt.bloquearToques(vista)
        val columna = LinearLayout(act).apply { orientation = LinearLayout.VERTICAL }
        val cabecera = LinearLayout(act).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8f), dp(8f), dp(16f), dp(4f))
        }
        cabecera.addView(VistasKt.botonIcono(act, Trazos.INSTANCE.atras(), "Volver", 42f, 20f, Colores.TEXTO_2, 0, 0, false) { ocultar(); kotlin.Unit })
        cabecera.addView(TextView(act).apply {
            text = "Centro RAMA"; TemaKt.estilo(this, 19f, Colores.TEXTO, Peso.EXTRA, 1.0f); setPadding(dp(6f), 0, 0, 0)
        })
        columna.addView(cabecera)
        val hs = pestaniasScroll
        pestanias.setPadding(dp(14f), dp(4f), dp(14f), dp(10f))
        hs.addView(pestanias)
        columna.addView(hs)
        columna.addView(VistasKt.separador(act, Colores.BORDE_TENUE))
        contenido.setPadding(dp(16f), dp(14f), dp(16f), dp(40f))
        scroll.addView(contenido)
        columna.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        vista.addView(columna, FrameLayout.LayoutParams(-1, -1))
        raiz.addView(vista, FrameLayout.LayoutParams(-1, -1))
        GestorTareas.agregarOyente(alCambiar)
        GestorDescargas.agregarOyente(alCambiar)
        ArchivosCoder.agregarOyente(alCambiarArchivos)
    }

    fun mostrar(seccion: String?) {
        if (seccion != null && SECCIONES.any { it.first == seccion }) actual = seccion
        refrescar()
        vista.visibility = View.VISIBLE
        vista.translationX = maxOf(vista.width.toFloat(), dp(300f).toFloat())
        vista.alpha = 0.6f
        vista.animate().translationX(0f).alpha(1f).setDuration(240).setInterpolator(DecelerateInterpolator(2f)).start()
        programarRefresco()
    }

    fun ocultar() {
        principal.removeCallbacks(refresco)
        if (visible) vista.animate().translationX(vista.width.toFloat()).alpha(0.4f).setDuration(200).withEndAction { vista.visibility = View.GONE }.start()
        act.pintarEstadoModelo()
    }

    fun cerrar() {
        principal.removeCallbacks(refresco)
        GestorTareas.quitarOyente(alCambiar)
        GestorDescargas.quitarOyente(alCambiar)
        ArchivosCoder.quitarOyente(alCambiarArchivos)
        fondo.shutdownNow()
    }

    private fun programarRefresco() {
        principal.removeCallbacks(refresco)
        if (visible) principal.postDelayed(refresco, 1000)
    }

    fun refrescar() {
        pendiente = false
        ultimaFirma = firma()
        pintarPestanias()
        val y = scroll.scrollY
        contenido.removeAllViews()
        if (mensaje != null && mensajeHasta == 0L) mensajeHasta = System.currentTimeMillis() + 6000
        if (mensaje != null && System.currentTimeMillis() > mensajeHasta) { mensaje = null; mensajeHasta = 0L }
        mensaje?.let { contenido.addView(aviso(it, Colores.ACENTO)) }
        try {
            when (actual) {
                "modelos" -> modelos()
                "descargas" -> descargas()
                "coder" -> coder()
                "learning" -> learning()
                "actividad" -> actividad()
                "rendimiento" -> rendimiento()
                else -> configuracion()
            }
        } catch (e: Exception) {
            contenido.addView(aviso("No pude mostrar esta sección: ${e.message}", Colores.PELIGRO))
        }
        scroll.post { scroll.scrollTo(0, y) }
    }

    private fun ir(seccion: String) { actual = seccion; mensaje = null; mensajeHasta = 0L; scroll.scrollTo(0, 0); refrescar() }

    private fun pintarPestanias() {
        pestanias.removeAllViews()
        for ((id, nombre) in SECCIONES) {
            val elegida = id == actual
            val t = TextView(act).apply {
                text = nombre
                TemaKt.estilo(this, 13f, if (elegida) Colores.TEXTO else Colores.TEXTO_2, if (elegida) Peso.NEGRITA else Peso.MEDIO, 1f)
                setPadding(dp(13f), dp(8f), dp(13f), dp(8f))
                background = if (elegida) TemaKt.pulsable(Colores.INSTANCE.mezclar(Colores.SUPERFICIE_ALTA, Colores.ACENTO, 0.16f), dp(18f).toFloat(), Colores.ACENTO, dp(1f))
                else TemaKt.pulsable(Colores.SUPERFICIE, dp(18f).toFloat(), Colores.BORDE, dp(1f))
                setOnClickListener { ir(id) }
            }
            pestanias.addView(t, LinearLayout.LayoutParams(-2, -2).apply { rightMargin = dp(8f) })
            if (elegida) t.post { pestaniasScroll.smoothScrollTo((t.left - dp(24f)).coerceAtLeast(0), 0) }
        }
    }

    // ------------------------------------------------------------------ helpers

    private fun dp(v: Float) = TemaKt.dp(act, v)

    private fun titulo(t: String) {
        contenido.addView(VistasKt.rotulo(act, t, Colores.TEXTO_3), LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(18f); bottomMargin = dp(8f) })
    }

    private fun texto(t: String, tam: Float = 13.5f, color: Int = Colores.TEXTO_2, peso: Peso = Peso.NORMAL): TextView =
        TextView(act).apply { text = t; TemaKt.estilo(this, tam, color, peso, 1.35f) }

    private fun parrafo(t: String, color: Int = Colores.TEXTO_2) {
        contenido.addView(texto(t, 13f, color), LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(8f) })
    }

    private fun aviso(t: String, color: Int): View = texto(t, 13f, Colores.TEXTO).apply {
        setPadding(dp(12f), dp(10f), dp(12f), dp(10f))
        background = TemaKt.redondeado(Colores.INSTANCE.alfa(color, 0.12f), dp(10f).toFloat(), Colores.INSTANCE.alfa(color, 0.4f), dp(1f), null)
        layoutParams = LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(10f) }
    }

    private fun tarjeta(): LinearLayout = LinearLayout(act).apply {
        orientation = LinearLayout.VERTICAL
        setPadding(dp(14f), dp(12f), dp(14f), dp(12f))
        background = TemaKt.redondeado(Colores.SUPERFICIE, dp(14f).toFloat(), Colores.BORDE_TENUE, dp(1f), null)
        layoutParams = LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(10f) }
    }

    private fun fila(vararg vistas: View): LinearLayout = LinearLayout(act).apply {
        orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
        vistas.forEach { addView(it, LinearLayout.LayoutParams(-2, -2).apply { rightMargin = dp(8f) }) }
    }

    private fun filaBotones(vararg botones: Pair<String, () -> Unit>): View {
        val f = LinearLayout(act).apply { orientation = LinearLayout.HORIZONTAL }
        for ((t, accion) in botones) {
            val b = VistasKt.boton(act, t, null, null, false) { accion(); kotlin.Unit }
            TemaKt.estilo(b, 13f, Colores.TEXTO, Peso.NEGRITA, 1f)
            b.setPadding(dp(12f), dp(9f), dp(12f), dp(9f))
            f.addView(b, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = dp(6f) })
        }
        f.layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(10f) }
        return f
    }

    private fun pastilla(t: String, color: Int): TextView = VistasKt.pastilla(act, t, color, null, false)

    private fun barra(fraccion: Double): View = BarraProgreso(act, intArrayOf(Colores.ACENTO, Colores.ACENTO_CLARO)).apply {
        if (fraccion < 0) setIndeterminada(true) else setFraccion(fraccion.toFloat().coerceIn(0f, 1f))
        layoutParams = LinearLayout.LayoutParams(-1, dp(6f)).apply { topMargin = dp(8f); bottomMargin = dp(4f) }
    }

    private fun interruptor(titulo: String, detalle: String, activo: Boolean, alCambiar: (Boolean) -> Unit) {
        contenido.addView(act.filaInterruptor(titulo, detalle, activo, Colores.ACENTO) { v -> alCambiar(v); kotlin.Unit },
            LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(6f) })
    }

    private fun confirmar(titulo: String, mensaje: String, si: String, accion: () -> Unit) {
        AlertDialog.Builder(act).setTitle(titulo).setMessage(mensaje).setPositiveButton(si) { _, _ -> accion() }
            .setNegativeButton("Cancelar", null).show()
    }

    private fun pedirTexto(titulo: String, inicial: String, numerico: Boolean = false, alAceptar: (String) -> Unit) {
        val e = EditText(act).apply {
            setText(inicial); setTextColor(Colores.TEXTO); setHintTextColor(Colores.TEXTO_3)
            if (numerico) inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL
            setPadding(dp(16f), dp(12f), dp(16f), dp(12f))
        }
        AlertDialog.Builder(act).setTitle(titulo).setView(e).setPositiveButton("Guardar") { _, _ -> alAceptar(e.text.toString()) }
            .setNegativeButton("Cancelar", null).show()
    }

    private fun enFondo(trabajo: () -> String?) {
        fondo.execute {
            val r = try { trabajo() } catch (e: Exception) { "Error: ${e.message}" }
            principal.post { if (r != null) mensaje = r; if (visible) refrescar() }
        }
    }

    private fun compartir(asunto: String, contenidoTexto: String) {
        val i = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT, asunto).putExtra(Intent.EXTRA_TEXT, contenidoTexto)
        try { act.startActivity(Intent.createChooser(i, asunto)) } catch (e: Exception) { act.avisar("No hay una app para compartir.") }
    }

    private val fecha = SimpleDateFormat("dd/MM HH:mm", Locale.ROOT)
    private fun cuando(ms: Long?): String = if (ms == null || ms <= 0) "—" else fecha.format(Date(ms))
    private fun duracion(ms: Long): String = when {
        ms < 1000 -> "$ms ms"; ms < 60_000 -> "${ms / 1000} s"; ms < 3_600_000 -> "${ms / 60_000} min ${(ms / 1000) % 60} s"
        else -> "${ms / 3_600_000} h ${(ms / 60_000) % 60} min"
    }

    // ------------------------------------------------------------------ Modelos

    private fun modelos() {
        val m = Nucleo.motor
        titulo("Modelo en uso")
        val t = tarjeta()
        if (m == null) {
            t.addView(texto(if (Nucleo.cargandoModelo) "Cargando el modelo…" else if (Nucleo.modeloEnPausa) "En pausa (se soltó para liberar memoria; se recarga al escribir)" else "Ningún modelo cargado", 14f, Colores.TEXTO, Peso.MEDIO))
        } else {
            t.addView(texto(m.getNombre(), 16f, Colores.TEXTO, Peso.NEGRITA))
            t.addView(texto("${GestorDescargas.legible(m.archivo.length())} · contexto ${m.getContexto()} tokens · RAM ~${m.plan.totalLegible}" +
                (if (m.plan.enAhorro) " · modo ahorro de RAM" else "") + "\n${m.config.describir()}" +
                (m.adaptador?.let { "\nAdaptador LoRA: ${it.name} (los pesos base no se modifican)" } ?: ""), 12.5f))
            if (ConocimientoOffline.activoPara(ConocimientoOffline.claveDe(m)))
                t.addView(fila(pastilla("Con aprendizaje", Colores.EXITO), texto("+ ${GestorDescargas.legible(ConocimientoOffline.bytes())} de conocimiento guardado", 12f, Colores.TEXTO_3)))
        }
        contenido.addView(t)
        val pesoAprendido = ConocimientoOffline.bytes()
        titulo("Instalados en el teléfono")
        val instalados = GestorModelos.instalados(act)
        if (instalados.isEmpty()) parrafo("Todavía no hay modelos. Descargá uno desde Descargas o desde el catálogo.")
        for (i in instalados) {
            val c = tarjeta()
            val enUso = m?.archivo?.absolutePath == i.archivo.absolutePath
            c.addView(fila(texto(i.edicion?.nombre ?: i.archivo.nameWithoutExtension, 15f, Colores.TEXTO, Peso.NEGRITA),
                *listOfNotNull(if (enUso) pastilla("En uso", Colores.EXITO) else null, if (i.edicion == null) pastilla("Importado", Colores.TEXTO_2) else null).toTypedArray()))
            c.addView(texto("${GestorDescargas.legible(i.bytes)} · ${i.arquitectura ?: "?"} · ${i.cuantizacion ?: "?"}" +
                (if (i.tieneAnterior) "\nSe conserva la versión anterior hasta que esta abra bien." else ""), 12.5f))
            val clave = i.edicion?.id ?: i.archivo.name
            val conAprendizaje = ConocimientoOffline.activoPara(clave)
            c.addView(act.filaInterruptor("Versión con aprendizaje",
                if (conAprendizaje) "Pesa ${GestorDescargas.legible(i.bytes + pesoAprendido)}: ${GestorDescargas.legible(i.bytes)} del modelo + ${GestorDescargas.legible(pesoAprendido)} de conocimiento aprendido de la web (crece hasta ${ConocimientoOffline.topeMb()} MB). Lo usa cuando no hay internet."
                else "Busca en la web, en segundo plano, lo que no sabe y lo guarda en el teléfono para responder sin internet. Pesa más: suma hasta ${ConocimientoOffline.topeMb()} MB al modelo (${GestorDescargas.legible(i.bytes)}).",
                conAprendizaje, Colores.ACENTO) { v ->
                ConocimientoOffline.activar(clave, v)
                TrabajoAprendizaje.programar(act)
                mensaje = if (v) "${i.edicion?.nombre ?: i.archivo.name} con aprendizaje: empieza a aprender cuando haya Wi-Fi (o tocá «Aprender ahora» en RAMA LEARNING)." else "Versión con aprendizaje desactivada para ${i.edicion?.nombre ?: i.archivo.name}. Lo aprendido se conserva."
                refrescar(); kotlin.Unit
            }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(6f) })
            val botones = ArrayList<Pair<String, () -> Unit>>()
            if (!enUso) botones.add("Usar" to { act.cargarModelo(i.archivo, false); mensaje = "Cargando ${i.edicion?.nombre ?: i.archivo.name}…"; refrescar() })
            if (i.tieneAnterior) botones.add("Restaurar anterior" to {
                confirmar("Restaurar la versión anterior", "Vuelve el archivo anterior de ${i.archivo.name} y se descarta el nuevo.", "Restaurar") {
                    if (enUso) act.quitarModelo(false)
                    mensaje = if (GestorModelos.revertir(i.archivo)) "Versión anterior restaurada." else "No había versión anterior."
                    refrescar()
                }
            })
            botones.add("Eliminar" to {
                confirmar("Eliminar ${i.edicion?.nombre ?: i.archivo.name}", "Se borra del teléfono (${GestorDescargas.legible(i.bytes)}). Podés volver a descargarlo.", "Eliminar") {
                    if (enUso) act.quitarModelo(true)
                    GestorDescargas.eliminar(act, i.edicion?.id ?: i.archivo.name, i.archivo)
                    mensaje = "Modelo eliminado."
                    refrescar()
                }
            })
            c.addView(filaBotones(*botones.toTypedArray()))
            contenido.addView(c)
        }
        tarjetaVision()
        contenido.addView(filaBotones("Catálogo de modelos" to { ocultar(); act.abrirPantallaModelo() }, "Importar .gguf" to { act.pedirModelo() }))
        parrafo("Para reemplazar un modelo por otra versión, la nueva se descarga aparte y la actual sigue funcionando; sólo cuando la nueva está completa, verificada y abre bien se borra la anterior.", Colores.TEXTO_3)
    }

    /** RAMA VISIÓN: el módulo que mira fotos y lee documentos escaneados. */
    private fun tarjetaVision() {
        val V = ar.rama.ai.vision.VisionRama
        titulo("Visión")
        val c = tarjeta()
        val instalada = V.instalada(act)
        c.addView(fila(texto("RAMA VISIÓN", 15f, Colores.TEXTO, Peso.NEGRITA),
            pastilla(if (instalada) "Instalada" else if (V.descargando(act)) "Bajando" else "No instalada", if (instalada) Colores.EXITO else Colores.TEXTO_2)))
        c.addView(texto("Mira las fotos que le mandás (de la galería o de la cámara) y te dice qué hay: objetos, lugares, lo que está pasando y todo el " +
            "texto que se lea. También lee PDFs escaneados página por página. Funciona en el teléfono, sin internet, con cualquier modelo de chat: " +
            "lo que ve se lo pasa al modelo que estés usando. Qwen3.5-2B multimodal (Apache 2.0) · " +
            GestorDescargas.legible(V.bytesTotales()) + " · usa ~2 GB de RAM sólo mientras mira y se suelta solo.", 12.5f))
        V.estado(act)?.let { c.addView(texto(it, 12.5f, Colores.ACENTO, Peso.MEDIO)) }
        val botones = ArrayList<Pair<String, () -> Unit>>()
        if (!instalada && !V.descargando(act)) botones.add("Descargar (${GestorDescargas.legible(V.bytesTotales())})" to {
            mensaje = V.descargar(act)?.let { "No pude empezar la descarga: $it" } ?: "Bajando RAMA VISIÓN. Lo ves en Descargas."
            refrescar()
        })
        if (instalada) botones.add("Eliminar" to {
            confirmar("Eliminar RAMA VISIÓN", "Se borra del teléfono (${GestorDescargas.legible(V.bytesTotales())}). Las fotos ya miradas siguen en tus chats.", "Eliminar") {
                V.borrar(act); mensaje = "RAMA VISIÓN eliminada."; refrescar()
            }
        })
        if (botones.isNotEmpty()) c.addView(filaBotones(*botones.toTypedArray()))
        contenido.addView(c)
    }

    // ------------------------------------------------------------------ Descargas

    private fun descargas() {
        val libre = GestorDescargas.espacioLibre(act)
        titulo("Espacio y red")
        val t = tarjeta()
        t.addView(texto("Espacio libre: ${GestorDescargas.legible(libre)}", 14f, Colores.TEXTO, Peso.MEDIO))
        t.addView(texto(when {
            !GestorDescargas.hayRed(act) -> "Sin conexión"
            GestorDescargas.redSinLimite(act) -> "Conectado a una red sin límite (Wi-Fi)"
            else -> "Conectado a una red medida (datos móviles)"
        }, 12.5f))
        contenido.addView(t)
        interruptor("Descargar sólo con Wi-Fi", "Las descargas nuevas esperan una red sin límite de datos.", GestorDescargas.soloWifiPorDefecto(act)) {
            GestorDescargas.ajustarSoloWifi(act, it)
        }
        val lista = GestorDescargas.lista(act).filter { it.estado != EstadoDl.CANCELADA }
        titulo("Cola de descargas")
        if (lista.isEmpty()) parrafo("No hay descargas.")
        for (d in lista) {
            val c = tarjeta()
            val color = when (d.estado) {
                EstadoDl.COMPLETADA -> Colores.EXITO; EstadoDl.ERROR -> Colores.PELIGRO
                EstadoDl.PAUSADA, EstadoDl.ESPERANDO_RED, EstadoDl.ESPERANDO_WIFI -> Colores.AVISO; else -> Colores.ACENTO
            }
            c.addView(fila(texto(d.nombre, 15f, Colores.TEXTO, Peso.NEGRITA), pastilla(d.estado.etiqueta, color), *(if (d.soloWifi) arrayOf(pastilla("Sólo Wi-Fi", Colores.TEXTO_2)) else emptyArray())))
            val r = GestorDescargas.ritmo(d.id)
            val pct = if (d.total > 0) (d.bajados * 100 / d.total) else 0
            if (d.estado.activa) c.addView(barra(if (d.total > 0) d.bajados.toDouble() / d.total else -1.0))
            val linea = StringBuilder("${GestorDescargas.legible(d.bajados)} de ${GestorDescargas.legible(d.total)} ($pct%)")
            if (d.estado == EstadoDl.DESCARGANDO && r != null) linea.append(" · ${GestorDescargas.legible(r.bytesPorSegundo.toLong())}/s · quedan ${GestorDescargas.tiempo(r.segundosRestantes)}")
            if (d.sha256 != null) linea.append("\nSHA-256 esperado: ${d.sha256.take(16)}…")
            c.addView(texto(linea.toString(), 12.5f))
            d.error?.let { c.addView(texto(it, 12.5f, Colores.PELIGRO)) }
            val b = ArrayList<Pair<String, () -> Unit>>()
            when (d.estado) {
                EstadoDl.DESCARGANDO, EstadoDl.EN_COLA, EstadoDl.ESPERANDO_RED, EstadoDl.ESPERANDO_WIFI -> b.add("Pausar" to { GestorDescargas.pausar(act, d.id); refrescar() })
                EstadoDl.PAUSADA, EstadoDl.ERROR -> b.add((if (d.estado == EstadoDl.ERROR) "Reintentar" else "Reanudar") to { GestorDescargas.reanudar(act, d.id); refrescar() })
                else -> {}
            }
            if (d.estado.activa || d.estado == EstadoDl.ERROR) b.add("Cancelar" to {
                confirmar("Cancelar la descarga", "Se borra lo descargado de ${d.nombre}. Si ya tenías una versión instalada, sigue intacta.", "Cancelar descarga") {
                    GestorDescargas.cancelar(act, d.id); refrescar()
                }
            })
            if (d.estado == EstadoDl.COMPLETADA) b.add("Quitar de la lista" to { GestorDescargas.eliminar(act, d.id, null); refrescar() })
            if (b.isNotEmpty()) c.addView(filaBotones(*b.toTypedArray()))
            contenido.addView(c)
        }
        titulo("Modelos RAMA")
        for (e0 in Catalogo.INSTANCE.getEDICIONES()) {
            val e = act.descargas.efectiva(e0, act.ramTotalGb())
            val archivo = GestorDescargas.archivoDe(act, e)
            val d = GestorDescargas.obtener(act, e.id)
            val c = tarjeta()
            c.addView(fila(texto(e.nombre, 15f, Colores.TEXTO, Peso.NEGRITA), pastilla("${e.parametros} · ${e.cuantizacion}", Colores.TEXTO_2)))
            c.addView(texto(e.descripcion + "\nTamaño ~${GestorDescargas.legible(e.bytesAproximados)} · RAM recomendada ${e.ramRecomendadaGb} GB", 12.5f))
            when {
                archivo.exists() && d?.estado?.activa != true -> c.addView(texto("Instalado", 12.5f, Colores.EXITO, Peso.MEDIO))
                d?.estado?.activa == true -> c.addView(texto("En la cola de descargas", 12.5f, Colores.ACENTO, Peso.MEDIO))
                else -> {
                    val falta = e.bytesAproximados + 64L * 1024 * 1024 - libre
                    if (falta > 0) c.addView(texto("Faltan ${GestorDescargas.legible(falta)} libres para descargarlo.", 12.5f, Colores.AVISO))
                    c.addView(filaBotones("Descargar" to {
                        if (GestorDescargas.encolar(act, e, null)) mensaje = "${e.nombre} en la cola de descargas." else mensaje = "No pude encolar ${e.nombre}."
                        refrescar()
                    }))
                }
            }
            contenido.addView(c)
        }
        parrafo("Las descargas siguen con la app cerrada (servicio en primer plano con notificación). Se reanudan desde donde quedaron si se corta la red, y cada archivo se verifica con SHA-256 antes de instalarse.", Colores.TEXTO_3)
    }

    // ------------------------------------------------------------------ Archivos de RAMA CODE

    /** Archivo esperando que elijas dónde guardarlo («Guardar como…»). */
    private var pendienteGuardar: Pair<String, (OutputStream) -> Unit>? = null

    private fun coder() {
        val trabajos = ArchivosCoder.listar()
        val total = trabajos.sumOf { it.archivos.size }
        titulo("Archivos de RAMA CODE")
        val r = tarjeta()
        r.addView(fila(texto("$total ${if (total == 1) "archivo" else "archivos"}", 16f, Colores.TEXTO, Peso.NEGRITA),
            pastilla("${trabajos.size} ${if (trabajos.size == 1) "trabajo" else "trabajos"} · ${GestorDescargas.legible(trabajos.sumOf { it.bytes })}", Colores.ACENTO)))
        r.addView(texto("Cada vez que RAMA CODE te escribe código, cada bloque se guarda acá como un archivo real, con su nombre y extensión " +
            "(main.py, index.html…). Podés verlo, descargarlo a la carpeta Descargas, guardarlo donde quieras, compartirlo o bajar todo en un .zip.", 12.5f))
        if (total > 0) r.addView(filaBotones("Descargar todo (.zip)" to { descargar(ArchivosCoder.nombreZip(null)) { ArchivosCoder.zip(ArchivosCoder.listar(), it) } },
            "Guardar .zip como…" to { guardarComo(ArchivosCoder.nombreZip(null)) { ArchivosCoder.zip(ArchivosCoder.listar(), it) } }))
        ArchivosCoder.ultimoGuardado?.let { u ->
            r.addView(filaBotones("Abrir lo último descargado" to { abrirUri(u) }))
        }
        contenido.addView(r)
        interruptor("Guardar el código de RAMA CODE", "Al terminar cada respuesta del modelo de código.", ArchivosCoder.activo(act)) { ArchivosCoder.ajustar(act, ArchivosCoder.CLAVE_ACTIVO, it); refrescar() }
        interruptor("También de los otros modelos", "Guarda el código que escriban RAMA LIVIANO, EQUILIBRADO o ULTRA.", ArchivosCoder.deTodosLosModelos(act)) { ArchivosCoder.ajustar(act, ArchivosCoder.CLAVE_TODOS, it) }
        contenido.addView(filaBotones("Buscar código en chats anteriores" to {
            mensaje = "Buscando código en tus chats…"; refrescar()
            enFondo { val n = ArchivosCoder.importarDeChats(Nucleo.conversaciones()); if (n == 0) "No encontré código nuevo en los chats." else "Agregué $n ${if (n == 1) "trabajo" else "trabajos"} de chats anteriores." }
        }))

        titulo("Trabajos")
        if (trabajos.isEmpty()) {
            parrafo("Todavía no hay archivos. Cargá RAMA CODE en Modelos y pedile código (por ejemplo: «haceme una página web con un formulario de contacto»). " +
                "Lo que escriba aparece acá apenas termine de responder, aunque hayas cerrado la app.")
            if (Nucleo.motor?.edicion?.id != "rama-code") contenido.addView(filaBotones("Ir a Modelos" to { ir("modelos") }))
        }
        for (t in trabajos.take(150)) {
            val c = tarjeta()
            c.addView(fila(pastilla(if (t.origen == "chat") "Chat anterior" else t.modelo.ifEmpty { "RAMA CODE" }, Colores.ACENTO),
                texto("${cuando(t.creado)} · ${t.archivos.size} ${if (t.archivos.size == 1) "archivo" else "archivos"} · ${GestorDescargas.legible(t.bytes)}", 11.5f, Colores.TEXTO_3)))
            c.addView(texto(t.titulo, 14f, Colores.TEXTO, Peso.MEDIO).apply { setPadding(0, dp(6f), 0, dp(4f)) })
            for (a in t.archivos) c.addView(filaArchivo(a))
            val b = ArrayList<Pair<String, () -> Unit>>()
            if (t.archivos.size > 1) b.add("Descargar .zip" to { descargar(ArchivosCoder.nombreZip(t)) { ArchivosCoder.zip(listOf(t), it) } })
            if (t.chat != null && Nucleo.conversaciones().existe(t.chat)) b.add("Abrir chat" to { ocultar(); act.abrirChat(t.chat) })
            b.add("Borrar" to { confirmar("Borrar trabajo", "Se borran sus ${t.archivos.size} archivos de RAMA. Lo que ya descargaste no se toca.", "Borrar") { ArchivosCoder.borrarTrabajo(t.id); refrescar() } })
            c.addView(filaBotones(*b.toTypedArray()))
            contenido.addView(c)
        }
        if (trabajos.size > 150) parrafo("Se muestran los 150 más nuevos; «Descargar todo» incluye todos.", Colores.TEXTO_3)
        if (trabajos.isNotEmpty()) contenido.addView(filaBotones("Borrar todos los archivos" to {
            confirmar("Borrar todos los archivos", "Se borran todos los archivos guardados de RAMA CODE. Los que ya descargaste no se tocan.", "Borrar") {
                val n = ArchivosCoder.borrarTodo(); mensaje = "Borré $n ${if (n == 1) "trabajo" else "trabajos"}."; refrescar()
            }
        }))
    }

    private fun filaArchivo(a: ArchivosCoder.Archivo): View {
        val f = LinearLayout(act).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(10f), dp(8f), dp(10f), dp(6f))
            background = TemaKt.redondeado(Colores.SUPERFICIE_ALTA, dp(10f).toFloat(), Colores.BORDE_TENUE, dp(1f), null)
            layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(6f) }
        }
        f.addView(TextView(act).apply {
            text = a.nombre; TemaKt.estilo(this, 13.5f, Colores.TEXTO, Peso.NEGRITA, 1.2f); typeface = Typeface.MONOSPACE
        })
        f.addView(texto((if (a.lenguaje.isNotEmpty()) a.lenguaje + " · " else "") + GestorDescargas.legible(a.bytes) + " · " + lineas(a) + " líneas", 11.5f, Colores.TEXTO_3))
        f.addView(filaBotones("Ver" to { ver(a) }, "Descargar" to { descargar(a.base) { o -> a.archivo.inputStream().use { it.copyTo(o) } } }, "Más" to { mas(a) }).apply {
            (layoutParams as LinearLayout.LayoutParams).topMargin = dp(6f)
        })
        return f
    }

    private fun lineas(a: ArchivosCoder.Archivo): Int = try { a.archivo.useLines { it.count() } } catch (e: Exception) { 0 }

    private fun ver(a: ArchivosCoder.Archivo) {
        val txt = try { a.leer() } catch (e: Exception) { mensaje = "No pude leer el archivo: ${e.message}"; refrescar(); return }
        val tv = TextView(act).apply {
            text = if (txt.length > 200_000) txt.take(200_000) + "\n…" else txt
            typeface = Typeface.MONOSPACE; textSize = 12f; setTextColor(Colores.TEXTO); setTextIsSelectable(true)
            setPadding(dp(16f), dp(8f), dp(16f), dp(8f))
        }
        val sv = ScrollView(act).apply { addView(HorizontalScrollView(act).apply { addView(tv) }) }
        AlertDialog.Builder(act).setTitle(a.nombre).setView(sv)
            .setPositiveButton("Descargar") { _, _ -> descargar(a.base) { o -> a.archivo.inputStream().use { it.copyTo(o) } } }
            .setNeutralButton("Copiar") { _, _ -> act.copiar(txt, "Código copiado") }
            .setNegativeButton("Cerrar", null).show()
    }

    private fun mas(a: ArchivosCoder.Archivo) {
        val opciones = arrayOf("Guardar como…", "Compartir", "Copiar el código", "Borrar este archivo")
        AlertDialog.Builder(act).setTitle(a.nombre).setItems(opciones) { _, i ->
            when (i) {
                0 -> guardarComo(a.base) { o -> a.archivo.inputStream().use { it.copyTo(o) } }
                1 -> {
                    val txt = a.leer()
                    if (txt.length > 400_000) { mensaje = "Es muy grande para compartirlo como texto: usá Descargar."; refrescar() } else compartir(a.base, txt)
                }
                2 -> act.copiar(a.leer(), "Código copiado")
                else -> confirmar("Borrar ${a.base}", "Se borra de RAMA. Si ya lo descargaste, esa copia queda.", "Borrar") { ArchivosCoder.borrarArchivo(a); refrescar() }
            }
        }.show()
    }

    /** Descargar: Android 10+ directo a Descargas/RAMA Coder; antes, elegir dónde. */
    private fun descargar(nombre: String, escribir: (OutputStream) -> Unit) {
        if (Build.VERSION.SDK_INT < 29) { guardarComo(nombre, escribir); return }
        mensaje = "Descargando $nombre…"; refrescar()
        enFondo { "Listo: guardado en " + (ArchivosCoder.aDescargas(act, nombre, escribir) ?: "Descargas") }
    }

    private fun guardarComo(nombre: String, escribir: (OutputStream) -> Unit) {
        pendienteGuardar = nombre to escribir
        val i = Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType(ArchivosCoder.mime(nombre)).putExtra(Intent.EXTRA_TITLE, nombre)
        try { act.startActivityForResult(i, MainActivity.PEDIDO_GUARDAR) } catch (e: Exception) { pendienteGuardar = null; mensaje = "No hay una app para elegir dónde guardar."; refrescar() }
    }

    /** Resultado de «Guardar como…» (lo pasa MainActivity.onActivityResult). */
    fun alElegirDestino(uri: Uri) {
        val p = pendienteGuardar ?: return
        pendienteGuardar = null
        enFondo {
            (act.contentResolver.openOutputStream(uri) ?: throw IllegalStateException("no pude abrir el destino")).use { p.second(it) }
            "Listo: guardé ${p.first}."
        }
    }

    private fun abrirUri(u: Uri) {
        val i = Intent(Intent.ACTION_VIEW).setDataAndType(u, act.contentResolver.getType(u) ?: "text/plain").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        try { act.startActivity(Intent.createChooser(i, "Abrir con")) } catch (e: Exception) { mensaje = "No hay una app para abrir ese archivo."; refrescar() }
    }

    // ------------------------------------------------------------------ RAMA LEARNING

    private fun learning() {
        val e = RamaLearning.estadisticas()
        titulo("Estado")
        val t = tarjeta()
        t.addView(fila(texto("RAMA LEARNING", 16f, Colores.TEXTO, Peso.NEGRITA),
            pastilla(if (!RamaLearning.habilitado()) "Apagado" else if (RamaLearning.pausado()) "En pausa" else "Activo",
                if (RamaLearning.funcionando()) Colores.EXITO else Colores.AVISO)))
        t.addView(texto("${e.activos} recuerdos en uso · ${e.pendientes} para revisar · ${e.correccionesPorRevisar} correcciones por revisar\n" +
            "Usados ${e.usos} veces · último uso ${cuando(e.ultimoUso)}" +
            (if (e.porCategoria.isNotEmpty()) "\n" + e.porCategoria.entries.joinToString(" · ") { "${it.key.etiqueta}: ${it.value}" } else ""), 12.5f))
        t.addView(texto("Aprende guardando memoria local que se suma como contexto. NO modifica los pesos del modelo.", 12f, Colores.TEXTO_3))
        contenido.addView(t)
        interruptor("RAMA LEARNING", "Usar y guardar recuerdos.", RamaLearning.habilitado()) { RamaLearning.ajustar("learning-activo", it); refrescar() }
        interruptor("Pausar", "No guarda ni usa recuerdos hasta que lo reanudes.", RamaLearning.pausado()) { RamaLearning.ajustar("learning-pausado", it); refrescar() }
        interruptor("Detectar lo que contás", "Propone guardar lo que decís de vos, tus preferencias y tus correcciones.", RamaLearning.capturaAutomatica()) { RamaLearning.ajustar("learning-auto", it) }
        interruptor("Guardar sin revisar", "Lo que decís de vos se usa sin pasar por revisión.", RamaLearning.sinRevision()) { RamaLearning.ajustar("learning-sin-revision", it) }
        interruptor("Verificar correcciones en la web", "Busca la corrección en fuentes para medir su respaldo (envía el texto corregido a los buscadores).", RamaLearning.verificarEnWeb()) { RamaLearning.ajustar("learning-verificar-web", it) }
        interruptor("Aplicar correcciones respaldadas", "Usa sin preguntarte las correcciones con respaldo alto en fuentes.", RamaLearning.aplicarVerificadas()) { RamaLearning.ajustar("learning-aplicar-verificadas", it) }

        titulo("Aprendizaje en segundo plano")
        val bg = tarjeta()
        val bgActivo = TrabajoAprendizaje.activo(act)
        bg.addView(fila(texto("Con la app cerrada", 15f, Colores.TEXTO, Peso.NEGRITA),
            pastilla(if (!bgActivo) "Apagado" else if (!RamaLearning.funcionando()) "En pausa" else "Activo", if (bgActivo && RamaLearning.funcionando()) Colores.EXITO else Colores.AVISO)))
        bg.addView(texto("Más o menos cada hora (lo decide Android) repasa tus chats: lo que todavía no miró, las respuestas que te sirvieron («gracias, funcionó») " +
            "y en qué lenguaje programás con RAMA CODE. También ordena duplicados y verifica correcciones. Lo que detecta queda para revisar abajo.", 12.5f))
        val bgMotivo = TrabajoAprendizaje.motivoParaNoCorrer(act)
        bg.addView(texto("Última pasada: ${cuando(TrabajoAprendizaje.ultimo(act))}" + (TrabajoAprendizaje.resumen(act)?.let { "\n$it" } ?: "") +
            (bgMotivo?.let { "\nAhora no correría: $it." } ?: ""), 12f, Colores.TEXTO_3))
        bg.addView(filaBotones("Aprender ahora" to {
            val m = TrabajoAprendizaje.motivoParaNoCorrer(act)
            if (m != null) { mensaje = "No lo hago ahora: $m."; refrescar() }
            else { mensaje = "Aprendiendo en segundo plano (ver Actividad RAMA)…"; refrescar(); enFondo { "Aprendizaje: " + TrabajoAprendizaje.ejecutar(act, "manual") { true } } }
        }))
        contenido.addView(bg)
        interruptor("Aprender en segundo plano", "Pasadas periódicas con la app cerrada (no requiere cargador; liviano).", bgActivo) { TrabajoAprendizaje.activar(act, it); refrescar() }

        conocimientoSinInternet()

        val pendientes = RamaLearning.listar(EstadoRecuerdo.PENDIENTE)
        titulo("Para revisar (${pendientes.size})")
        if (pendientes.isEmpty()) parrafo("Nada para revisar.")
        for (r in pendientes.take(30)) {
            val c = tarjeta()
            c.addView(fila(pastilla(r.categoria.etiqueta, Colores.ACENTO), texto("confianza ${(r.confianza * 100).toInt()}% · ${r.fuente}", 11.5f, Colores.TEXTO_3)))
            c.addView(texto(r.texto, 14f, Colores.TEXTO))
            c.addView(filaBotones("Aprobar" to { RamaLearning.aprobar(r.id); refrescar() },
                "Editar" to { pedirTexto("Editar recuerdo", r.texto) { RamaLearning.editar(r.id, it); RamaLearning.aprobar(r.id); refrescar() } },
                "Descartar" to { RamaLearning.borrar(r.id); refrescar() }))
            contenido.addView(c)
        }

        val correcciones = RamaLearning.listarCorrecciones()
        titulo("Correcciones (${correcciones.size})")
        if (correcciones.isEmpty()) parrafo("Cuando corrijas una respuesta (por ejemplo: «no, eso está mal: …»), aparece acá para verificarla y revisarla.")
        for (c0 in correcciones.take(30)) {
            val c = tarjeta()
            val color = when (c0.estado) {
                EstadoCorreccion.RESPALDADA, EstadoCorreccion.APROBADA -> Colores.EXITO
                EstadoCorreccion.SIN_RESPALDO, EstadoCorreccion.RECHAZADA -> Colores.PELIGRO
                else -> Colores.AVISO
            }
            c.addView(fila(pastilla(c0.estado.etiqueta, color), texto("confianza ${(c0.confianza * 100).toInt()}% · ${cuando(c0.creada)}", 11.5f, Colores.TEXTO_3)))
            if (c0.pregunta.isNotBlank()) c.addView(texto("Pregunta: ${c0.pregunta.take(200)}", 12.5f))
            c.addView(texto("Respuesta de RAMA: ${c0.respuesta.take(220)}${if (c0.respuesta.length > 220) "…" else ""}", 12.5f, Colores.TEXTO_3))
            c.addView(texto("Tu corrección: ${RamaLearning.afirmacion(c0.correccion)}", 13.5f, Colores.TEXTO, Peso.MEDIO))
            c0.verificacion?.let { c.addView(texto(it, 12f, Colores.TEXTO_2)) }
            if (c0.estado != EstadoCorreccion.APROBADA && c0.estado != EstadoCorreccion.RECHAZADA) {
                c.addView(filaBotones(
                    "Aprobar" to { pedirTexto("Lo que hay que recordar", RamaLearning.afirmacion(c0.correccion)) { txt -> RamaLearning.aprobarCorreccion(c0.id, txt); refrescar() } },
                    "Verificar" to { mensaje = "Verificando en la web…"; refrescar(); enFondo { "Verificación: " + (RamaLearning.verificar(c0.id)?.etiqueta ?: "sin datos") } },
                    "Rechazar" to { RamaLearning.rechazarCorreccion(c0.id); refrescar() }))
            } else {
                c.addView(filaBotones("Borrar" to { RamaLearning.borrarCorreccion(c0.id); refrescar() }))
            }
            contenido.addView(c)
        }

        titulo("Recuerdos en uso")
        val buscador = EditText(act).apply {
            hint = "Buscar por similitud…"; setText(busqueda); setTextColor(Colores.TEXTO); setHintTextColor(Colores.TEXTO_3); textSize = 14f
            setPadding(dp(14f), dp(10f), dp(14f), dp(10f)); setSingleLine(true)
            background = TemaKt.redondeado(Colores.SUPERFICIE, dp(12f).toFloat(), Colores.BORDE, dp(1f), null)
            setOnEditorActionListener { v, _, _ -> busqueda = v.text.toString(); refrescar(); true }
        }
        contenido.addView(buscador, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(8f) })
        val activos = if (busqueda.isBlank()) RamaLearning.listar(EstadoRecuerdo.ACTIVO) else RamaLearning.buscar(busqueda, 30).filter { it.estado == EstadoRecuerdo.ACTIVO }
        if (activos.isEmpty()) parrafo(if (busqueda.isBlank()) "Todavía no hay recuerdos en uso. Decile «recordá que …» o aprobá los que estén para revisar." else "Nada parecido a «$busqueda».")
        for (r in activos.take(60)) {
            val c = tarjeta()
            c.addView(fila(pastilla(r.categoria.etiqueta, Colores.ACENTO),
                texto("confianza ${(r.confianza * 100).toInt()}% · usado ${r.usos} veces" + (if (r.similitud > 0) " · similitud ${(r.similitud * 100).toInt()}%" else ""), 11.5f, Colores.TEXTO_3)))
            c.addView(texto(r.texto, 14f, Colores.TEXTO))
            c.addView(texto(r.fuente + " · " + cuando(r.creado), 11.5f, Colores.TEXTO_3))
            c.addView(filaBotones("Editar" to { pedirTexto("Editar recuerdo", r.texto) { RamaLearning.editar(r.id, it); refrescar() } },
                "Borrar" to { RamaLearning.borrar(r.id); refrescar() }))
            contenido.addView(c)
        }
        contenido.addView(filaBotones("Agregar recuerdo" to {
            pedirTexto("Nuevo recuerdo", "") { txt -> RamaLearning.agregar(txt, null, "Lo agregaste vos", 0.95, EstadoRecuerdo.ACTIVO); refrescar() }
        }))

        titulo("Adaptación del modelo (LoRA)")
        val comp = Adaptacion.compatibilidad(act)
        val a = tarjeta()
        a.addView(texto("Aplicar un adaptador LoRA (.gguf): ${if (comp.puedeAplicar) "disponible" else "no disponible"}\nEntrenar en el teléfono: no disponible", 13.5f, Colores.TEXTO))
        comp.motivos.forEach { a.addView(texto("· $it", 12.5f)) }
        a.addView(texto("Adaptador actual: ${Adaptacion.adaptadorGuardado()?.name ?: "ninguno"}" +
            (Adaptacion.adaptadorGuardado()?.let { " · escala ${Adaptacion.escala()}" } ?: "") +
            "\nUn adaptador es un archivo aparte: los pesos originales del modelo nunca se modifican y se puede quitar.", 12.5f))
        a.addView(filaBotones("Importar adaptador" to { act.pedirAdaptador() },
            "Quitar" to { Adaptacion.quitarAdaptador(); mensaje = "Adaptador quitado: el modelo vuelve a sus pesos originales."; refrescar() }))
        a.addView(filaBotones("Exportar datos para entrenar" to {
            val ds = Adaptacion.exportarDataset()
            if (ds.isBlank()) { mensaje = "No hay correcciones aprobadas ni recuerdos en uso para exportar."; refrescar() } else compartir("RAMA LEARNING · dataset JSONL", ds)
        }))
        contenido.addView(a)

        titulo("Privacidad")
        parrafo("Todo lo que aprende RAMA queda en este teléfono (base SQLite privada de la app). No se sube a ningún servidor. La única salida a internet es la verificación de correcciones en buscadores, que podés apagar arriba.")
        contenido.addView(filaBotones("Exportar" to { compartir("RAMA LEARNING · exportación", RamaLearning.exportarJson()) },
            "Borrar todo" to { confirmar("Borrar todo lo aprendido", "Se borran todos los recuerdos y correcciones. No se puede deshacer.", "Borrar") { RamaLearning.borrarTodo(); mensaje = "Se borró todo lo aprendido."; refrescar() } },
            "Reiniciar" to { confirmar("Reiniciar RAMA LEARNING", "Borra todo lo aprendido, quita el adaptador y vuelve los ajustes a sus valores iniciales.", "Reiniciar") { RamaLearning.reiniciar(); mensaje = "RAMA LEARNING reiniciado."; refrescar() } }))
    }

    private fun conocimientoSinInternet() {
        titulo("Conocimiento sin internet (autoaprendizaje)")
        val p = Nucleo.preferencias()
        val k = tarjeta()
        val activo = ConocimientoOffline.algunoActivo()
        val temas = ConocimientoOffline.temas(300)
        val pendientes = temas.count { it.estado == "PENDIENTE" && it.intentos < 3 }
        k.addView(fila(texto("${ConocimientoOffline.cantidad()} fragmentos · ${GestorDescargas.legible(ConocimientoOffline.bytes())}", 15f, Colores.TEXTO, Peso.NEGRITA),
            pastilla(if (activo) "Activo" else "Apagado", if (activo) Colores.EXITO else Colores.AVISO)))
        k.addView(texto("Con Wi-Fi y en segundo plano, RAMA busca en la web lo que no supo responder, las preguntas de datos y actualidad de tus chats y los temas que le pidas, " +
            "y lo guarda en el teléfono. Sin internet lo usa para responder (y te dice de qué página salió). No cambia los pesos del modelo.", 12.5f))
        if (!activo) k.addView(texto("Se activa por modelo: Modelos → «Versión con aprendizaje».", 12.5f, Colores.ACENTO))
        k.addView(texto("$pendientes temas por aprender · ${temas.count { it.estado == "APRENDIDO" }} aprendidos · tope ${ConocimientoOffline.topeMb()} MB" +
            "\nÚltima búsqueda: ${cuando(p.getLong("offline-ultimo", 0))}" + (p.getString("offline-resumen", null)?.let { "\n$it" } ?: "") +
            "\nUsado al responder: ${p.getInt("offline-usos", 0)} veces · último ${cuando(p.getLong("offline-ultimo-uso", 0))}", 12f, Colores.TEXTO_3))
        k.addView(filaBotones(
            "Aprender ahora" to {
                if (!activo) { mensaje = "Primero activá la versión con aprendizaje de un modelo (Modelos)."; refrescar() }
                else { mensaje = "Buscando en la web (ver Actividad RAMA)…"; refrescar(); enFondo { TrabajoAprendizaje.aprenderDeLaWeb(act, "manual") { true } } }
            },
            "Agregar tema" to { pedirTexto("¿Qué querés que aprenda? (ej.: historia de Córdoba, Python asyncio)", "") { t ->
                if (t.isNotBlank()) { ConocimientoOffline.encolar(t, "Lo pediste vos", 4); mensaje = "Lo aprendo en la próxima búsqueda con Wi-Fi."; refrescar() } } }))
        k.addView(filaBotones(
            "Tope: ${ConocimientoOffline.topeMb()} MB" to { pedirTexto("Tamaño máximo del conocimiento (MB)", ConocimientoOffline.topeMb().toString(), true) { v ->
                ConocimientoOffline.ajustarTope(v.toDoubleOrNull()?.toInt() ?: 200); enFondo { val b = ConocimientoOffline.podar(); if (b > 0) "Borré $b fragmentos para respetar el tope." else "Tope actualizado." } } },
            "Borrar lo aprendido" to { confirmar("Borrar el conocimiento sin internet", "Se borra todo lo que RAMA guardó de la web. Los temas quedan para volver a aprenderlos.", "Borrar") {
                ConocimientoOffline.borrarTodo(); mensaje = "Conocimiento borrado."; refrescar() } }))
        contenido.addView(k)
        interruptor("Sólo con Wi-Fi", "No usa datos móviles para aprender.", ConocimientoOffline.soloWifi()) { ConocimientoOffline.ajustarSoloWifi(it); TrabajoAprendizaje.programar(act) }
        if (temas.isNotEmpty()) {
            val lista = tarjeta()
            lista.addView(texto("Temas", 14f, Colores.TEXTO, Peso.NEGRITA))
            for (t in temas.take(25)) {
                val estado = when { t.estado == "APRENDIDO" -> "aprendido (${t.fragmentos})"; t.intentos >= 3 -> "sin resultados"; else -> "por aprender" }
                val f = fila(texto("• ${t.tema}", 13f, Colores.TEXTO), texto("$estado · ${t.origen}${if (t.actual) " · se actualiza" else ""}", 11f, Colores.TEXTO_3))
                f.setOnLongClickListener { confirmar("Quitar tema", t.tema, "Quitar") { ConocimientoOffline.borrarTema(t.id); refrescar() }; true }
                lista.addView(f)
            }
            if (temas.size > 25) lista.addView(texto("y ${temas.size - 25} más", 11.5f, Colores.TEXTO_3))
            lista.addView(texto("Mantené apretado un tema para quitarlo.", 11f, Colores.TEXTO_3))
            contenido.addView(lista)
        }
    }

    // ------------------------------------------------------------------ Actividad

    private fun actividad() {
        val activas = GestorTareas.activas()
        titulo("En curso (${activas.size})")
        if (activas.isEmpty()) parrafo("Nada en curso.")
        activas.forEach { contenido.addView(tarjetaTarea(it)) }
        val historial = GestorTareas.listar(120).filter { !it.estado.activa }
        titulo("Historial")
        if (historial.isEmpty()) parrafo("Sin tareas terminadas.")
        historial.take(80).forEach { contenido.addView(tarjetaTarea(it)) }
        if (historial.isNotEmpty()) contenido.addView(filaBotones("Limpiar historial" to { GestorTareas.limpiarHistorial(); refrescar() }))
    }

    private fun tarjetaTarea(t: Tarea): View {
        val c = tarjeta()
        val color = when (t.estado) {
            EstadoTarea.COMPLETADA -> Colores.EXITO; EstadoTarea.ERROR -> Colores.PELIGRO
            EstadoTarea.INTERRUMPIDA, EstadoTarea.CANCELADA, EstadoTarea.PAUSADA -> Colores.AVISO; else -> Colores.ACENTO
        }
        c.addView(fila(pastilla(t.tipo.etiqueta, Colores.TEXTO_2), pastilla(t.estado.etiqueta, color)))
        c.addView(texto(t.titulo.take(160), 14f, Colores.TEXTO, Peso.MEDIO).apply { setPadding(0, dp(6f), 0, 0) })
        val dur = (t.fin ?: System.currentTimeMillis()) - t.inicio
        c.addView(texto("Inicio ${cuando(t.inicio)} · ${if (t.fin != null) "duró" else "lleva"} ${duracion(dur)}" + (t.modelo?.let { " · $it" } ?: ""), 11.5f, Colores.TEXTO_3))
        if (t.estado.activa) c.addView(barra(t.progreso))
        t.detalle?.takeIf { t.estado.activa }?.let { c.addView(texto(it, 12.5f)) }
        if (!t.estado.activa && t.resultado != null && t.tipo != TipoTarea.RESPUESTA) c.addView(texto(t.resultado.take(600), 12.5f))
        if (!t.estado.activa && t.resultado != null && t.tipo == TipoTarea.RESPUESTA) c.addView(texto(Avisos.INSTANCE.recortar(Avisos.INSTANCE.textoPlano(t.resultado), 220), 12.5f))
        t.error?.let { c.addView(texto(it, 12.5f, Colores.PELIGRO)) }
        val b = ArrayList<Pair<String, () -> Unit>>()
        if (t.estado.activa && t.cancelable) b.add("Cancelar" to { GestorTareas.cancelar(t.id); refrescar() })
        if (t.tipo == TipoTarea.RESPUESTA && t.chat != null) b.add("Abrir chat" to { ocultar(); act.abrirChat(t.chat) })
        if (t.tipo == TipoTarea.RESPUESTA && t.chat != null && (t.estado == EstadoTarea.INTERRUMPIDA || t.estado == EstadoTarea.ERROR)) b.add("Reintentar" to {
            ocultar(); act.abrirChat(t.chat); act.enviar(Respuestas.preguntaDe(t))
        })
        if (t.tipo == TipoTarea.DESCARGA) b.add("Ver descargas" to { ir("descargas") })
        if (b.isNotEmpty()) c.addView(filaBotones(*b.toTypedArray()))
        return c
    }

    // ------------------------------------------------------------------ Rendimiento

    private var progresoRendimiento: String? = null

    private fun rendimiento() {
        val p = Nucleo.preferencias()
        val perfil = Nucleo.perfil()
        titulo("Perfil de respuesta")
        for (base in PerfilRespuesta.BASE) {
            val pr = PerfilRespuesta.cargar(p, base.id)
            val elegido = pr.id == perfil.id
            val c = tarjeta()
            if (elegido) c.background = TemaKt.redondeado(Colores.INSTANCE.mezclar(Colores.SUPERFICIE, Colores.ACENTO, 0.12f), dp(14f).toFloat(), Colores.ACENTO, dp(1f), null)
            c.addView(fila(texto(pr.nombre, 15f, Colores.TEXTO, Peso.NEGRITA), *(if (elegido) arrayOf(pastilla("Elegido", Colores.EXITO)) else emptyArray())))
            c.addView(texto(pr.descripcion, 12.5f))
            c.addView(texto(pr.resumen(), 12f, Colores.TEXTO_3))
            val b = ArrayList<Pair<String, () -> Unit>>()
            if (!elegido) b.add("Usar" to { p.edit().putString(PerfilRespuesta.CLAVE, pr.id).apply(); aplicarPerfil(pr); refrescar() })
            b.add("Configurar" to { configurarPerfil(pr) })
            c.addView(filaBotones(*b.toTypedArray()))
            contenido.addView(c)
        }

        titulo("Motor")
        val m = Nucleo.motor
        val c = tarjeta()
        c.addView(texto(if (m != null) "${m.getNombre()} · ${m.config.describir()}" else "Ningún modelo cargado", 13.5f, Colores.TEXTO, Peso.MEDIO))
        c.addView(texto("Configuración: " + (if (p.getBoolean("motor-personalizado", false)) "calibrada en este teléfono" else "la de la 4.1 (predeterminada)"), 12.5f))
        progresoRendimiento?.let { c.addView(texto(it, 12.5f, Colores.ACENTO, Peso.MEDIO)) }
        c.addView(filaBotones(
            "Medir ahora" to {
                progresoRendimiento = "Midiendo…"; refrescar()
                Rendimiento.medirActual({ txt -> principal.post { progresoRendimiento = txt; if (visible) refrescar() } }) { med, err ->
                    principal.post { progresoRendimiento = null; mensaje = med?.let { "Medición: " + it.linea() } ?: err; if (visible) refrescar() }
                }
            },
            "Calibrar" to {
                confirmar("Calibrar el motor", "Prueba varias configuraciones recargando el modelo (unos minutos; no se puede chatear mientras tanto). Se aplica la más rápida sólo si mejora al menos 5 %.", "Calibrar") {
                    progresoRendimiento = "Calibrando…"; refrescar()
                    Rendimiento.calibrar(act, { txt -> principal.post { progresoRendimiento = txt; if (visible) refrescar() } }) { res ->
                        principal.post { progresoRendimiento = null; mensaje = res; act.pintarEstadoModelo(); if (visible) refrescar() }
                    }
                }
            }))
        if (p.getBoolean("motor-personalizado", false)) c.addView(filaBotones("Volver a la de la 4.1" to {
            Nucleo.guardarConfigMotor(null); mensaje = "Se usará la configuración de la 4.1 la próxima vez que se cargue el modelo."; refrescar()
        }))
        contenido.addView(c)
        interruptor("Caché de prefijo en disco", "Guarda el prompt de sistema ya procesado: la primera respuesta tras abrir el modelo empieza antes.", p.getBoolean("cache-prefijo", true)) {
            p.edit().putBoolean("cache-prefijo", it).apply(); Nucleo.asistente?.let { a -> Nucleo.configurarAsistente(a) }
        }
        interruptor("Historial estable", "Mueve la ventana de historial en bloques para reusar la caché KV entre mensajes (menos tiempo hasta la primera palabra).", p.getBoolean("ventana-estable", true)) {
            p.edit().putBoolean("ventana-estable", it).apply(); Nucleo.asistente?.let { a -> Nucleo.configurarAsistente(a) }
        }

        titulo("Mediciones")
        val h = Rendimiento.historial()
        if (h.isEmpty()) parrafo("Todavía no hay mediciones en este teléfono. «Medir ahora» corre una conversación fija de ${Rendimiento.TURNOS} turnos (${Rendimiento.TOKENS} tokens por respuesta, misma semilla) para comparar antes y después.")
        for (med in h.reversed().take(20)) {
            val t = tarjeta()
            t.addView(texto("${cuando(med.fecha)} · ${med.modelo}", 11.5f, Colores.TEXTO_3))
            t.addView(texto(med.linea(), 13f, Colores.TEXTO))
            t.addView(texto(med.config + " · carga ${med.cargaMs.toInt()} ms", 11.5f, Colores.TEXTO_3))
            contenido.addView(t)
        }
        if (h.isNotEmpty()) contenido.addView(filaBotones("Compartir informe" to { compartir("RAMA · informe de rendimiento", h.joinToString("\n") { "${cuando(it.fecha)} · ${it.modelo} · ${it.linea()} · ${it.config}" }) },
            "Borrar mediciones" to { Rendimiento.borrarHistorial(); refrescar() }))
    }

    private fun aplicarPerfil(pr: PerfilRespuesta) {
        Nucleo.asistente?.let { Nucleo.configurarAsistente(it) }
        act.aplicarNivel(pr.nivel)
        mensaje = "Perfil «${pr.nombre}» activo."
    }

    private fun configurarPerfil(pr: PerfilRespuesta) {
        val p = Nucleo.preferencias()
        val opciones = arrayOf(
            "Nivel de razonamiento: ${pr.nivel.nombre}",
            "Largo de respuesta: ×${pr.factorLargo}",
            "Tope de tokens: ${if (pr.maxTokens >= PerfilRespuesta.SIN_TOPE) "sin tope" else pr.maxTokens}",
            "Temperatura: ${pr.temperatura ?: "la del estilo"}",
            "Historial en contexto: ${pr.maxHistorial} mensajes",
            "Leer páginas web: ${if (pr.leerPaginas) "sí" else "no"}",
            "Restablecer valores"
        )
        AlertDialog.Builder(act).setTitle(pr.nombre).setItems(opciones) { _, i ->
            fun guardar(n: PerfilRespuesta) { PerfilRespuesta.guardar(p, n); if (Nucleo.perfil().id == n.id) aplicarPerfil(n); refrescar() }
            when (i) {
                0 -> AlertDialog.Builder(act).setTitle("Razonamiento").setItems(NivelPensar.entries.map { it.nombre + " — " + it.descripcion }.toTypedArray()) { _, j ->
                    guardar(pr.copy(nivel = NivelPensar.entries[j]))
                }.show()
                1 -> pedirTexto("Largo (×0,2 a ×3)", pr.factorLargo.toString(), true) { it.replace(',', '.').toFloatOrNull()?.let { v -> guardar(pr.copy(factorLargo = v.coerceIn(0.2f, 3f))) } }
                2 -> pedirTexto("Tope de tokens (64 a 100000)", pr.maxTokens.toString(), true) { it.toIntOrNull()?.let { v -> guardar(pr.copy(maxTokens = v.coerceIn(64, PerfilRespuesta.SIN_TOPE))) } }
                3 -> pedirTexto("Temperatura (0 a 1,5; vacío = la del estilo)", pr.temperatura?.toString() ?: "", true) {
                    guardar(pr.copy(temperatura = it.replace(',', '.').toFloatOrNull()?.coerceIn(0f, 1.5f)))
                }
                4 -> pedirTexto("Mensajes de historial (2 a 24)", pr.maxHistorial.toString(), true) { it.toIntOrNull()?.let { v -> guardar(pr.copy(maxHistorial = v.coerceIn(2, 24))) } }
                5 -> guardar(pr.copy(leerPaginas = !pr.leerPaginas))
                else -> { PerfilRespuesta.restablecer(p, pr.id); if (Nucleo.perfil().id == pr.id) aplicarPerfil(PerfilRespuesta.porId(pr.id)); refrescar() }
            }
        }.show()
    }

    // ------------------------------------------------------------------ Configuración

    private fun configuracion() {
        val p = Nucleo.preferencias()
        titulo("General")
        contenido.addView(filaBotones("Estilo, web y más ajustes" to { ocultar(); act.mostrarAjustes() }))
        titulo("Respuestas con la app cerrada")
        parrafo("RAMA sigue respondiendo si salís de la app o la cerrás desde Recientes (servicio en primer plano con notificación). Si Android igual la corta, un trabajo programado la vuelve a abrir sin pantalla y termina la respuesta; te avisa con una notificación.")
        interruptor("Retomar respuestas cortadas", "Si Android cierra la app mientras RAMA responde, la retoma sola (hasta 3 intentos, en las 24 h siguientes).", Respuestas.reanudarActivo(act)) {
            p.edit().putBoolean("reanudar-respuestas", it).apply()
        }
        val bat = tarjeta()
        if (SegundoPlano.sinRestricciones(act)) {
            bat.addView(fila(texto("Batería", 15f, Colores.TEXTO, Peso.NEGRITA), pastilla("Sin restricciones", Colores.EXITO)))
            bat.addView(texto("Android no limita a RAMA por ahorro de batería.", 12.5f))
        } else {
            bat.addView(fila(texto("Batería", 15f, Colores.TEXTO, Peso.NEGRITA), pastilla("Con restricciones", Colores.AVISO)))
            bat.addView(texto("Algunos fabricantes (Xiaomi, Samsung, Huawei, Oppo…) cortan las apps que ahorran batería al cerrarlas desde Recientes. Quitá la restricción para que RAMA no se corte.", 12.5f))
            bat.addView(filaBotones("Quitar restricción" to { SegundoPlano.pedir(act) }))
        }
        contenido.addView(bat)

        titulo("Mantenimiento en segundo plano")
        parrafo("Ordena RAMA LEARNING (duplicados, verificaciones pendientes), borra cachés y restos viejos y optimiza la base. Lo programa el sistema (JobScheduler) y sólo corre si se cumplen las condiciones.")
        interruptor("Mantenimiento automático", "Programado por Android; respeta Doze y el ahorro de batería.", TrabajoMantenimiento.activo(act)) {
            p.edit().putBoolean("mant-activo", it).apply(); TrabajoMantenimiento.programar(act)
        }
        interruptor("Sólo mientras carga", "", p.getBoolean("mant-cargando", true)) { p.edit().putBoolean("mant-cargando", it).apply(); TrabajoMantenimiento.programar(act) }
        interruptor("Sólo con el teléfono en reposo", "", p.getBoolean("mant-inactivo", true)) { p.edit().putBoolean("mant-inactivo", it).apply(); TrabajoMantenimiento.programar(act) }
        val cfg = tarjeta()
        val cond = TrabajoMantenimiento.Condiciones
        cfg.addView(texto("Horario: de ${cond.desde(act)}:00 a ${cond.hasta(act)}:00 · temperatura máxima ${cond.tempMax(act)} °C · batería mínima ${cond.bateriaMin(act)}% (si no carga)", 13f, Colores.TEXTO))
        val ahora = cond.evaluar(act, respetarHorario = true)
        cfg.addView(texto("Ahora: ${ahora.detalle}\n" + (ahora.motivo?.let { "No correría: $it" } ?: "Se cumplen las condiciones."), 12.5f, if (ahora.motivo == null) Colores.EXITO else Colores.TEXTO_2))
        cfg.addView(texto("Último: ${cuando(p.getLong("mant-ultimo", 0))}" + (p.getString("mant-resumen", null)?.let { "\n$it" } ?: ""), 12f, Colores.TEXTO_3))
        cfg.addView(filaBotones(
            "Horario" to { pedirTexto("Desde qué hora (0–23)", cond.desde(act).toString(), true) { d -> pedirTexto("Hasta qué hora (0–23)", cond.hasta(act).toString(), true) { h ->
                p.edit().putInt("mant-desde", (d.toIntOrNull() ?: 1).coerceIn(0, 23)).putInt("mant-hasta", (h.toIntOrNull() ?: 6).coerceIn(0, 23)).apply(); refrescar() } } },
            "Temperatura" to { pedirTexto("Temperatura máxima de batería (°C)", cond.tempMax(act).toString(), true) { v -> p.edit().putInt("mant-temp-max", (v.toIntOrNull() ?: 38).coerceIn(30, 45)).apply(); refrescar() } },
            "Batería" to { pedirTexto("Batería mínima si no está cargando (%)", cond.bateriaMin(act).toString(), true) { v -> p.edit().putInt("mant-bateria-min", (v.toIntOrNull() ?: 30).coerceIn(5, 90)).apply(); refrescar() } }))
        cfg.addView(filaBotones("Ejecutar ahora" to {
            val e = cond.evaluar(act, respetarHorario = false)
            if (e.motivo != null) { mensaje = "No lo ejecuto ahora: ${e.motivo}."; refrescar() }
            else { mensaje = "Mantenimiento en curso (ver Actividad RAMA)…"; refrescar(); enFondo { "Mantenimiento: " + TrabajoMantenimiento.ejecutar(act, "manual") { cond.evaluar(act, false).motivo == null } } }
        }))
        contenido.addView(cfg)

        titulo("Privacidad y funcionamiento sin internet")
        parrafo("• El modelo corre en el teléfono (llama.cpp). No hay ninguna API externa de IA, ni obligatoria ni opcional.\n" +
            "• Internet se usa sólo para: descargar modelos, buscar en la web (si «Buscar en la web» está activo) y verificar correcciones de RAMA LEARNING (si lo activás).\n" +
            "• Chats, recuerdos, tareas y mediciones se guardan en el almacenamiento privado de la app.")
        titulo("Límites de Android")
        parrafo("• Las respuestas en segundo plano usan un servicio en primer plano con notificación y siguen al cerrar la app desde Recientes. Si el sistema igual mata la app (poca RAM, ahorro agresivo del fabricante), JobScheduler la vuelve a levantar y la respuesta se retoma desde el principio (no desde la mitad: el texto parcial no se puede continuar con el mismo resultado). Lo único que no se puede sortear es «Forzar detención» en Ajustes, que cancela todo.\n" +
            "• El aprendizaje en segundo plano lo programa JobScheduler (más o menos cada hora; en Doze puede demorarse varias horas).\n" +
            "• Las descargas usan un servicio de sincronización de datos: Android 15 o superior lo limita a unas 6 horas por día. Si no puede iniciarse en segundo plano, se retoma al abrir la app.\n" +
            "• El mantenimiento lo decide JobScheduler: puede demorarse horas según el uso y la batería.\n" +
            "• Algunos fabricantes (Xiaomi, Huawei, Samsung con optimización agresiva) pueden detener servicios: conviene quitarle a RAMA la restricción de batería (arriba). En Xiaomi también ayuda activar «Inicio automático».")
        val pend = Respuestas.activas().size
        if (pend > 0) parrafo("Ahora hay $pend respuesta(s) generándose en segundo plano.", Colores.ACENTO)
        contenido.addView(View(act), LinearLayout.LayoutParams(-1, dp(20f)))
        contenido.addView(texto("RAMA AI 4.2 · motor llama.cpp · ${Catalogo.INSTANCE.getEDICIONES().size} modelos en el catálogo", 11.5f, Colores.TEXTO_3).apply { gravity = Gravity.CENTER }, LinearLayout.LayoutParams(-1, -2))
    }
}

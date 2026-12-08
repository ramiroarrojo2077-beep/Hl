package ar.rama.ai.nucleo

import android.content.Context
import android.os.Handler
import android.os.Looper
import ar.rama.ai.Adjunto
import ar.rama.ai.Avisos
import ar.rama.ai.ServicioRama
import ar.rama.ai.motor.AjustesRama
import ar.rama.ai.motor.Mensaje
import ar.rama.ai.motor.OyenteRama
import ar.rama.ai.motor.PasoRama
import ar.rama.ai.motor.RespuestaRama
import java.util.concurrent.CopyOnWriteArrayList

/**
 * Respuestas en segundo plano, desacopladas de la pantalla.
 *
 * - La pregunta se guarda en el chat apenas se envía; la respuesta se agrega al chat
 *   correcto al terminar (aunque el usuario esté en otra conversación o la app esté cerrada).
 * - El texto parcial se persiste cada 1,5 s: si Android mata el proceso, al volver se
 *   recupera lo escrito hasta ese momento (ver [recuperarInterrumpidas]).
 * - El servicio en primer plano (ServicioRama) mantiene vivo el proceso mientras haya
 *   respuestas pendientes; la notificación muestra la etapa y permite detener.
 * - La pantalla se engancha con [EnCurso.vista] y se puede desenganchar/reenganchar
 *   (cambio de chat, rotación, salir y volver) sin cortar la generación.
 */
object Respuestas {

    /** Lo que la pantalla quiere saber; se llama siempre en el hilo principal. */
    interface Vista {
        fun paso(paso: PasoRama)
        fun pensamiento(fragmento: String)
        fun texto(fragmento: String)
        fun terminada(respuesta: RespuestaRama?, error: Throwable?)
    }

    class EnCurso(val tareaId: Long, val chatId: String, val pregunta: String, val intento: Int = 0) {
        /** Modelo con el que se respondió (para Archivos de RAMA CODE). */
        @Volatile var modelo: String? = null
        @Volatile var esCoder = false
        val texto = StringBuffer()
        val pensamiento = StringBuffer()
        val pasos = CopyOnWriteArrayList<PasoRama>()
        @Volatile var vista: Vista? = null
        @Volatile var cancelada = false
        @Volatile var corriendo = false
        @Volatile var terminada = false
        @Volatile var etapa = "En cola…"
        @Volatile var tokens = 0
    }

    private val principal = Handler(Looper.getMainLooper())

    /** La pantalla avisa «N archivos guardados» (cantidad, si el chat está a la vista). */
    @JvmField @Volatile var alGuardarArchivos: ((Int, Boolean) -> Unit)? = null
    private val pendientes = CopyOnWriteArrayList<EnCurso>()

    @JvmStatic fun deChat(chatId: String?): EnCurso? = pendientes.firstOrNull { it.chatId == chatId && !it.terminada }
    @JvmStatic fun hayActivas(): Boolean = pendientes.any { !it.terminada }
    @JvmStatic fun activas(): List<EnCurso> = pendientes.filter { !it.terminada }

    /**
     * Encola una respuesta. [historial] NO incluye la pregunta. Devuelve el seguimiento
     * con [vista] ya enganchada.
     */
    @JvmStatic
    fun responder(
        contexto: Context, chatId: String, pregunta: String, historial: List<Mensaje>,
        adjunto: Adjunto?, ajustes: AjustesRama, vista: Vista?
    ): EnCurso {
        // Autoguardado inmediato de la pregunta: no se pierde aunque el proceso muera.
        try { Nucleo.conversaciones().guardar(chatId, historial + Mensaje("user", pregunta), null) } catch (e: Exception) { }
        return encolar(contexto.applicationContext, chatId, pregunta, historial, adjunto, ajustes, vista, 0, false)
    }

    private fun encolar(
        app: Context, chatId: String, pregunta: String, historial: List<Mensaje>, adjunto: Adjunto?,
        ajustes: AjustesRama, vista: Vista?, intento: Int, preparar: Boolean
    ): EnCurso {
        val modelo = Nucleo.motor?.getNombre()
        lateinit var ec: EnCurso
        val id = GestorTareas.crear(TipoTarea.RESPUESTA, pregunta, chatId, modelo, true, Pedido(pregunta, ajustes, intento).json()) { cancelar(ec) }
        ec = EnCurso(id, chatId, pregunta, intento)
        ec.vista = vista
        pendientes.add(ec)
        ServicioRama.INSTANCE.empezar(app, pregunta)
        // Guardia: si Android mata el proceso (cerrar desde Recientes, falta de RAM),
        // JobScheduler vuelve a levantar la app y la respuesta se retoma sola.
        TrabajoRespuestas.programar(app)
        Nucleo.trabajador.execute {
            if (preparar && !ec.cancelada) {
                ec.etapa = "Abriendo el modelo para retomar…"
                GestorTareas.empezar(ec.tareaId, ec.etapa)
                notificar(app, ec)
                val motivo = try { Nucleo.asegurarListo() } catch (t: Throwable) { t.message ?: t.javaClass.simpleName }
                if (motivo != null) {
                    cerrar(app, ec, null, IllegalStateException("no pude retomarla: $motivo"), EstadoTarea.ERROR)
                    return@execute
                }
            }
            ejecutar(app, ec, historial, adjunto, ajustes)
        }
        return ec
    }

    /** Lo que hace falta para volver a pedir una respuesta (se guarda en la tarea). */
    class Pedido(val pregunta: String, val ajustes: AjustesRama, val intento: Int) {
        fun json(): String = org.json.JSONObject().put("p", pregunta).put("nivel", ajustes.nivel.id)
            .put("estilo", ajustes.estilo.getId()).put("web", ajustes.buscarWeb).put("intento", intento).toString()

        companion object {
            /** Lee [Tarea.datos]; las tareas de antes guardaban sólo la pregunta. */
            @JvmStatic
            fun de(t: Tarea): Pedido {
                val d = t.datos
                try {
                    if (d != null && d.startsWith("{")) {
                        val o = org.json.JSONObject(d)
                        val aj = AjustesRama(ar.rama.ai.motor.NivelPensar.porId(o.optString("nivel")),
                            ar.rama.ai.motor.Estilos.INSTANCE.porId(o.optString("estilo")), o.optBoolean("web", true))
                        return Pedido(o.optString("p", t.titulo), aj, o.optInt("intento", 0))
                    }
                } catch (e: Exception) { }
                val p = Nucleo.preferencias()
                return Pedido(d ?: t.titulo, AjustesRama(ar.rama.ai.motor.NivelPensar.porId(p.getString("nivel", null)),
                    ar.rama.ai.motor.Estilos.INSTANCE.porId(p.getString("estilo", null)), p.getBoolean("web", true)), 0)
            }
        }
    }

    /** La pregunta original de una tarea de respuesta (para «Reintentar»). */
    @JvmStatic fun preguntaDe(t: Tarea): String = Pedido.de(t).pregunta

    private fun notificar(app: Context, ec: EnCurso) {
        if (ServicioRama.INSTANCE.getEnMarcha()) ServicioRama.INSTANCE.etapa(app, ec.pregunta, ec.etapa)
        else if (Nucleo.pantallas <= 0) Avisos.INSTANCE.progresoSinServicio(app, ec.pregunta, ec.etapa)
    }

    @JvmStatic
    fun cancelar(ec: EnCurso) {
        ec.cancelada = true
        if (ec.corriendo) Nucleo.asistente?.cancelar()
    }

    @JvmStatic
    fun cancelarTodas() {
        pendientes.forEach { cancelar(it) }
    }

    private fun ejecutar(app: Context, ec: EnCurso, historial: List<Mensaje>, adjunto: Adjunto?, ajustes: AjustesRama) {
        if (ec.cancelada) {
            cerrar(app, ec, null, null, EstadoTarea.CANCELADA)
            return
        }
        val asistente = Nucleo.asistente
        if (asistente == null) {
            cerrar(app, ec, null, IllegalStateException("el asistente todavía no terminó de cargar"), EstadoTarea.ERROR)
            return
        }
        val motorActual = Nucleo.motor
        ec.modelo = motorActual?.getNombre()
        ec.esCoder = motorActual != null && ar.rama.ai.coder.ArchivosCoder.esModeloCoder(motorActual.edicion?.id, motorActual.getNombre())
        // RAMA LEARNING mira la pregunta (recordá que…, correcciones, preferencias).
        ar.rama.ai.aprendizaje.RamaLearning.observar(ec.chatId, ec.pregunta, historial)
        ar.rama.ai.aprendizaje.RamaLearning.marcarVistos(ec.chatId, historial.size + 1)
        ec.corriendo = true
        ec.etapa = "Pensando…"
        GestorTareas.empezar(ec.tareaId, ec.etapa)
        notificar(app, ec)
        var ultimaNotif = 0L
        var ultimaParcial = 0L
        val oyente = object : OyenteRama {
            override fun paso(paso: PasoRama) {
                ec.pasos.add(paso)
                ec.etapa = paso.titulo
                GestorTareas.progreso(ec.tareaId, -1.0, ec.etapa)
                val ahora = System.currentTimeMillis()
                if (ahora - ultimaNotif > 1000) { ultimaNotif = ahora; notificar(app, ec) }
                principal.post { ec.vista?.paso(paso) }
            }

            override fun pensamiento(fragmento: String) {
                ec.pensamiento.append(fragmento)
                principal.post { ec.vista?.pensamiento(fragmento) }
            }

            override fun texto(fragmento: String) {
                if (ec.texto.isEmpty()) {
                    ec.etapa = "Escribiendo la respuesta…"
                    notificar(app, ec)
                }
                ec.texto.append(fragmento)
                ec.tokens++
                val ahora = System.currentTimeMillis()
                if (ahora - ultimaParcial >= 1500) {
                    ultimaParcial = ahora
                    GestorTareas.progreso(ec.tareaId, -1.0, "${ec.etapa} (${ec.texto.length} caracteres)", ec.texto.toString(), true)
                }
                principal.post { ec.vista?.texto(fragmento) }
            }

            override fun seguir(): Boolean = !ec.cancelada
        }
        var respuesta: RespuestaRama? = null
        var error: Throwable? = null
        try {
            respuesta = asistente.responder(ec.pregunta, historial, adjunto, ajustes, oyente)
        } catch (t: Throwable) {
            error = t
        }
        ec.corriendo = false
        val estado = when {
            error != null -> EstadoTarea.ERROR
            respuesta == null -> EstadoTarea.ERROR
            respuesta.detenida -> EstadoTarea.CANCELADA
            else -> EstadoTarea.COMPLETADA
        }
        cerrar(app, ec, respuesta, error, estado)
    }

    private fun cerrar(app: Context, ec: EnCurso, respuesta: RespuestaRama?, error: Throwable?, estado: EstadoTarea) {
        val texto = respuesta?.texto
        // Autoguardado en la conversación correcta, esté o no abierta.
        try {
            val conv = Nucleo.conversaciones()
            if (texto != null && !(respuesta.detenida && texto == "(detenido)")) {
                conv.anexarRespuesta(ec.chatId, ec.pregunta, texto)
            } else {
                conv.quitarPreguntaSinRespuesta(ec.chatId, ec.pregunta)
            }
        } catch (e: Exception) { }
        // Autoaprendizaje para usar sin internet: fuentes ya traídas y temas que no sabía.
        if (texto != null && respuesta != null && estado == EstadoTarea.COMPLETADA) {
            try {
                val off = ar.rama.ai.aprendizaje.ConocimientoOffline
                off.guardarFuentes(ec.pregunta, respuesta.fuentes)
                off.registrarPregunta(ec.pregunta, texto, respuesta.fuentes.isNotEmpty(), off.redDisponible(app, false))
            } catch (e: Exception) { }
        }
        // Archivos de RAMA CODE: el código de la respuesta queda como archivos descargables.
        var archivos = 0
        if (texto != null && estado == EstadoTarea.COMPLETADA) {
            try {
                if (ar.rama.ai.coder.ArchivosCoder.activo(app) && (ec.esCoder || ar.rama.ai.coder.ArchivosCoder.deTodosLosModelos(app))) {
                    archivos = ar.rama.ai.coder.ArchivosCoder.guardar(ec.pregunta, texto, ec.chatId, ec.modelo ?: "RAMA")?.archivos?.size ?: 0
                }
            } catch (e: Exception) { }
        }
        GestorTareas.terminar(ec.tareaId, estado, texto ?: ec.texto.toString().ifEmpty { null },
            error?.let { (it.javaClass.simpleName + ": " + (it.message ?: "sin detalle")) })
        ec.terminada = true
        pendientes.remove(ec)
        principal.post {
            val v = ec.vista
            v?.terminada(respuesta, error)
            val visible = Nucleo.chatVisible == ec.chatId
            if (archivos > 0) alGuardarArchivos?.invoke(archivos, visible)
            if (!visible && texto != null && estado == EstadoTarea.COMPLETADA) {
                Avisos.INSTANCE.listaDeChat(app, ec.pregunta,
                    if (archivos > 0) texto + "\n\n(" + (if (archivos == 1) "1 archivo guardado" else "$archivos archivos guardados") + " en Archivos de RAMA CODE)" else texto, ec.chatId)
            }
            if (!hayActivas()) {
                if (!ServicioRama.INSTANCE.getEnMarcha()) Avisos.INSTANCE.quitarProgreso(app)
                ServicioRama.INSTANCE.terminar(app)
                TrabajoRespuestas.terminaron(app)
                // La pantalla ya no existe: no tiene sentido retener varios GB de RAM.
                if (Nucleo.pantallas <= 0) Nucleo.soltarModelo()
            }
        }
    }

    /** Máximo de veces que se retoma la misma respuesta (si Android la sigue cortando). */
    private const val MAX_INTENTOS = 3
    private const val VIGENCIA_MS = 24L * 3600 * 1000

    @JvmStatic fun reanudarActivo(c: Context): Boolean = c.getSharedPreferences("rama", 0).getBoolean("reanudar-respuestas", true)

    /**
     * Respuestas que quedaron a medias porque Android mató el proceso (cerrar desde
     * Recientes, falta de RAM, ahorro del fabricante). Si se puede, se RETOMAN solas:
     * se abre el modelo sin pantalla y se vuelve a generar la respuesta, que se guarda
     * en su chat y avisa con una notificación. Si no (muy vieja, demasiados intentos,
     * función apagada), se guarda en el chat lo que alcanzó a escribir. Devuelve
     * cuántas se retomaron.
     */
    @JvmStatic
    fun recuperarInterrumpidas(app: Context, tareas: List<Tarea>): Int {
        var notas = 0
        var retomadas = 0
        for (t in tareas.sortedBy { it.id }) {
            if (t.tipo != TipoTarea.RESPUESTA || t.chat == null) continue
            val pedido = Pedido.de(t)
            val reciente = System.currentTimeMillis() - t.inicio < VIGENCIA_MS
            if (reanudarActivo(app) && reciente && pedido.intento + 1 < MAX_INTENTOS && retomar(app, t, pedido)) {
                retomadas++
                continue
            }
            val parcial = t.resultado?.trim().orEmpty()
            try {
                if (parcial.isNotEmpty()) {
                    Nucleo.conversaciones().anexarRespuesta(t.chat, pedido.pregunta,
                        parcial + "\n\n_(Respuesta interrumpida: Android cerró la aplicación antes de que terminara. Podés pedírmela de nuevo.)_")
                } else {
                    Nucleo.conversaciones().anexarRespuesta(t.chat, pedido.pregunta,
                        "_(No llegué a responder: Android cerró la aplicación mientras pensaba. Podés pedírmelo de nuevo.)_")
                }
                notas++
            } catch (e: Exception) { }
        }
        if (notas > 0) Avisos.INSTANCE.interrumpidas(app, notas)
        return retomadas
    }

    /** Vuelve a encolar la respuesta de [t] con el historial que tenía su chat. */
    private fun retomar(app: Context, t: Tarea, pedido: Pedido): Boolean {
        val chat = t.chat ?: return false
        val mensajes = try { Nucleo.conversaciones().cargar(chat) } catch (e: Exception) { return false }
        // El historial es lo que había ANTES de la pregunta (que quedó guardada sin respuesta).
        val i = mensajes.indexOfLast { it.rol == "user" && it.contenido == pedido.pregunta }
        val historial = if (i >= 0) mensajes.subList(0, i).toList() else mensajes
        if (i >= 0 && i + 1 < mensajes.size && mensajes[i + 1].rol == "assistant") return false // ya tiene respuesta
        if (i < 0) try { Nucleo.conversaciones().guardar(chat, mensajes + Mensaje("user", pedido.pregunta), null) } catch (e: Exception) { }
        val ec = encolar(app, chat, pedido.pregunta, historial, null, pedido.ajustes, null, pedido.intento + 1, true)
        ec.etapa = "Retomando…"
        GestorTareas.progreso(ec.tareaId, -1.0, "Retomada: Android había cerrado la app (intento ${pedido.intento + 2})", null, true)
        return true
    }
}

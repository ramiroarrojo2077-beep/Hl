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

    class EnCurso(val tareaId: Long, val chatId: String, val pregunta: String) {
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
        val app = contexto.applicationContext
        val modelo = Nucleo.motor?.getNombre()
        lateinit var ec: EnCurso
        val id = GestorTareas.crear(TipoTarea.RESPUESTA, pregunta, chatId, modelo, true, pregunta) { cancelar(ec) }
        ec = EnCurso(id, chatId, pregunta)
        ec.vista = vista
        pendientes.add(ec)
        // Autoguardado inmediato de la pregunta: no se pierde aunque el proceso muera.
        try { Nucleo.conversaciones().guardar(chatId, historial + Mensaje("user", pregunta), null) } catch (e: Exception) { }
        ServicioRama.INSTANCE.empezar(app, pregunta)
        Nucleo.trabajador.execute { ejecutar(app, ec, historial, adjunto, ajustes) }
        return ec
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
        // RAMA LEARNING mira la pregunta (recordá que…, correcciones, preferencias).
        ar.rama.ai.aprendizaje.RamaLearning.observar(ec.chatId, ec.pregunta, historial)
        ec.corriendo = true
        ec.etapa = "Pensando…"
        GestorTareas.empezar(ec.tareaId, ec.etapa)
        ServicioRama.INSTANCE.etapa(app, ec.pregunta, ec.etapa)
        var ultimaNotif = 0L
        var ultimaParcial = 0L
        val oyente = object : OyenteRama {
            override fun paso(paso: PasoRama) {
                ec.pasos.add(paso)
                ec.etapa = paso.titulo
                GestorTareas.progreso(ec.tareaId, -1.0, ec.etapa)
                val ahora = System.currentTimeMillis()
                if (ahora - ultimaNotif > 1000) { ultimaNotif = ahora; ServicioRama.INSTANCE.etapa(app, ec.pregunta, ec.etapa) }
                principal.post { ec.vista?.paso(paso) }
            }

            override fun pensamiento(fragmento: String) {
                ec.pensamiento.append(fragmento)
                principal.post { ec.vista?.pensamiento(fragmento) }
            }

            override fun texto(fragmento: String) {
                if (ec.texto.isEmpty()) {
                    ec.etapa = "Escribiendo la respuesta…"
                    ServicioRama.INSTANCE.etapa(app, ec.pregunta, ec.etapa)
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
        GestorTareas.terminar(ec.tareaId, estado, texto ?: ec.texto.toString().ifEmpty { null },
            error?.let { (it.javaClass.simpleName + ": " + (it.message ?: "sin detalle")) })
        ec.terminada = true
        pendientes.remove(ec)
        principal.post {
            val v = ec.vista
            v?.terminada(respuesta, error)
            val visible = Nucleo.chatVisible == ec.chatId
            if (!visible && texto != null && estado == EstadoTarea.COMPLETADA) {
                Avisos.INSTANCE.listaDeChat(app, ec.pregunta, texto, ec.chatId)
            }
            if (!hayActivas()) {
                ServicioRama.INSTANCE.terminar(app)
                // La pantalla ya no existe: no tiene sentido retener varios GB de RAM.
                if (Nucleo.pantallas <= 0) Nucleo.soltarModelo()
            }
        }
    }

    /**
     * Respuestas que quedaron a medias porque Android mató el proceso: se guarda en
     * su chat lo que alcanzó a escribir, marcado como interrumpido. Devuelve cuántas.
     */
    @JvmStatic
    fun recuperarInterrumpidas(app: Context, tareas: List<Tarea>): Int {
        var n = 0
        for (t in tareas) {
            if (t.tipo != TipoTarea.RESPUESTA || t.chat == null) continue
            val pregunta = t.datos ?: t.titulo
            val parcial = t.resultado?.trim().orEmpty()
            try {
                if (parcial.isNotEmpty()) {
                    Nucleo.conversaciones().anexarRespuesta(t.chat, pregunta,
                        parcial + "\n\n_(Respuesta interrumpida: Android cerró la aplicación antes de que terminara. Podés pedírmela de nuevo.)_")
                } else {
                    Nucleo.conversaciones().anexarRespuesta(t.chat, pregunta,
                        "_(No llegué a responder: Android cerró la aplicación mientras pensaba. Podés pedírmelo de nuevo.)_")
                }
                n++
            } catch (e: Exception) { }
        }
        if (n > 0) Avisos.INSTANCE.interrumpidas(app, n)
        return n
    }
}

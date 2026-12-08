package ar.rama.ai.nucleo

import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.os.Handler
import android.os.Looper
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList

enum class TipoTarea(val etiqueta: String) {
    RESPUESTA("Respuesta"),
    DESCARGA("Descarga"),
    APRENDIZAJE("RAMA LEARNING"),
    MANTENIMIENTO("Mantenimiento"),
    RENDIMIENTO("Prueba de rendimiento"),
    MODELO("Modelo");

    companion object {
        fun de(s: String?): TipoTarea = entries.firstOrNull { it.name == s } ?: MANTENIMIENTO
    }
}

enum class EstadoTarea(val etiqueta: String, val activa: Boolean) {
    EN_COLA("En cola", true),
    EN_CURSO("En curso", true),
    PAUSADA("Pausada", true),
    COMPLETADA("Completada", false),
    CANCELADA("Cancelada", false),
    ERROR("Error", false),
    INTERRUMPIDA("Interrumpida", false);

    companion object {
        fun de(s: String?): EstadoTarea = entries.firstOrNull { it.name == s } ?: ERROR
    }
}

data class Tarea(
    val id: Long,
    val tipo: TipoTarea,
    val titulo: String,
    val chat: String?,
    val modelo: String?,
    val estado: EstadoTarea,
    val inicio: Long,
    val fin: Long?,
    /** 0..1, o negativo si no se puede medir (p. ej. tokens de una respuesta). */
    val progreso: Double,
    val detalle: String?,
    val resultado: String?,
    val error: String?,
    val cancelable: Boolean,
    val datos: String?,
)

/**
 * Gestor centralizado de tareas en segundo plano. Toda tarea larga de la app
 * (respuestas, descargas, aprendizaje, mantenimiento, pruebas de rendimiento) se
 * registra acá, con estado persistido en SQLite. Si Android mata el proceso, al
 * volver a abrir se detectan las tareas que quedaron "en curso" de un proceso
 * anterior y se marcan como INTERRUMPIDAS para recuperarlas (ver [recuperar]).
 */
object GestorTareas {
    /** Identifica a este proceso: una tarea activa con otro valor quedó huérfana. */
    private val PROCESO = UUID.randomUUID().toString()
    private const val MIN_ESCRITURA_MS = 1500L

    @Volatile private var base: BaseRama? = null
    private val cancelaciones = ConcurrentHashMap<Long, () -> Unit>()
    private val ultimaEscritura = ConcurrentHashMap<Long, Long>()
    private val oyentes = CopyOnWriteArrayList<Runnable>()
    private val principal = Handler(Looper.getMainLooper())
    @Volatile private var avisoPendiente = false
    private val recuperadas = CopyOnWriteArrayList<Tarea>()

    fun iniciar(contexto: Context) {
        if (base != null) return
        base = BaseRama.de(contexto)
        recuperadas.addAll(marcarHuerfanas())
    }

    private fun db() = (base ?: error("GestorTareas sin iniciar")).writableDatabase

    /** Tareas que este arranque encontró interrumpidas (se consumen una vez). */
    @JvmStatic
    fun tomarRecuperadas(): List<Tarea> {
        val l = recuperadas.toList(); recuperadas.clear(); return l
    }

    private fun marcarHuerfanas(): List<Tarea> {
        val activas = consultar("estado IN ('EN_COLA','EN_CURSO','PAUSADA') AND (proceso IS NULL OR proceso <> ?)", arrayOf(PROCESO), 500)
        val salida = ArrayList<Tarea>()
        for (t in activas) {
            // Las descargas pausadas siguen pausadas (las retoma el gestor de descargas).
            if (t.tipo == TipoTarea.DESCARGA) continue
            val cv = ContentValues()
            cv.put("estado", EstadoTarea.INTERRUMPIDA.name)
            cv.put("fin", System.currentTimeMillis())
            cv.put("error", "Android cerró la aplicación antes de que terminara")
            db().update("tareas", cv, "id = ?", arrayOf(t.id.toString()))
            salida.add(t.copy(estado = EstadoTarea.INTERRUMPIDA))
        }
        return salida
    }

    @JvmStatic
    @JvmOverloads
    fun crear(
        tipo: TipoTarea, titulo: String, chat: String? = null, modelo: String? = null,
        cancelable: Boolean = true, datos: String? = null, alCancelar: (() -> Unit)? = null
    ): Long {
        val cv = ContentValues()
        cv.put("tipo", tipo.name); cv.put("titulo", titulo.take(300)); cv.put("chat", chat); cv.put("modelo", modelo)
        cv.put("estado", EstadoTarea.EN_COLA.name); cv.put("inicio", System.currentTimeMillis())
        cv.put("progreso", -1.0); cv.put("cancelable", if (cancelable) 1 else 0); cv.put("proceso", PROCESO)
        cv.put("datos", datos)
        val id = db().insert("tareas", null, cv)
        if (alCancelar != null) cancelaciones[id] = alCancelar
        avisar()
        return id
    }

    @JvmStatic
    fun empezar(id: Long, detalle: String?) {
        val cv = ContentValues()
        cv.put("estado", EstadoTarea.EN_CURSO.name); cv.put("detalle", detalle); cv.put("proceso", PROCESO)
        cv.put("inicio", System.currentTimeMillis())
        db().update("tareas", cv, "id = ?", arrayOf(id.toString()))
        avisar()
    }

    /**
     * Progreso. Se escribe en disco como mucho cada 1,5 s por tarea (salvo [forzar])
     * para no gastar batería ni desgastar el almacenamiento con cada token.
     */
    @JvmStatic
    @JvmOverloads
    fun progreso(id: Long, progreso: Double, detalle: String?, parcial: String? = null, forzar: Boolean = false) {
        val ahora = System.currentTimeMillis()
        val ultima = ultimaEscritura[id] ?: 0L
        if (!forzar && ahora - ultima < MIN_ESCRITURA_MS) return
        ultimaEscritura[id] = ahora
        val cv = ContentValues()
        cv.put("progreso", progreso); cv.put("detalle", detalle)
        if (parcial != null) cv.put("resultado", parcial)
        db().update("tareas", cv, "id = ?", arrayOf(id.toString()))
        avisar()
    }

    @JvmStatic
    fun pausar(id: Long, detalle: String?) {
        val cv = ContentValues(); cv.put("estado", EstadoTarea.PAUSADA.name); cv.put("detalle", detalle)
        db().update("tareas", cv, "id = ?", arrayOf(id.toString()))
        avisar()
    }

    @JvmStatic
    fun reanudar(id: Long, detalle: String?) {
        val cv = ContentValues(); cv.put("estado", EstadoTarea.EN_COLA.name); cv.put("detalle", detalle); cv.put("proceso", PROCESO)
        db().update("tareas", cv, "id = ?", arrayOf(id.toString()))
        avisar()
    }

    @JvmStatic
    @JvmOverloads
    fun terminar(id: Long, estado: EstadoTarea, resultado: String? = null, error: String? = null, progreso: Double? = null) {
        val cv = ContentValues()
        cv.put("estado", estado.name); cv.put("fin", System.currentTimeMillis())
        if (resultado != null) cv.put("resultado", resultado)
        cv.put("error", error)
        if (progreso != null) cv.put("progreso", progreso)
        // Una cancelación del usuario es definitiva: el trabajo que termina después no la pisa.
        if (estado == EstadoTarea.CANCELADA) db().update("tareas", cv, "id = ?", arrayOf(id.toString()))
        else db().update("tareas", cv, "id = ? AND estado != ?", arrayOf(id.toString(), EstadoTarea.CANCELADA.name))
        cancelaciones.remove(id); ultimaEscritura.remove(id)
        avisar()
    }

    /** Pide cancelar. Devuelve false si la tarea no es cancelable o ya terminó. */
    @JvmStatic
    fun cancelar(id: Long): Boolean {
        val t = obtener(id) ?: return false
        if (!t.estado.activa || !t.cancelable) return false
        val accion = cancelaciones[id]
        if (accion != null) {
            accion.invoke()
        } else {
            // Sin nadie que la ejecute en este proceso: se cierra directamente.
            terminar(id, EstadoTarea.CANCELADA)
        }
        return true
    }

    @JvmStatic
    fun obtener(id: Long): Tarea? = consultar("id = ?", arrayOf(id.toString()), 1).firstOrNull()

    @JvmStatic
    @JvmOverloads
    fun listar(limite: Int = 200): List<Tarea> = consultar(null, null, limite)

    @JvmStatic
    fun activas(): List<Tarea> = consultar("estado IN ('EN_COLA','EN_CURSO','PAUSADA')", null, 200)

    /** Borra del historial las tareas ya terminadas. */
    @JvmStatic
    fun limpiarHistorial(): Int = db().delete("tareas", "estado NOT IN ('EN_COLA','EN_CURSO','PAUSADA')", null).also { avisar() }

    /** Mantenimiento: conserva sólo las últimas [conservar] tareas terminadas. */
    @JvmStatic
    fun podar(conservar: Int): Int = db().delete(
        "tareas",
        "estado NOT IN ('EN_COLA','EN_CURSO','PAUSADA') AND id NOT IN (SELECT id FROM tareas ORDER BY id DESC LIMIT ?)",
        arrayOf(conservar.toString())
    )

    private fun consultar(donde: String?, args: Array<String>?, limite: Int): List<Tarea> {
        val salida = ArrayList<Tarea>()
        db().query("tareas", null, donde, args, null, null, "id DESC", limite.toString()).use { c ->
            while (c.moveToNext()) salida.add(leer(c))
        }
        return salida
    }

    private fun leer(c: Cursor): Tarea {
        fun s(n: String): String? = c.getColumnIndex(n).let { if (it < 0 || c.isNull(it)) null else c.getString(it) }
        fun l(n: String): Long? = c.getColumnIndex(n).let { if (it < 0 || c.isNull(it)) null else c.getLong(it) }
        return Tarea(
            id = l("id") ?: 0, tipo = TipoTarea.de(s("tipo")), titulo = s("titulo") ?: "", chat = s("chat"),
            modelo = s("modelo"), estado = EstadoTarea.de(s("estado")), inicio = l("inicio") ?: 0, fin = l("fin"),
            progreso = c.getDouble(c.getColumnIndexOrThrow("progreso")), detalle = s("detalle"), resultado = s("resultado"),
            error = s("error"), cancelable = (l("cancelable") ?: 1L) != 0L, datos = s("datos")
        )
    }

    // ---- Oyentes (pantalla Actividad RAMA). Se agrupan los avisos cada 300 ms.

    @JvmStatic fun agregarOyente(r: Runnable) { oyentes.add(r) }
    @JvmStatic fun quitarOyente(r: Runnable) { oyentes.remove(r) }

    private fun avisar() {
        if (oyentes.isEmpty() || avisoPendiente) return
        avisoPendiente = true
        principal.postDelayed({
            avisoPendiente = false
            oyentes.forEach { try { it.run() } catch (e: Exception) { } }
        }, 300)
    }
}

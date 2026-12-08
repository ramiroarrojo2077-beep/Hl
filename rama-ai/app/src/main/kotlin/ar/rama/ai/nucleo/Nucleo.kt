package ar.rama.ai.nucleo

import android.content.Context
import android.content.SharedPreferences
import ar.rama.ai.motor.Asistente
import ar.rama.ai.motor.ConfigMotor
import ar.rama.ai.motor.Conversaciones
import ar.rama.ai.motor.MotorRama
import ar.rama.ai.motor.PerfilRespuesta
import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

/**
 * Estado de alcance de PROCESO (no de pantalla). En la 4.1 el motor, el asistente y
 * el hilo de trabajo vivían dentro de MainActivity: si Android destruía la pantalla
 * (salir con "atrás", rotación forzada, falta de memoria) la respuesta se cancelaba y
 * el modelo se cerraba. Ahora viven acá y la pantalla sólo se "engancha" a ellos.
 *
 * Un único hilo ("rama-motor") ejecuta todo lo que toca el modelo, en orden:
 * cargar, precalentar, responder, medir rendimiento. Así nunca hay dos usos del
 * contexto de llama.cpp a la vez y las respuestas quedan naturalmente en cola.
 */
object Nucleo {
    @JvmField @Volatile var motor: MotorRama? = null
    @JvmField @Volatile var asistente: Asistente? = null
    @JvmField @Volatile var cargandoModelo: Boolean = false
    @JvmField @Volatile var modeloEnPausa: Boolean = false
    /** Chat que la pantalla está mostrando en primer plano (null = la app no se ve). */
    @JvmField @Volatile var chatVisible: String? = null
    /** Pantallas (MainActivity) vivas. Sin pantallas ni respuestas pendientes se suelta el modelo. */
    @JvmField @Volatile var pantallas: Int = 0

    @JvmField
    val trabajador: ExecutorService = Executors.newSingleThreadExecutor { r ->
        Thread(r, "rama-motor").apply { isDaemon = true }
    }

    @Volatile private var app: Context? = null
    @Volatile private var conversacionesInt: Conversaciones? = null

    @JvmStatic
    fun iniciar(contexto: Context) {
        if (app != null) return
        synchronized(this) {
            if (app != null) return
            val c = contexto.applicationContext
            app = c
            conversacionesInt = Conversaciones(File(c.filesDir, "chats"))
            GestorTareas.iniciar(c)
            // Respuestas que quedaron a medias porque Android mató el proceso.
            try { Respuestas.recuperarInterrumpidas(c, GestorTareas.tomarRecuperadas().filter { it.tipo == TipoTarea.RESPUESTA }) } catch (e: Exception) { }
        }
    }

    @JvmStatic fun app(): Context = app ?: error("Nucleo sin iniciar")
    @JvmStatic fun conversaciones(): Conversaciones = conversacionesInt ?: error("Nucleo sin iniciar")
    @JvmStatic fun preferencias(): SharedPreferences = app().getSharedPreferences("rama", Context.MODE_PRIVATE)

    /**
     * Cierra el modelo para liberar RAM (en el hilo del motor, después de lo que esté
     * en cola). Devuelve false si había respuestas pendientes o se estaba cargando.
     */
    @JvmStatic
    fun soltarModelo(): Boolean {
        val m = motor ?: return false
        if (cargandoModelo || Respuestas.hayActivas()) return false
        motor = null
        modeloEnPausa = true
        trabajador.execute {
            if (asistente?.motor === m) asistente?.motor = null
            m.cerrar()
        }
        return true
    }

    /** Configuración del motor elegida en Rendimiento (por defecto la de la 4.1). */
    @JvmStatic
    fun configMotor(): ConfigMotor {
        val p = preferencias()
        val base = ConfigMotor.como41()
        if (!p.getBoolean("motor-personalizado", false)) return base
        return ConfigMotor(
            hilos = p.getInt("motor-hilos", base.hilos).coerceIn(1, 8),
            hilosBatch = p.getInt("motor-hilos-batch", base.hilosBatch).coerceIn(1, 8),
            nBatch = p.getInt("motor-batch", base.nBatch).coerceIn(32, 2048),
            nUbatch = p.getInt("motor-ubatch", base.nUbatch).coerceIn(32, 2048),
            kv = p.getString("motor-kv", base.kv) ?: base.kv,
            flashAttn = p.getInt("motor-flash", base.flashAttn),
            mlock = p.getBoolean("motor-mlock", false)
        )
    }

    @JvmStatic
    fun guardarConfigMotor(c: ConfigMotor?) {
        val e = preferencias().edit()
        if (c == null) e.putBoolean("motor-personalizado", false)
        else e.putBoolean("motor-personalizado", true).putInt("motor-hilos", c.hilos).putInt("motor-hilos-batch", c.hilosBatch)
            .putInt("motor-batch", c.nBatch).putInt("motor-ubatch", c.nUbatch).putString("motor-kv", c.kv)
            .putInt("motor-flash", c.flashAttn).putBoolean("motor-mlock", c.mlock)
        e.apply()
    }

    @JvmStatic
    fun perfil(): PerfilRespuesta = PerfilRespuesta.cargar(preferencias(), preferencias().getString(PerfilRespuesta.CLAVE, null))

    /** Aplica al asistente lo que depende de preferencias (perfil, caché de prefijo, memoria). */
    @JvmStatic
    fun configurarAsistente(a: Asistente) {
        a.perfil = perfil()
        a.ventanaEstable = preferencias().getBoolean("ventana-estable", true)
        a.cachePrefijo = if (preferencias().getBoolean("cache-prefijo", true))
            ar.rama.ai.motor.CachePrefijo(File(app().cacheDir, "prefijos")) else null
        a.memoriaExtra = { pregunta -> ar.rama.ai.aprendizaje.RamaLearning.contextoPara(pregunta) }
    }
}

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
    /** La pantalla se entera cuando termina una carga hecha sin ella (respuesta retomada). */
    @JvmField @Volatile var alTerminarCarga: Runnable? = null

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
            ar.rama.ai.coder.ArchivosCoder.iniciar(c)
            // Respuestas que quedaron a medias porque Android mató el proceso (por ejemplo,
            // al cerrar la app desde Recientes): se retoman solas en segundo plano.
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

    /**
     * Deja listo el asistente y el modelo SIN pantalla (respuesta retomada después de
     * que Android cerró la app). Corre en el hilo del motor. Devuelve null si quedó
     * listo, o el motivo por el que no se puede.
     */
    @JvmStatic
    fun asegurarListo(): String? {
        val c = app()
        var a = asistente
        if (a == null) {
            val conocimiento = c.assets.open("conocimiento.json").bufferedReader().use { it.readText() }
            val datos = try { c.assets.open("datos.json").bufferedReader().use { it.readText() } } catch (e: java.io.IOException) { null }
            val nuevo = Asistente(ar.rama.ai.motor.Rama(conocimiento,
                ar.rama.ai.motor.Memoria(ar.rama.ai.motor.AlmacenArchivo(File(c.filesDir, "aprendido.json"))), null, datos))
            configurarAsistente(nuevo)
            synchronized(this) { if (asistente == null) asistente = nuevo }
            a = asistente!!
        }
        if (a.motor != null) return null
        motor?.let { a.motor = it; return null }
        if (cargandoModelo) return "el modelo se está cargando"
        val ruta = preferencias().getString("modelo", null) ?: return "no hay un modelo elegido"
        val f = File(ruta)
        if (!f.isFile) return "no encuentro el modelo (${f.name})"
        if (!ar.rama.ai.motor.Llama.disponible) return ar.rama.ai.motor.Llama.motivoNoDisponible ?: "falta el motor"
        // Si en el intento anterior Android cerró la app en plena carga, no se insiste solo.
        CargaModelo.interrumpida()?.let { return "la última vez que lo abrí, Android cerró la app en plena carga (falta de memoria)" }
        cargandoModelo = true
        try {
            val info = ar.rama.ai.motor.Gguf.leer(f)
            val am = c.getSystemService(Context.ACTIVITY_SERVICE) as android.app.ActivityManager
            val mi = android.app.ActivityManager.MemoryInfo(); am.getMemoryInfo(mi)
            val ramGb = Math.ceil(mi.totalMem / 1.0E9).toInt()
            val plan = MotorRama.planear(f, info, ramGb, mi.availMem, preferencias().getBoolean("ahorro-ram", true))
            if (!plan.alcanza) return "no hay memoria libre suficiente para abrir el modelo"
            val r = CargaModelo.abrir(f, plan, info, configMotor())
            val m = r.motor ?: return "no pude abrir el modelo" + (r.error?.let { ": $it" } ?: "")
            try { ar.rama.ai.aprendizaje.Adaptacion.reaplicar(m) } catch (t: Throwable) { }
            a.motor = m
            motor = m
            modeloEnPausa = false
            return null
        } finally {
            cargandoModelo = false
            alTerminarCarga?.let { android.os.Handler(android.os.Looper.getMainLooper()).post(it) }
        }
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
        a.hayRed = { ar.rama.ai.aprendizaje.ConocimientoOffline.redDisponible(app(), false) }
        // Recuerdos de RAMA LEARNING + conocimiento aprendido de la web (versión con aprendizaje).
        a.memoriaExtra = { pregunta ->
            listOfNotNull(ar.rama.ai.aprendizaje.RamaLearning.contextoPara(pregunta),
                ar.rama.ai.aprendizaje.ConocimientoOffline.contextoPara(pregunta)).joinToString("\n\n").ifEmpty { null }
        }
    }
}

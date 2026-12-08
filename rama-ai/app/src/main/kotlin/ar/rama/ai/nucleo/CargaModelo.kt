package ar.rama.ai.nucleo

import ar.rama.ai.motor.ConfigMotor
import ar.rama.ai.motor.InfoGguf
import ar.rama.ai.motor.Llama
import ar.rama.ai.motor.MotorRama
import ar.rama.ai.motor.PlanDeMemoria
import java.io.File

/**
 * Apertura de modelos a prueba de trabas:
 *  - progreso real (0..1) y cancelación desde la pantalla;
 *  - el motivo exacto cuando llama.cpp no puede abrirlo;
 *  - una marca en disco mientras se carga: si Android cierra la app en plena carga
 *    (casi siempre por falta de memoria), al volver NO se reintenta sola en bucle.
 */
object CargaModelo {
    private const val CLAVE_CARGANDO = "modelo-cargando"

    class Resultado(@JvmField val motor: MotorRama?, @JvmField val error: String?, @JvmField val cancelada: Boolean)

    /** Momento en que empezó a correr la apertura (0 = no hay ninguna corriendo). */
    @JvmField @Volatile var empezo: Long = 0L

    @JvmStatic
    fun abrir(archivo: File, plan: PlanDeMemoria, info: InfoGguf?, config: ConfigMotor): Resultado {
        val p = Nucleo.preferencias()
        // commit(): si el proceso muere en plena carga, la marca tiene que haber llegado al disco.
        p.edit().putString(CLAVE_CARGANDO, android.os.Process.myPid().toString() + "|" + archivo.absolutePath).commit()
        empezo = System.currentTimeMillis()
        try {
            try {
                Llama.nativeCancelarCarga(false)
                // Con el modelo en modo ahorro los pesos se leen del archivo (mmap): reordenarlos
                // (repack) los copiaría todos a RAM y anularía el ahorro.
                Llama.nativeRepack(!plan.enAhorro)
            } catch (t: Throwable) { }
            val m = try { MotorRama.abrir(archivo, plan, info, config) } catch (t: Throwable) { null }
            if (m != null) return Resultado(m, null, false)
            val nativo = try { Llama.nativeUltimoError().trim() } catch (t: Throwable) { "" }
            val cancelada = nativo.contains("carga cancelada")
            return Resultado(null, explicar(nativo), cancelada)
        } finally {
            empezo = 0L
            p.edit().remove(CLAVE_CARGANDO).commit()
        }
    }

    /** Progreso de la carga en curso (0..1) o -1. */
    @JvmStatic
    fun progreso(): Float = try { Llama.nativeProgresoCarga() } catch (t: Throwable) { -1f }

    @JvmStatic
    fun cancelar() {
        try { Llama.nativeCancelarCarga(true) } catch (t: Throwable) { }
    }

    /**
     * Modelo cuya carga quedó a medias porque Android cerró la app (o null). La marca se
     * borra. Una carga que sigue en curso en ESTE proceso no cuenta.
     */
    @JvmStatic
    fun interrumpida(): String? {
        val p = Nucleo.preferencias()
        val r = p.getString(CLAVE_CARGANDO, null) ?: return null
        val pid = r.substringBefore('|', "")
        if (pid == android.os.Process.myPid().toString()) return null
        p.edit().remove(CLAVE_CARGANDO).commit()
        return r.substringAfter('|')
    }

    /** Pasa el log de error de llama.cpp a algo que se pueda leer. */
    @JvmStatic
    fun explicar(nativo: String): String? {
        if (nativo.isBlank()) return null
        val l = nativo.lowercase()
        return when {
            l.contains("carga cancelada") -> "se canceló la carga"
            l.contains("unknown model architecture") || l.contains("unknown architecture") ->
                "el motor no reconoce la arquitectura de este modelo (${nativo.lineSequence().firstOrNull { it.contains("architecture") }?.trim()})"
            l.contains("failed to allocate") || l.contains("out of memory") || l.contains("memoria para la caché") ->
                "no alcanzó la memoria del teléfono"
            l.contains("failed to open") || l.contains("no such file") -> "no pude leer el archivo"
            l.contains("tensor") && (l.contains("data is not within") || l.contains("corrupted") || l.contains("wrong shape")) ->
                "el archivo está dañado o incompleto"
            else -> nativo.lineSequence().map { it.trim() }.filter { it.isNotEmpty() }.toList().takeLast(2).joinToString(" · ").take(300)
        }
    }
}

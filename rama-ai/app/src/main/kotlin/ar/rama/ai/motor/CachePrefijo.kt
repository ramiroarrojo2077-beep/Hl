package ar.rama.ai.motor

import java.io.File
import java.security.MessageDigest

/**
 * Guarda en disco la caché KV del prompt de sistema ya evaluado, para que el
 * primer mensaje después de abrir el modelo no tenga que recalcularlo.
 * La clave incluye modelo, tamaño, contexto, tipo de KV y el texto exacto del
 * prompt (que trae la fecha), así que se invalida sola cuando algo cambia.
 */
class CachePrefijo(private val carpeta: File) {

    data class Medicion(val tokens: Int, val evaluarMs: Double, val guardarMs: Double, val cargarMs: Double, val bytes: Long)

    fun archivoPara(motor: MotorRama, prefijo: String): File {
        val md = MessageDigest.getInstance("SHA-256")
        md.update((motor.archivo.name + "|" + motor.archivo.length() + "|" + motor.contexto + "|" + motor.config.kv + "|" + (motor.adaptador?.let { it.name + ":" + it.length() } ?: "") + "|").toByteArray())
        md.update(prefijo.toByteArray())
        val hex = md.digest().take(12).joinToString("") { "%02x".format(it) }
        return File(carpeta, "$hex.kv")
    }

    /**
     * Deja [prefijo] evaluado en la caché KV del motor: lo carga de disco si
     * existe, si no lo evalúa y lo guarda. Devuelve true si vino del disco.
     */
    fun preparar(motor: MotorRama, prefijo: String): Boolean {
        val f = archivoPara(motor, prefijo)
        if (f.exists() && motor.cargarPrefijo(f) > 0) return true
        motor.generarConSemilla(prefijo, 1, 0.7f, 0.8f, 20, 1L) { false }
        carpeta.mkdirs()
        // Se limpian versiones viejas (p. ej. de ayer): sólo sirve la del prompt actual.
        carpeta.listFiles { x -> x.name.endsWith(".kv") && x.name != f.name }?.forEach { it.delete() }
        val tmp = File(carpeta, f.name + ".tmp")
        if (motor.guardarPrefijo(tmp)) tmp.renameTo(f) else tmp.delete()
        return false
    }

    /** Mide evaluar vs. cargar de disco el mismo prefijo (banco de pruebas). */
    fun medir(motor: MotorRama, prefijo: String): Medicion {
        val f = archivoPara(motor, prefijo)
        f.delete()
        var t = System.nanoTime()
        motor.generarConSemilla(prefijo, 1, 0.7f, 0.8f, 20, 1L) { false }
        val evaluar = (System.nanoTime() - t) / 1e6
        val tokens = motor.metricas()?.promptTokens ?: 0
        carpeta.mkdirs()
        t = System.nanoTime()
        motor.guardarPrefijo(f)
        val guardar = (System.nanoTime() - t) / 1e6
        t = System.nanoTime()
        motor.cargarPrefijo(f)
        val cargar = (System.nanoTime() - t) / 1e6
        return Medicion(tokens, evaluar, guardar, cargar, f.length())
    }
}

package ar.rama.ai.nucleo

import android.app.ActivityManager
import android.content.Context
import ar.rama.ai.motor.BancoDePruebas
import ar.rama.ai.motor.ConfigMotor
import ar.rama.ai.motor.MotorRama
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/**
 * Mediciones de rendimiento en el teléfono, siempre con el mismo banco
 * (BancoDePruebas: misma conversación, semilla y límites) para que "antes" y
 * "después" sean comparables. Los resultados se guardan para el informe.
 */
object Rendimiento {
    data class Medicion(
        val fecha: Long, val modelo: String, val etiqueta: String, val config: String, val ttftMs: Double,
        val promptTokSeg: Double, val genTokSeg: Double, val totalSeg: Double, val reusoPct: Double, val cargaMs: Double,
    ) {
        fun aJson(): JSONObject = JSONObject().put("fecha", fecha).put("modelo", modelo).put("etiqueta", etiqueta).put("config", config)
            .put("ttft", ttftMs).put("prompt", promptTokSeg).put("gen", genTokSeg).put("total", totalSeg).put("reuso", reusoPct).put("carga", cargaMs)

        fun linea(): String = String.format(Locale.ROOT, "%s · TTFT %.0f ms · prompt %.1f tok/s · generación %.1f tok/s · total %.1f s · reuso %.0f%%",
            etiqueta, ttftMs, promptTokSeg, genTokSeg, totalSeg, reusoPct)

        companion object {
            fun de(o: JSONObject) = Medicion(o.optLong("fecha"), o.optString("modelo"), o.optString("etiqueta"), o.optString("config"),
                o.optDouble("ttft"), o.optDouble("prompt"), o.optDouble("gen"), o.optDouble("total"), o.optDouble("reuso"), o.optDouble("carga"))
        }
    }

    private const val CLAVE = "rendimiento-historial"
    const val TURNOS = 4
    const val TOKENS = 48

    @JvmStatic
    fun historial(): List<Medicion> = try {
        val a = JSONArray(Nucleo.preferencias().getString(CLAVE, "[]"))
        (0 until a.length()).map { Medicion.de(a.getJSONObject(it)) }
    } catch (e: Exception) { emptyList() }

    private fun guardar(m: Medicion) {
        val lista = (historial() + m).takeLast(40)
        val a = JSONArray(); lista.forEach { a.put(it.aJson()) }
        Nucleo.preferencias().edit().putString(CLAVE, a.toString()).apply()
    }

    @JvmStatic fun borrarHistorial() { Nucleo.preferencias().edit().remove(CLAVE).apply() }

    private fun aMedicion(r: BancoDePruebas.Resultado, modelo: String) = Medicion(System.currentTimeMillis(), modelo, r.etiqueta,
        r.config.describir(), r.ttftPromMs, r.promptTokSeg, r.genTokSeg, r.totalMs / 1000.0, r.reusoPct, r.cargaMs)

    /**
     * Mide el modelo cargado con su configuración actual (no lo recarga).
     * Corre en el hilo del motor; [alTerminar] recibe la medición o null.
     */
    @JvmStatic
    fun medirActual(alAvanzar: (String) -> Unit, alTerminar: (Medicion?, String?) -> Unit) {
        val tarea = GestorTareas.crear(TipoTarea.RENDIMIENTO, "Medir rendimiento", null, Nucleo.motor?.getNombre(), true)
        Nucleo.trabajador.execute {
            val motor = Nucleo.motor
            if (motor == null) {
                GestorTareas.terminar(tarea, EstadoTarea.ERROR, null, "no hay modelo cargado"); alTerminar(null, "Primero cargá un modelo."); return@execute
            }
            GestorTareas.empezar(tarea, "Conversación de prueba")
            val r = try {
                BancoDePruebas.correrCon(motor, ventanaEstable(), "Actual", TOKENS, TURNOS, { i, n ->
                    GestorTareas.progreso(tarea, i.toDouble() / n, "Turno ${i + 1} de $n", null, true); alAvanzar("Turno ${i + 1} de $n…")
                }) { GestorTareas.obtener(tarea)?.estado?.activa == true }
            } catch (t: Throwable) { null }
            if (r == null || r.turnos.isEmpty()) {
                GestorTareas.terminar(tarea, EstadoTarea.ERROR, null, "la medición no terminó"); alTerminar(null, "La medición no terminó.")
            } else {
                val m = aMedicion(r, motor.getNombre()); guardar(m)
                GestorTareas.terminar(tarea, EstadoTarea.COMPLETADA, m.linea(), null, 1.0); alTerminar(m, null)
            }
        }
    }

    @JvmStatic fun ventanaEstable(): Boolean = Nucleo.preferencias().getBoolean("ventana-estable", true)

    /**
     * Calibración: prueba la configuración de la 4.1 y variantes (hilos, lote, caché
     * KV) recargando el modelo con cada una, y aplica la más rápida sólo si mejora
     * al menos un 5 % el tiempo total. Si ninguna mejora, queda la de la 4.1.
     * Corre en el hilo del motor. [reabrir] vuelve a dejar un motor cargado y lo devuelve.
     */
    @JvmStatic
    fun calibrar(ctx: Context, alAvanzar: (String) -> Unit, alTerminar: (String) -> Unit) {
        val tarea = GestorTareas.crear(TipoTarea.RENDIMIENTO, "Calibrar el motor", null, Nucleo.motor?.getNombre(), true)
        Nucleo.trabajador.execute {
            val motor = Nucleo.motor
            if (motor == null) { GestorTareas.terminar(tarea, EstadoTarea.ERROR, null, "no hay modelo cargado"); alTerminar("Primero cargá un modelo."); return@execute }
            val archivo = motor.archivo
            val plan = motor.plan
            val nombre = motor.getNombre()
            val base = ConfigMotor.como41()
            val nucleos = Runtime.getRuntime().availableProcessors().coerceAtMost(8)
            val candidatos = ArrayList<Pair<String, ConfigMotor>>()
            candidatos.add("4.1" to base)
            if (nucleos > base.hilosBatch) candidatos.add("todos los núcleos para el prompt" to base.copy(hilosBatch = nucleos))
            candidatos.add("lote 512" to base.copy(nBatch = 512, nUbatch = 512))
            val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
            val mi = ActivityManager.MemoryInfo(); am.getMemoryInfo(mi)
            val kvExtra = (motor.gguf?.let { it.capas.toLong() * it.cabezasKv * it.dimensionClave * 2 } ?: 0L) * plan.contexto
            if (kvExtra > 0 && mi.availMem > kvExtra + 600L * 1024 * 1024) candidatos.add("caché KV F16" to base.copy(kv = "f16"))
            GestorTareas.empezar(tarea, "Liberando el modelo para probar configuraciones")
            // Se cierra el motor actual (la calibración abre el modelo con cada configuración).
            Nucleo.motor = null
            Nucleo.asistente?.motor = null
            motor.cerrar()
            val resultados = ArrayList<Pair<Pair<String, ConfigMotor>, BancoDePruebas.Resultado>>()
            for ((i, c) in candidatos.withIndex()) {
                if (GestorTareas.obtener(tarea)?.estado?.activa != true) break
                val txt = "Probando ${c.first} (${i + 1} de ${candidatos.size})"
                GestorTareas.progreso(tarea, i.toDouble() / candidatos.size, txt, null, true); alAvanzar(txt)
                val r = try {
                    BancoDePruebas.correr(archivo, plan, c.second, ventanaEstable(), c.first, TOKENS, TURNOS, null) {
                        GestorTareas.obtener(tarea)?.estado?.activa == true
                    }
                } catch (t: Throwable) { null }
                if (r != null && r.turnos.size == TURNOS) { resultados.add(c to r); guardar(aMedicion(r, nombre)) }
            }
            val base41 = resultados.firstOrNull { it.first.first == "4.1" }?.second
            val mejor = resultados.minByOrNull { it.second.totalMs }
            val elegido: ConfigMotor? = if (base41 != null && mejor != null && mejor.first.first != "4.1" && mejor.second.totalMs <= base41.totalMs * 0.95) mejor.first.second else null
            Nucleo.guardarConfigMotor(elegido)
            // Se vuelve a abrir el modelo con la configuración elegida.
            val nuevo = try { MotorRama.abrir(archivo, plan, motor.gguf, Nucleo.configMotor()) } catch (t: Throwable) { null }
            Nucleo.motor = nuevo
            Nucleo.asistente?.motor = nuevo
            nuevo?.let { ar.rama.ai.aprendizaje.Adaptacion.reaplicar(it) }
            val resumen = buildString {
                for ((c, r) in resultados) append(String.format(Locale.ROOT, "· %s: total %.1f s · TTFT %.0f ms · %.1f tok/s\n", c.first, r.totalMs / 1000, r.ttftPromMs, r.genTokSeg))
                if (resultados.isEmpty()) append("No se pudo medir ninguna configuración.\n")
                append(if (elegido != null) "Aplicada: ${mejor!!.first.first} (${String.format(Locale.ROOT, "%.0f", 100 - mejor.second.totalMs * 100 / base41!!.totalMs)}% más rápida que la 4.1)."
                else "Se mantiene la configuración de la 4.1: ninguna variante fue al menos 5 % más rápida en este teléfono.")
                if (nuevo == null) append("\nNo pude volver a abrir el modelo: cargalo desde Modelos.")
            }
            GestorTareas.terminar(tarea, if (resultados.isEmpty()) EstadoTarea.ERROR else EstadoTarea.COMPLETADA, resumen, null, 1.0)
            alTerminar(resumen)
        }
    }
}

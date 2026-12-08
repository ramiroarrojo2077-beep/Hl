package ar.rama.ai.motor

import java.util.Calendar

/**
 * Banco de pruebas reproducible del motor: misma conversación, mismo modelo,
 * misma semilla y mismos límites para comparar configuraciones "antes/después".
 * Lo usa la pantalla Rendimiento en el teléfono y tools/banco en la PC.
 * Todo lo que reporta sale de las métricas nativas (nada estimado).
 */
object BancoDePruebas {

    /** Conversación fija de 8 turnos (preguntas cortas y medianas, sin web). */
    @JvmField
    val CONVERSACION = listOf(
        "Hola, ¿cómo andás? Contame en dos oraciones qué podés hacer.",
        "Explicame qué es la fotosíntesis de forma simple.",
        "¿Y por qué las hojas son verdes?",
        "Dame tres consejos para estudiar mejor para un examen de matemática.",
        "Resumí en una oración lo que hablamos hasta ahora.",
        "Escribí una función en Python que devuelva los números primos menores que n.",
        "¿Cuál es la complejidad de esa función y cómo la mejorarías?",
        "Gracias. Para terminar, contame un dato curioso sobre los pulpos."
    )

    data class Turno(val indice: Int, val metricas: MetricasMotor, val respuesta: String)

    data class Resultado(
        val etiqueta: String,
        val config: ConfigMotor,
        val ventanaEstable: Boolean,
        val cargaMs: Double,
        val turnos: List<Turno>
    ) {
        private fun prom(f: (MetricasMotor) -> Double) = turnos.map { f(it.metricas) }.average()
        val ttftPromMs: Double get() = prom { it.ttftMs }
        val promptEvaluadosProm: Double get() = prom { (it.promptTokens - it.reusados).toDouble() }
        val reusoPct: Double get() = 100.0 * turnos.sumOf { it.metricas.reusados } / turnos.sumOf { it.metricas.promptTokens }.coerceAtLeast(1)
        val promptTokSeg: Double get() = turnos.sumOf { it.metricas.promptTokens - it.metricas.reusados } * 1000.0 / turnos.sumOf { it.metricas.promptMs }.coerceAtLeast(1.0)
        val genTokSeg: Double get() = turnos.sumOf { (it.metricas.genTokens - 1).coerceAtLeast(0) } * 1000.0 / turnos.sumOf { it.metricas.genMs }.coerceAtLeast(1.0)
        val totalMs: Double get() = turnos.sumOf { it.metricas.totalMs }

        fun resumen(): String = String.format(
            java.util.Locale.ROOT,
            "%s [%s · historial %s]\n  carga %.0f ms · TTFT prom %.0f ms · prompt evaluado prom %.0f tok (reuso %.0f%%)\n  prompt %.1f tok/s · generación %.1f tok/s · total %.1f s",
            etiqueta, config.describir(), if (ventanaEstable) "estable" else "4.1", cargaMs, ttftPromMs,
            promptEvaluadosProm, reusoPct, promptTokSeg, genTokSeg, totalMs / 1000.0
        )
    }

    /**
     * Corre la conversación fija con [config]. [maxTokens] por respuesta; sin
     * razonamiento (nivel BAJO, como el predeterminado de la app).
     */
    @JvmStatic
    @JvmOverloads
    fun correr(
        archivo: java.io.File, plan: PlanDeMemoria, config: ConfigMotor, ventanaEstable: Boolean,
        etiqueta: String, maxTokens: Int = 96, turnos: Int = CONVERSACION.size,
        alAvanzar: ((Int, Int) -> Unit)? = null, seguir: () -> Boolean = { true }
    ): Resultado? {
        val motor = MotorRama.abrir(archivo, plan, Gguf.leer(archivo), config) ?: return null
        try {
            return correrCon(motor, ventanaEstable, etiqueta, maxTokens, turnos, alAvanzar, seguir)
        } finally {
            motor.cerrar()
        }
    }

    /** Igual que [correr] pero con un motor ya abierto (no duplica la RAM del modelo). */
    @JvmStatic
    fun correrCon(
        motor: MotorRama, ventanaEstable: Boolean, etiqueta: String, maxTokens: Int = 96, turnos: Int = CONVERSACION.size,
        alAvanzar: ((Int, Int) -> Unit)? = null, seguir: () -> Boolean = { true }
    ): Resultado? {
        val config = motor.config
        run {
            val carga = motor.metricas()?.cargaMs ?: 0.0
            val cal = Calendar.getInstance().apply { set(2026, Calendar.JANUARY, 15) }
            val sistema = Identidad.INSTANCE.sistema(Estilos.INSTANCE.getPREDETERMINADO(), Identidad.INSTANCE.fechaDeHoy(cal))
            val historial = ArrayList<Mensaje>()
            val salida = ArrayList<Turno>()
            for ((i, pregunta) in CONVERSACION.take(turnos).withIndex()) {
                if (!seguir()) break
                alAvanzar?.invoke(i, turnos)
                val armado = Asistente.armarPrompt(motor, sistema, historial, "", pregunta, "", false, maxTokens, 0, ventanaEstable)
                val prompt = armado.prompt + (if (motor.piensaConThink) "<think>\n\n</think>\n\n" else "")
                val sb = StringBuilder()
                motor.generarConSemilla(prompt, maxTokens, 0.7f, 0.8f, 20, 1234L) { sb.append(it); seguir() }
                val m = motor.metricas() ?: break
                val texto = sb.toString().trim()
                salida.add(Turno(i, m, texto))
                historial.add(Mensaje("user", pregunta))
                historial.add(Mensaje("assistant", texto))
            }
            return Resultado(etiqueta, config, ventanaEstable, carga, salida)
        }
    }
}

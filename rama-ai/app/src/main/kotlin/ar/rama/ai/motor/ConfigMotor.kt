package ar.rama.ai.motor

/**
 * Parámetros del motor nativo. [COMO_41] reproduce exactamente lo que hacía la
 * 4.1.0 (medido en su binario): lote 256, mismos hilos para prompt y generación,
 * KV Q8_0 y flash attention automática.
 */
data class ConfigMotor(
    val hilos: Int,
    val hilosBatch: Int,
    val nBatch: Int = 256,
    val nUbatch: Int = 256,
    val kv: String = "q8_0",
    /** -1 automático, 0 apagado, 1 encendido */
    val flashAttn: Int = -1,
    val mlock: Boolean = false
) {
    fun describir(): String = "hilos $hilos/$hilosBatch · lote $nBatch/$nUbatch · KV $kv"

    companion object {
        @JvmStatic
        fun como41(): ConfigMotor {
            val h = MotorRama.hilosRecomendados()
            return ConfigMotor(h, h, 256, 256, "q8_0", -1, false)
        }
    }
}

/** Métricas reales de la última generación, medidas en el motor nativo. */
data class MetricasMotor(
    val cargaMs: Double,
    val promptTokens: Int,
    val reusados: Int,
    val promptMs: Double,
    val genTokens: Int,
    val genMs: Double,
    val ttftMs: Double,
    val ctxUsado: Int,
    val totalMs: Double
) {
    /** tokens de prompt evaluados por segundo (sin contar los reusados de la caché) */
    val promptTokSeg: Double get() = if (promptMs > 0) (promptTokens - reusados) * 1000.0 / promptMs else 0.0
    val genTokSeg: Double get() = if (genMs > 0 && genTokens > 1) (genTokens - 1) * 1000.0 / genMs else 0.0

    companion object {
        fun de(v: DoubleArray) = MetricasMotor(v[0], v[1].toInt(), v[2].toInt(), v[3], v[4].toInt(), v[5], v[6], v[7].toInt(), v[8])
    }
}

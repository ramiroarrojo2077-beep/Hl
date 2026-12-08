package ar.rama.ai.motor

/**
 * Niveles de razonamiento del original 4.1 (mismos valores). `presupuesto` son los tokens
 * que Qwen3 puede usar dentro de <think> antes de responder.
 */
enum class NivelPensar(
    val id: String,
    val nombre: String,
    val descripcion: String,
    val presupuesto: Int,
    val factorRespuesta: Float,
    val resultadosWeb: Int,
    val paginasALeer: Int,
    val caracteresPorPagina: Int,
) {
    BAJO("bajo", "Bajo", "Responde al toque, sin razonar antes. Ideal para charlar o preguntas simples.", 0, 1.0f, 4, 0, 0),
    NORMAL("normal", "Normal", "Piensa un momento antes de contestar. El equilibrio entre velocidad y calidad.", 256, 1.2f, 5, 0, 0),
    ALTO("alto", "Alto", "Razona con cuidado y lee la mejor página que encuentra antes de responder.", 768, 1.4f, 6, 1, 900),
    MAX("max", "Max", "Razona a fondo, lee más fuentes y revisa su propia respuesta. Es el más lento.", 2048, 1.8f, 8, 2, 1100);

    val piensa: Boolean get() = presupuesto > 0

    companion object {
        val PREDETERMINADO: NivelPensar = BAJO
        fun porId(id: String?): NivelPensar = entries.firstOrNull { it.id == id } ?: PREDETERMINADO
    }
}

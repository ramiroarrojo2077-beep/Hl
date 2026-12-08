package ar.rama.ai.motor

import java.io.File

/**
 * Envoltura de un modelo GGUF abierto en el motor nativo (llama.cpp vía JNI).
 * Reconstruida desde el bytecode de la 4.1.0 (la versión descompilada de
 * topeDeContexto era incorrecta); comportamiento idéntico.
 */
class MotorRama private constructor(
    @JvmField val handle: Long,
    val archivo: File,
    val plan: PlanDeMemoria,
    val gguf: InfoGguf?
) : ModeloDeLenguaje {

    @Volatile private var cerrado = false
    @Volatile private var generandoAhora = false

    override fun getContexto(): Int = plan.contexto
    override fun getEnAhorro(): Boolean = plan.enAhorro

    val edicion: Edicion? get() = Catalogo.INSTANCE.deArchivo(archivo.name)

    override fun getNombre(): String = edicion?.nombre ?: archivo.nameWithoutExtension

    private val infoPerezosa: String by lazy { if (cerrado) "" else Llama.INSTANCE.nativeInfo(handle) }
    override fun getInfo(): String = infoPerezosa

    private val chatMLPerezoso: Boolean by lazy {
        if (edicion != null) true else {
            val s = formatearNativo(listOf(Mensaje("system", "a"), Mensaje("user", "b")))
            s.isEmpty() || s.contains("<|im_start|>")
        }
    }
    override fun getEsChatML(): Boolean = chatMLPerezoso

    override fun formatearNativo(mensajes: List<Mensaje>): String {
        if (cerrado) return ""
        return try {
            Llama.INSTANCE.nativeFormatearChat(
                handle,
                mensajes.map { it.rol }.toTypedArray(),
                mensajes.map { it.contenido }.toTypedArray(),
                true
            )
        } catch (t: Throwable) {
            ""
        }
    }

    override fun generar(
        prompt: String, maxTokens: Int, temperatura: Float, topP: Float, topK: Int,
        alFragmento: Function1<in String, Boolean>
    ): Int {
        if (cerrado) return -1
        val semilla = System.nanoTime() and 0xFFFFFFFFL
        generandoAhora = true
        try {
            return Llama.INSTANCE.nativeGenerar(handle, prompt, maxTokens, temperatura, topP, topK, semilla,
                object : Llama.Receptor {
                    override fun onToken(texto: String): Boolean = alFragmento.invoke(texto)
                })
        } finally {
            generandoAhora = false
        }
    }

    override fun cancelar() {
        if (cerrado || !generandoAhora) return
        try {
            Llama.INSTANCE.nativeCancelar(handle)
        } catch (t: Throwable) {
        }
    }

    fun cerrar() {
        if (cerrado) return
        cerrado = true
        Llama.INSTANCE.nativeCerrar(handle)
    }

    companion object INSTANCE {

        @JvmOverloads
        fun abrir(archivo: File, plan: PlanDeMemoria, gguf: InfoGguf?, hilos: Int = hilosRecomendados()): MotorRama? {
            if (!Llama.INSTANCE.disponible || !archivo.exists()) return null
            val h = Llama.INSTANCE.nativeAbrir(archivo.absolutePath, plan.contexto, hilos)
            if (h == 0L) return null
            return MotorRama(h, archivo, plan, gguf)
        }

        @JvmOverloads
        fun planear(archivo: File, gguf: InfoGguf?, ramGb: Int, libre: Long, permitirAhorro: Boolean = false): PlanDeMemoria {
            val kv = gguf?.elementosKvPorToken ?: (Catalogo.INSTANCE.deArchivo(archivo.name)?.elementosKvPorToken ?: 0L)
            var tope = topeDeContexto(archivo, ramGb)
            if (gguf != null && gguf.contextoEntrenado in 1 until tope) tope = gguf.contextoEntrenado
            return PlanDeMemoria.INSTANCE.calcular(archivo.length(), kv, tope, libre, permitirAhorro && seLeeDelArchivo(gguf, archivo))
        }

        /** Cuantizaciones que conviene leer por mmap sin fijar en RAM (modo ahorro). */
        fun seLeeDelArchivo(gguf: InfoGguf?, archivo: File): Boolean {
            val q = gguf?.cuantizacion ?: Catalogo.INSTANCE.deArchivo(archivo.name)?.cuantizacion ?: return false
            return q.startsWith("IQ2") || q.startsWith("IQ3") || q == "IQ4_XS" || q.startsWith("IQ1") ||
                q == "Q2_K" || q == "Q2_K_S" || q.startsWith("Q3_K") || q.startsWith("Q5_K") || q == "Q6_K"
        }

        fun topeDeContexto(archivo: File, ramGb: Int): Int = topeDeContexto(archivo.length(), ramGb)

        /** Tabla exacta de la 4.1.0 (verificada contra el bytecode). */
        fun topeDeContexto(bytes: Long, ramGb: Int): Int {
            val grande = bytes > 1_600_000_000L
            val enorme = bytes > 3_500_000_000L
            return when {
                ramGb >= 15 -> if (enorme) 12288 else 16384
                ramGb >= 11 -> if (enorme) 6144 else 8192
                ramGb >= 7 -> if (enorme) 4096 else if (grande) 6144 else 8192
                ramGb >= 5 -> if (enorme) 2048 else if (grande) 4096 else 6144
                ramGb >= 1 -> if (grande) 2048 else 4096
                else -> 4096
            }
        }

        fun hilosRecomendados(): Int = try {
            Nucleos.INSTANCE.recomendados(Nucleos.INSTANCE.frecuencias(java.io.File(Nucleos.RUTA)), Runtime.getRuntime().availableProcessors())
        } catch (t: Throwable) {
            Runtime.getRuntime().availableProcessors().coerceIn(2, 4)
        }
    }
}

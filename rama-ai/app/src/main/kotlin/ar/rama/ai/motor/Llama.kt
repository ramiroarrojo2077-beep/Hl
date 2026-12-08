package ar.rama.ai.motor

/** Puente con librama_llama.so (ver app/src/main/cpp/rama_llama.cpp). */
object Llama {
    fun interface Receptor {
        fun onToken(texto: String): Boolean
    }

    @Volatile var disponible: Boolean = false
        private set
    var motivoNoDisponible: String? = null
        private set

    external fun nativeFaltantes(): String
    external fun nativeIniciar()
    external fun nativeSistema(): String
    external fun nativeAbrir(ruta: String, nCtx: Int, nHilos: Int): Long
    external fun nativeAbrirConfig(ruta: String, nCtx: Int, hilos: Int, hilosBatch: Int, nBatch: Int, nUbatch: Int,
                                   kv: String, flashAttn: Int, mlock: Boolean): Long
    external fun nativeHilos(handle: Long, hilos: Int, hilosBatch: Int)
    external fun nativeCancelar(handle: Long)
    external fun nativeCerrar(handle: Long)
    external fun nativeFormatearChat(handle: Long, roles: Array<String>, contenidos: Array<String>, agregarAsistente: Boolean): String
    external fun nativeGenerar(handle: Long, prompt: String, maxTokens: Int, temperatura: Float, topP: Float, topK: Int,
                               semilla: Long, receptor: Receptor): Int
    external fun nativeInfo(handle: Long): String
    /** [carga_ms, prompt_tokens, reusados, prompt_ms, gen_tokens, gen_ms, ttft_ms, ctx_usado, total_ms] */
    external fun nativeMetricas(handle: Long): DoubleArray
    external fun nativeContarTokens(handle: Long, texto: String): Int
    external fun nativeGuardarPrefijo(handle: Long, ruta: String): Boolean
    external fun nativeCargarPrefijo(handle: Long, ruta: String): Int
    external fun nativeAplicarLora(handle: Long, ruta: String, escala: Float): String
    external fun nativeQuitarLora(handle: Long)
    /** Visión (libmtmd): abre el proyector mmproj sobre el modelo abierto. "" = ok. */
    external fun nativeAbrirVision(handle: Long, rutaMmproj: String, hilos: Int): String
    external fun nativeTieneVision(handle: Long): Boolean
    /** [prompt] lleva [nativeMarcadorImagen] donde va la imagen; [rgb] = ancho × alto × 3 bytes. */
    external fun nativeGenerarConImagen(handle: Long, prompt: String, rgb: ByteArray, ancho: Int, alto: Int, maxTokens: Int,
                                        temperatura: Float, topP: Float, topK: Int, semilla: Long, receptor: Receptor): Int
    external fun nativeMarcadorImagen(): String
    /** Carga del modelo: progreso 0..1 (-1 = no se está cargando), cancelar, repack y último error. */
    external fun nativeProgresoCarga(): Float
    external fun nativeCancelarCarga(cancelar: Boolean)
    external fun nativeRepack(si: Boolean)
    external fun nativeUltimoError(): String

    init {
        try {
            System.loadLibrary("rama_llama")
            val faltan = nativeFaltantes()
            if (faltan.isNotEmpty()) {
                motivoNoDisponible = "El procesador de este teléfono no tiene $faltan, y sin eso Rama no puede generar."
            } else {
                nativeIniciar()
                disponible = true
            }
        } catch (e: Throwable) {
            motivoNoDisponible = e.javaClass.simpleName + ": " + e.message
        }
    }
}

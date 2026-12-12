package ar.rama.ai.vision

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import ar.rama.ai.descargas.EstadoDl
import ar.rama.ai.descargas.GestorDescargas
import ar.rama.ai.motor.Edicion
import ar.rama.ai.motor.Fuente
import ar.rama.ai.motor.Llama
import ar.rama.ai.motor.MotorRama
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/**
 * RAMA VISIÓN: mira de verdad las fotos y las páginas de los documentos.
 *
 * Es un modelo multimodal chico (Qwen3.5-2B, Apache 2.0) con su proyector de imágenes
 * (mmproj), que corre en el teléfono con libmtmd de llama.cpp, sin internet. Describe lo
 * que hay en la imagen y transcribe el texto visible; esa descripción queda en el chat y
 * se le pasa al modelo con el que estés hablando (RAMA CODE, ULTRA…), así cualquier
 * modelo puede responder sobre la foto.
 *
 * Se abre sólo cuando hace falta (en el hilo del motor, así no compite con una respuesta)
 * y se suelta a los 90 s sin uso para devolver la memoria.
 */
object VisionRama {
    const val ID_MODELO = "rama-vision"
    const val ID_OJO = "rama-vision-ojo"
    private const val CONTEXTO = 4096
    private const val LADO_MAX = 1024
    private const val TOKENS_FOTO = 700
    private const val TOKENS_PAGINA = 1200

    // Qwen3.5-2B (natively multimodal) · IQ4_XS · 1.17 GB
    @JvmField val MODELO = Edicion(ID_MODELO, "RAMA VISIÓN", "2 B", 1172996352L, 4,
        "Modelo de visión: mira fotos y documentos.",
        listOf(Fuente("unsloth/Qwen3.5-2B-GGUF", "Qwen3.5-2B-IQ4_XS.gguf"),
            Fuente("bartowski/Qwen_Qwen3.5-2B-GGUF", "Qwen_Qwen3.5-2B-IQ4_XS.gguf")),
        "IQ4_XS", 0L, listOf("Q4_0", "Q4_K_M"), emptyList())

    // Proyector de imágenes (mmproj) del mismo modelo · F16 · 668 MB
    @JvmField val OJO = Edicion(ID_OJO, "RAMA VISIÓN (proyector de imágenes)", "", 668227264L, 4,
        "Proyector de imágenes de RAMA VISIÓN.",
        listOf(Fuente("unsloth/Qwen3.5-2B-GGUF", "mmproj-F16.gguf"),
            Fuente("bartowski/Qwen_Qwen3.5-2B-GGUF", "mmproj-Qwen_Qwen3.5-2B-f16.gguf")),
        "F16", 0L, emptyList(), emptyList())

    @JvmStatic fun bytesTotales(): Long = MODELO.bytesAproximados + OJO.bytesAproximados

    @JvmStatic fun esArchivoDeVision(nombre: String): Boolean = nombre.startsWith(ID_MODELO)

    @JvmStatic fun archivoModelo(ctx: Context) = File(GestorDescargas.carpeta(ctx), MODELO.archivoLocal)
    @JvmStatic fun archivoOjo(ctx: Context) = File(GestorDescargas.carpeta(ctx), OJO.archivoLocal)

    @JvmStatic
    fun instalada(ctx: Context): Boolean = archivoModelo(ctx).let { it.isFile && it.length() > 100_000_000 } &&
        archivoOjo(ctx).let { it.isFile && it.length() > 50_000_000 } && !descargando(ctx)

    @JvmStatic
    fun descargando(ctx: Context): Boolean = listOf(ID_MODELO, ID_OJO).any { id ->
        GestorDescargas.obtener(ctx, id)?.estado?.let { it != EstadoDl.COMPLETADA && it != EstadoDl.CANCELADA && it != EstadoDl.ERROR } == true
    }

    /** Texto de estado para la interfaz (null = nada en curso). */
    @JvmStatic
    fun estado(ctx: Context): String? {
        val ds = listOf(ID_MODELO, ID_OJO).mapNotNull { GestorDescargas.obtener(ctx, it) }
        if (ds.isEmpty()) return null
        ds.firstOrNull { it.estado == EstadoDl.ERROR }?.let { return "No se pudo bajar: ${it.error ?: "error"}" }
        if (!descargando(ctx)) return null
        val bajados = ds.sumOf { if (it.estado == EstadoDl.COMPLETADA) it.total.coerceAtLeast(0) else it.bajados }
        val pct = (bajados * 100 / bytesTotales().coerceAtLeast(1)).coerceIn(0, 100)
        val espera = ds.firstOrNull { it.estado == EstadoDl.ESPERANDO_WIFI || it.estado == EstadoDl.ESPERANDO_RED }
        return "Bajando RAMA VISIÓN: $pct% (${GestorDescargas.legible(bajados)} de ${GestorDescargas.legible(bytesTotales())})" +
            (if (espera != null) " · ${espera.estado.etiqueta.lowercase()}" else "")
    }

    /** Encola las dos piezas. Devuelve null si salió bien o el motivo. */
    @JvmStatic
    fun descargar(ctx: Context): String? {
        val faltan = bytesTotales() - (if (archivoModelo(ctx).exists()) archivoModelo(ctx).length() else 0) -
            (if (archivoOjo(ctx).exists()) archivoOjo(ctx).length() else 0)
        if (GestorDescargas.espacioLibre(ctx) < faltan + 200L * 1024 * 1024)
            return "no hay espacio: hacen falta ${GestorDescargas.legible(faltan)} libres"
        var ok = true
        if (!archivoModelo(ctx).exists()) ok = GestorDescargas.encolar(ctx, MODELO, null) && ok
        if (!archivoOjo(ctx).exists()) ok = GestorDescargas.encolar(ctx, OJO, null) && ok
        return if (ok) null else "el gestor de descargas no aceptó el pedido"
    }

    @JvmStatic
    fun borrar(ctx: Context) {
        soltar()
        GestorDescargas.eliminar(ctx, ID_MODELO, archivoModelo(ctx))
        GestorDescargas.eliminar(ctx, ID_OJO, archivoOjo(ctx))
    }

    // ------------------------------------------------------------ motor de visión

    private val reloj = Executors.newSingleThreadScheduledExecutor { r -> Thread(r, "rama-vision-reloj").apply { isDaemon = true } }
    private var handle = 0L
    private var cierre: ScheduledFuture<*>? = null

    @Synchronized
    private fun abrir(ctx: Context): String? {
        cierre?.cancel(false); cierre = null
        if (handle != 0L) return null
        if (!Llama.disponible) return Llama.motivoNoDisponible ?: "el motor nativo no está disponible"
        val hilos = MotorRama.hilosRecomendados()
        val h = Llama.nativeAbrirConfig(archivoModelo(ctx).absolutePath, CONTEXTO, hilos, hilos, 512, 512, "q8_0", -1, false)
        if (h == 0L) return "no pude abrir el modelo de visión (¿falta memoria?)"
        val r = Llama.nativeAbrirVision(h, archivoOjo(ctx).absolutePath, hilos)
        if (r.isNotEmpty()) { Llama.nativeCerrar(h); return r }
        handle = h
        return null
    }

    @Synchronized
    private fun programarCierre() {
        cierre?.cancel(false)
        cierre = reloj.schedule({ soltar() }, 90, TimeUnit.SECONDS)
    }

    /** Libera el modelo de visión (memoria). */
    @JvmStatic
    @Synchronized
    fun soltar() {
        cierre?.cancel(false); cierre = null
        if (handle != 0L) { Llama.nativeCerrar(handle); handle = 0L }
    }

    @JvmStatic fun cancelar() { val h = handle; if (h != 0L) Llama.nativeCancelar(h) }

    class Resultado(val texto: String?, val error: String?)

    /**
     * Mira [imagen] y responde. [pagina] = es una página de documento (se transcribe el
     * texto). Con [pedido] responde sólo esa pregunta sobre la imagen (sin describirla
     * entera ni dar datos del archivo); sin pedido, cuenta lo que se ve.
     * Va sólo la pregunta, sin la charla previa: probado con el modelo real, la charla hace que
     * repita la respuesta anterior en vez de mirar. [alTexto] recibe el texto acumulado mientras se escribe.
     */
    @JvmStatic
    fun mirar(ctx: Context, imagen: Bitmap, pagina: Boolean, pedido: String?, alTexto: (String) -> Unit, sigue: () -> Boolean): Resultado {
        synchronized(this) {
            abrir(ctx)?.let { return Resultado(null, it) }
            try {
                val b = escalar(imagen, LADO_MAX)
                val rgb = aRgb(b)
                val marcador = Llama.nativeMarcadorImagen()
                val prompt = armarPrompt(marcador, pagina, pedido)
                val sb = StringBuilder()
                val pregunta = !pagina && !pedido.isNullOrBlank()
                val n = Llama.nativeGenerarConImagen(handle, prompt, rgb, b.width, b.height, if (pagina) TOKENS_PAGINA else TOKENS_FOTO,
                    if (pregunta) 0.1f else 0.3f, 0.9f, 20, System.nanoTime() and 0xFFFFFFFFL) { t ->
                    sb.append(t)
                    alTexto(sb.toString())
                    sigue()
                }
                if (b !== imagen) b.recycle()
                return when {
                    n == -2 -> Resultado(null, "no pude leer la imagen")
                    n < 0 -> Resultado(null, "el modelo de visión falló al procesar la imagen")
                    sb.isBlank() -> Resultado(null, if (sigue()) "no supe qué decir de la imagen" else "cancelado")
                    else -> Resultado(sb.toString().trim(), null)
                }
            } finally {
                programarCierre()
            }
        }
    }

    /** El prompt de visión (Qwen, sin razonar). Separado para poder probarlo. */
    @JvmStatic
    fun armarPrompt(marcador: String, pagina: Boolean, pedido: String?): String {
        val p = pedido?.trim()?.takeIf { it.isNotEmpty() }
        val sistema: String
        val usuario: String
        if (pagina) {
            sistema = "Sos RAMA VISIÓN. Leés páginas de documentos y transcribís su texto con precisión, en español."
            usuario = "Es una página de un documento. Transcribí todo el texto tal cual aparece, en orden, respetando títulos, listas y tablas. " +
                "Si hay gráficos o fotos, describilos en una línea."
        } else if (p == null) {
            sistema = "Sos RAMA VISIÓN. Mirás imágenes y contás con precisión lo que hay, en español. " +
                "No inventes nada que no se vea; si algo no se distingue, decilo. No digas quién es una persona por su cara."
            usuario = "Decime qué hay en esta imagen: qué se ve, dónde parece ser y qué está pasando. Nombrá lo importante y transcribí " +
                "el texto que se pueda leer (carteles, pantallas, papeles, etiquetas). Sé concreto."
        } else {
            // Probado con el modelo real: la instrucción corta después de la pregunta es lo que
            // más evita que describa todo o invente (precios, horarios) lo que no se ve.
            sistema = "Sos RAMA VISIÓN. Contestás en español preguntas sobre la imagen que te mandan, mirando con atención. " +
                "No inventes: si la imagen no muestra la respuesta, decilo. No digas quién es una persona por su cara."
            usuario = p +
                "\n\n(Contestá sólo eso, directo, según lo que se ve en la imagen. Si no se ve, decí que en la imagen no aparece. " +
                "No hables de la cámara ni del archivo.)"
        }
        return "<|im_start|>system\n$sistema<|im_end|>\n<|im_start|>user\n$marcador\n$usuario<|im_end|>\n" +
            "<|im_start|>assistant\n<think>\n\n</think>\n\n"
    }

    // ------------------------------------------------------------ imágenes

    /** Decodifica la imagen a lo sumo a [LADO_MAX] px y la endereza según su EXIF. */
    @JvmStatic
    fun cargarImagen(ctx: Context, uri: Uri): Bitmap? = try {
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        ctx.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, o) }
        var escala = 1
        while (maxOf(o.outWidth, o.outHeight) / (escala * 2) >= LADO_MAX) escala *= 2
        val b = ctx.contentResolver.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = escala; inPreferredConfig = Bitmap.Config.ARGB_8888 })
        }
        if (b == null) null else {
            val giro = try {
                ctx.contentResolver.openInputStream(uri)?.use {
                    when (android.media.ExifInterface(it).getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, 1)) {
                        6 -> 90f; 3 -> 180f; 8 -> 270f; else -> 0f
                    }
                } ?: 0f
            } catch (e: Exception) { 0f }
            if (giro == 0f) b else Bitmap.createBitmap(b, 0, 0, b.width, b.height, Matrix().apply { postRotate(giro) }, true).also { if (it !== b) b.recycle() }
        }
    } catch (e: Throwable) { null }

    /** Dibuja hasta [maximo] páginas de un PDF (fondo blanco) para leerlas con visión. */
    @JvmStatic
    fun paginasPdf(ctx: Context, uri: Uri, maximo: Int): List<Bitmap> {
        val salida = ArrayList<Bitmap>()
        try {
            ctx.contentResolver.openFileDescriptor(uri, "r")?.use { fd ->
                PdfRenderer(fd).use { r ->
                    for (i in 0 until minOf(maximo, r.pageCount)) {
                        r.openPage(i).use { p ->
                            val esc = LADO_MAX.toFloat() / maxOf(p.width, p.height)
                            val b = Bitmap.createBitmap(maxOf(1, (p.width * esc).toInt()), maxOf(1, (p.height * esc).toInt()), Bitmap.Config.ARGB_8888)
                            b.eraseColor(Color.WHITE)
                            p.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                            salida.add(b)
                        }
                    }
                }
            }
        } catch (e: Throwable) {
        }
        return salida
    }

    private fun escalar(b: Bitmap, lado: Int): Bitmap {
        val mayor = maxOf(b.width, b.height)
        if (mayor <= lado && b.config == Bitmap.Config.ARGB_8888) return b
        val e = minOf(1f, lado.toFloat() / mayor)
        val w = maxOf(1, (b.width * e).toInt()); val h = maxOf(1, (b.height * e).toInt())
        val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        Canvas(out).apply { drawColor(Color.WHITE); drawBitmap(Bitmap.createScaledBitmap(b, w, h, true), 0f, 0f, null) }
        return out
    }

    private fun aRgb(b: Bitmap): ByteArray {
        val px = IntArray(b.width * b.height)
        b.getPixels(px, 0, b.width, 0, 0, b.width, b.height)
        val out = ByteArray(px.size * 3)
        var j = 0
        for (p in px) {
            // Las transparencias se mezclan sobre blanco (capturas, logos PNG).
            val a = (p ushr 24) and 0xFF
            fun canal(c: Int) = (c * a + 255 * (255 - a)) / 255
            out[j++] = canal((p shr 16) and 0xFF).toByte()
            out[j++] = canal((p shr 8) and 0xFF).toByte()
            out[j++] = canal(p and 0xFF).toByte()
        }
        return out
    }
}

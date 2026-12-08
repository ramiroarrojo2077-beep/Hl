package ar.rama.ai.descargas

import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Handler
import android.os.Looper
import ar.rama.ai.motor.Catalogo
import ar.rama.ai.motor.Descargador
import ar.rama.ai.motor.Edicion
import ar.rama.ai.motor.Gguf
import ar.rama.ai.nucleo.BaseRama
import ar.rama.ai.nucleo.EstadoTarea
import ar.rama.ai.nucleo.GestorTareas
import ar.rama.ai.nucleo.TipoTarea
import org.json.JSONArray
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList

enum class EstadoDl(val etiqueta: String, val activa: Boolean) {
    EN_COLA("En cola", true),
    DESCARGANDO("Descargando", true),
    PAUSADA("Pausada", true),
    ESPERANDO_WIFI("Esperando Wi-Fi", true),
    ESPERANDO_RED("Esperando conexión", true),
    VERIFICANDO("Verificando integridad", true),
    COMPLETADA("Completada", false),
    ERROR("Error", false),
    CANCELADA("Cancelada", false);

    companion object { fun de(s: String?) = entries.firstOrNull { it.name == s } ?: ERROR }
}

data class Descarga(
    val id: String, val nombre: String, val fuentes: List<String>, val archivo: File, val total: Long, val bajados: Long,
    val sha256: String?, val estado: EstadoDl, val error: String?, val soloWifi: Boolean, val orden: Int,
    val creada: Long, val actualizada: Long, val tarea: Long?,
) {
    val parte: File get() = File(archivo.path + ".part")
    val progreso: Double get() = if (total > 0) bajados.toDouble() / total else -1.0
}

data class Ritmo(val bytesPorSegundo: Double, val segundosRestantes: Long)

/**
 * Descargas de modelos propias (reemplaza al DownloadManager del sistema, que no
 * permite pausar, no verifica integridad y no sabe esperar al Wi-Fi):
 * - reanudables con HTTP Range sobre un archivo ".part";
 * - cola persistente en SQLite (una descarga a la vez, en orden);
 * - verificación SHA-256 contra el hash que publica Hugging Face;
 * - pausar / reanudar / cancelar / eliminar; opción "sólo con Wi-Fi" (red no medida);
 * - el archivo anterior NO se borra hasta que el nuevo esté completo y verificado
 *   (ver [GestorModelos]).
 * El trabajo pesado lo hace [ServicioDescargas] (servicio en primer plano).
 */
object GestorDescargas {
    private const val BUFFER = 256 * 1024
    private const val MARGEN_ESPACIO = 64L * 1024 * 1024
    private val ritmos = ConcurrentHashMap<String, Ritmo>()
    private val pedidosPausa = ConcurrentHashMap.newKeySet<String>()
    private val pedidosCancelar = ConcurrentHashMap.newKeySet<String>()
    private val oyentes = CopyOnWriteArrayList<Runnable>()
    private val principal by lazy { Handler(Looper.getMainLooper()) }
    @Volatile private var avisoPendiente = false
    @Volatile private var base: BaseRama? = null
    @Volatile var actual: String? = null
        private set

    private fun db(ctx: Context) = (base ?: BaseRama.de(ctx).also { base = it }).writableDatabase

    @JvmStatic fun carpeta(ctx: Context): File = (ctx.getExternalFilesDir("modelos") ?: File(ctx.filesDir, "modelos")).apply { mkdirs() }
    @JvmStatic fun soloWifiPorDefecto(ctx: Context) = ctx.getSharedPreferences("rama", 0).getBoolean("descargas-solo-wifi", false)
    @JvmStatic fun ajustarSoloWifi(ctx: Context, v: Boolean) { ctx.getSharedPreferences("rama", 0).edit().putBoolean("descargas-solo-wifi", v).apply() }
    @JvmStatic fun espacioLibre(ctx: Context): Long = carpeta(ctx).usableSpace
    @JvmStatic fun ritmo(id: String): Ritmo? = ritmos[id]

    // ---- API pública

    /**
     * Encola [edicion] (ya con la variante elegida). [urlPreferida] va primero si
     * se resolvió antes. Si había un ".part" de la misma fuente se reanuda.
     */
    @JvmStatic
    @JvmOverloads
    fun encolar(ctx: Context, edicion: Edicion, urlPreferida: String?, soloWifi: Boolean = soloWifiPorDefecto(ctx)): Boolean {
        val fuentes = (listOfNotNull(urlPreferida) + edicion.fuentes.map { Descargador.INSTANCE.urlDeArchivo(it.repositorio, it.archivo) }).distinct()
        if (fuentes.isEmpty()) return false
        val archivo = File(carpeta(ctx), edicion.archivoLocal)
        val previa = obtener(ctx, edicion.id)
        val parte = File(archivo.path + ".part")
        val mismaFuente = previa == null || previa.fuentes.firstOrNull()?.let { Integridad.clave(it) } == Integridad.clave(fuentes.first())
        if (!mismaFuente && parte.exists()) parte.delete()
        previa?.tarea?.let { GestorTareas.terminar(it, EstadoTarea.CANCELADA) }
        val orden = (lista(ctx).maxOfOrNull { it.orden } ?: 0) + 1
        val tarea = GestorTareas.crear(TipoTarea.DESCARGA, edicion.nombre, null, edicion.nombre, true, edicion.id) { cancelar(ctx, edicion.id) }
        val cv = ContentValues()
        cv.put("id", edicion.id); cv.put("nombre", edicion.nombre); cv.put("fuentes", JSONArray(fuentes).toString())
        cv.put("archivo", archivo.absolutePath); cv.put("total", if (previa != null && mismaFuente) previa.total else edicion.bytesAproximados)
        cv.put("bajados", if (parte.exists()) parte.length() else 0L); cv.putNull("sha256")
        cv.put("estado", EstadoDl.EN_COLA.name); cv.putNull("error"); cv.put("solo_wifi", if (soloWifi) 1 else 0)
        cv.put("orden", orden); cv.put("creada", System.currentTimeMillis()); cv.put("actualizada", System.currentTimeMillis())
        cv.put("tarea", tarea)
        db(ctx).insertWithOnConflict("descargas", null, cv, android.database.sqlite.SQLiteDatabase.CONFLICT_REPLACE)
        pedidosPausa.remove(edicion.id); pedidosCancelar.remove(edicion.id)
        avisar()
        ServicioDescargas.iniciar(ctx)
        return true
    }

    @JvmStatic
    fun pausar(ctx: Context, id: String) {
        val d = obtener(ctx, id) ?: return
        if (!d.estado.activa) return
        if (actual == id) pedidosPausa.add(id) else cambiarEstado(ctx, id, EstadoDl.PAUSADA, null)
        d.tarea?.let { GestorTareas.pausar(it, "Pausada por vos") }
        avisar()
    }

    @JvmStatic
    fun reanudar(ctx: Context, id: String) {
        val d = obtener(ctx, id) ?: return
        if (d.estado == EstadoDl.COMPLETADA) return
        pedidosPausa.remove(id); pedidosCancelar.remove(id)
        val cv = ContentValues(); cv.put("estado", EstadoDl.EN_COLA.name); cv.putNull("error")
        cv.put("bajados", if (d.parte.exists()) d.parte.length() else 0L); cv.put("actualizada", System.currentTimeMillis())
        var tarea = d.tarea
        if (tarea == null || GestorTareas.obtener(tarea)?.estado?.activa != true) {
            tarea = GestorTareas.crear(TipoTarea.DESCARGA, d.nombre, null, d.nombre, true, id) { cancelar(ctx, id) }
            cv.put("tarea", tarea)
        } else GestorTareas.reanudar(tarea, "En cola")
        db(ctx).update("descargas", cv, "id = ?", arrayOf(id))
        avisar()
        ServicioDescargas.iniciar(ctx)
    }

    /** Cancela y borra lo descargado parcialmente. El modelo instalado (si había) queda intacto. */
    @JvmStatic
    fun cancelar(ctx: Context, id: String) {
        val d = obtener(ctx, id) ?: return
        if (actual == id) { pedidosCancelar.add(id); return }
        d.parte.delete()
        cambiarEstado(ctx, id, EstadoDl.CANCELADA, null)
        d.tarea?.let { GestorTareas.terminar(it, EstadoTarea.CANCELADA) }
        avisar()
    }

    /** Elimina el modelo descargado del teléfono (y su registro). */
    @JvmStatic
    fun eliminar(ctx: Context, id: String, archivo: File?) {
        cancelar(ctx, id)
        archivo?.delete()
        archivo?.let { File(it.path + ".anterior").delete(); File(it.path + ".part").delete() }
        db(ctx).delete("descargas", "id = ?", arrayOf(id))
        avisar()
    }

    @JvmStatic
    fun lista(ctx: Context): List<Descarga> {
        val salida = ArrayList<Descarga>()
        db(ctx).query("descargas", null, null, null, null, null, "orden ASC").use { c -> while (c.moveToNext()) salida.add(leer(c)) }
        return salida
    }

    @JvmStatic
    fun obtener(ctx: Context, id: String): Descarga? =
        db(ctx).query("descargas", null, "id = ?", arrayOf(id), null, null, null).use { c -> if (c.moveToNext()) leer(c) else null }

    /** Al abrir la app: retoma lo que quedó en curso (por ejemplo, si Android mató el proceso). */
    @JvmStatic
    fun reanudarPendientes(ctx: Context) {
        val pendientes = lista(ctx).filter { it.estado in setOf(EstadoDl.EN_COLA, EstadoDl.DESCARGANDO, EstadoDl.VERIFICANDO, EstadoDl.ESPERANDO_RED, EstadoDl.ESPERANDO_WIFI) }
        if (pendientes.isEmpty() || actual != null) return
        for (d in pendientes) if (d.estado == EstadoDl.DESCARGANDO || d.estado == EstadoDl.VERIFICANDO) cambiarEstado(ctx, d.id, EstadoDl.EN_COLA, null)
        ServicioDescargas.iniciar(ctx)
    }

    @JvmStatic fun agregarOyente(r: Runnable) { oyentes.add(r) }
    @JvmStatic fun quitarOyente(r: Runnable) { oyentes.remove(r) }

    private fun avisar() {
        if (oyentes.isEmpty() || avisoPendiente) return
        avisoPendiente = true
        principal.postDelayed({ avisoPendiente = false; oyentes.forEach { try { it.run() } catch (e: Exception) { } } }, 250)
    }

    private fun leer(c: Cursor): Descarga {
        fun s(n: String): String? = c.getColumnIndex(n).let { if (it < 0 || c.isNull(it)) null else c.getString(it) }
        fun l(n: String): Long = c.getColumnIndex(n).let { if (it < 0 || c.isNull(it)) 0L else c.getLong(it) }
        val fuentes = try { JSONArray(s("fuentes") ?: "[]").let { a -> (0 until a.length()).map { a.getString(it) } } } catch (e: Exception) { emptyList() }
        val tarea = c.getColumnIndex("tarea").let { if (it < 0 || c.isNull(it)) null else c.getLong(it) }
        return Descarga(s("id") ?: "", s("nombre") ?: "", fuentes, File(s("archivo") ?: ""), l("total"), l("bajados"), s("sha256"),
            EstadoDl.de(s("estado")), s("error"), l("solo_wifi") != 0L, l("orden").toInt(), l("creada"), l("actualizada"), tarea)
    }

    private fun cambiarEstado(ctx: Context, id: String, estado: EstadoDl, error: String?, extra: ContentValues? = null) {
        val cv = extra ?: ContentValues()
        cv.put("estado", estado.name); cv.put("error", error); cv.put("actualizada", System.currentTimeMillis())
        db(ctx).update("descargas", cv, "id = ?", arrayOf(id))
        avisar()
    }

    // ---- Red

    @JvmStatic
    fun hayRed(ctx: Context): Boolean = capacidades(ctx)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true

    /** "Sólo con Wi-Fi" = red no medida (Wi-Fi o Ethernet sin límite de datos). */
    @JvmStatic
    fun redSinLimite(ctx: Context): Boolean = capacidades(ctx)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED) == true

    private fun capacidades(ctx: Context): NetworkCapabilities? {
        val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val n = cm.activeNetwork ?: return null
        return cm.getNetworkCapabilities(n)
    }

    fun puedeEmpezar(ctx: Context, d: Descarga): EstadoDl? = when {
        !hayRed(ctx) -> EstadoDl.ESPERANDO_RED
        d.soloWifi && !redSinLimite(ctx) -> EstadoDl.ESPERANDO_WIFI
        else -> null
    }

    /** Próxima descarga a ejecutar, o null. Las que esperan red se reintentan si ya hay. */
    fun siguiente(ctx: Context): Descarga? = lista(ctx).firstOrNull {
        it.estado == EstadoDl.EN_COLA ||
            ((it.estado == EstadoDl.ESPERANDO_RED || it.estado == EstadoDl.ESPERANDO_WIFI) && puedeEmpezar(ctx, it) == null)
    }

    fun hayEsperando(ctx: Context): Boolean = lista(ctx).any { it.estado == EstadoDl.ESPERANDO_RED || it.estado == EstadoDl.ESPERANDO_WIFI }

    // ---- Ejecución (hilo del servicio)

    class Resuelto(val url: String, val total: Long, val sha256: String?)

    /** Sigue redirecciones a mano para leer el hash que Hugging Face publica en la primera respuesta. */
    fun resolver(url: String): Resuelto? {
        var actualUrl = url
        var sha: String? = null
        var tam = -1L
        repeat(8) {
            val con = (URL(actualUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false; requestMethod = "HEAD"; connectTimeout = 15000; readTimeout = 20000
                setRequestProperty("User-Agent", "RamaAI/4.2")
            }
            try {
                val codigo = con.responseCode
                con.getHeaderField("X-Linked-Etag")?.trim('"', ' ')?.takeIf { it.matches(Regex("[0-9a-f]{64}")) }?.let { sha = it }
                con.getHeaderField("X-Linked-Size")?.toLongOrNull()?.let { tam = it }
                if (codigo in 300..399) {
                    val loc = con.getHeaderField("Location") ?: return null
                    actualUrl = URL(URL(actualUrl), loc).toString()
                } else if (codigo in 200..299) {
                    val largo = con.contentLengthLong
                    return Resuelto(actualUrl, if (tam > 0) tam else largo, sha)
                } else return null
            } finally {
                con.disconnect()
            }
        }
        return null
    }

    /**
     * Descarga [d] hasta terminarla, pausarla o fallar. [alProgreso] recibe
     * (bajados, total, bytes/s). Devuelve el estado final.
     */
    fun ejecutar(ctx: Context, d0: Descarga, alProgreso: (Long, Long, Double) -> Unit): EstadoDl {
        var d = d0
        puedeEmpezar(ctx, d)?.let { cambiarEstado(ctx, d.id, it, null); d.tarea?.let { t -> GestorTareas.pausar(t, it.etiqueta) }; return it }
        actual = d.id
        try {
            d.tarea?.let { GestorTareas.empezar(it, "Conectando…") }
            cambiarEstado(ctx, d.id, EstadoDl.DESCARGANDO, null)
            var resuelto: Resuelto? = null
            var fuenteUsada = ""
            val intentos = ArrayList<String>()
            for (f in d.fuentes) {
                try { resuelto = resolver(f) } catch (e: IOException) { intentos.add("${Integridad.clave(f) ?: f}: ${e.message}") }
                if (resuelto != null) { fuenteUsada = f; break } else intentos.add("${Integridad.clave(f) ?: f}: no disponible")
            }
            val r = resuelto ?: return fallar(ctx, d, if (!hayRed(ctx)) null else "No encontré el archivo en ninguna fuente.\n" + intentos.take(4).joinToString("\n"), EstadoDl.ESPERANDO_RED.takeIf { !hayRed(ctx) })
            // Si la fuente cambió respecto del .part, se empieza de cero.
            if (d.fuentes.first() != fuenteUsada && d.parte.exists() && d.parte.length() > 0 && d.total > 0 && d.total != r.total) d.parte.delete()
            val esperado = Integridad.esperado(fuenteUsada)?.takeIf { it.bytes == r.total }
            val sha = r.sha256 ?: esperado?.sha256
            val total = if (r.total > 0) r.total else d.total
            val faltan = total - (if (d.parte.exists()) d.parte.length() else 0L)
            if (faltan + MARGEN_ESPACIO > espacioLibre(ctx)) {
                return fallar(ctx, d, "No hay espacio: faltan ${legible(faltan + MARGEN_ESPACIO - espacioLibre(ctx))} libres en el teléfono.", null)
            }
            val cv = ContentValues(); cv.put("total", total); cv.put("sha256", sha); cv.put("url", r.url)
            db(ctx).update("descargas", cv, "id = ?", arrayOf(d.id))
            d = d.copy(total = total, sha256 = sha)
            val estado = transferir(ctx, d, r.url, alProgreso)
            if (estado != EstadoDl.VERIFICANDO) return estado
            return verificarEInstalar(ctx, d, alProgreso)
        } catch (e: IOException) {
            // Corte de red u otro error de E/S: queda para reintentar cuando vuelva la conexión.
            val espera = if (!hayRed(ctx)) EstadoDl.ESPERANDO_RED else if (d.soloWifi && !redSinLimite(ctx)) EstadoDl.ESPERANDO_WIFI else null
            return if (espera != null) {
                cambiarEstado(ctx, d.id, espera, null, ContentValues().apply { put("bajados", d.parte.length()) })
                d.tarea?.let { GestorTareas.pausar(it, espera.etiqueta) }
                espera
            } else fallar(ctx, d, "Se cortó la transferencia: ${e.message ?: e.javaClass.simpleName}. Podés reanudarla.", null)
        } finally {
            actual = null
            ritmos.remove(d.id)
            pedidosPausa.remove(d.id)
            pedidosCancelar.remove(d.id)
            avisar()
        }
    }

    private fun transferir(ctx: Context, d: Descarga, url: String, alProgreso: (Long, Long, Double) -> Unit): EstadoDl {
        var desde = if (d.parte.exists()) d.parte.length() else 0L
        if (d.total > 0 && desde > d.total) { d.parte.delete(); desde = 0 }
        if (d.total > 0 && desde == d.total) return EstadoDl.VERIFICANDO
        val con = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 20000; readTimeout = 30000
            setRequestProperty("User-Agent", "RamaAI/4.2")
            if (desde > 0) setRequestProperty("Range", "bytes=$desde-")
        }
        try {
            val codigo = con.responseCode
            if (codigo == 416 && d.total > 0 && desde >= d.total) return EstadoDl.VERIFICANDO
            if (codigo != 200 && codigo != 206) throw IOException("el servidor respondió $codigo")
            if (desde > 0 && codigo == 200) { desde = 0 }  // el servidor no reanuda: se empieza de nuevo
            var bajados = desde
            var ventanaBytes = 0L
            var ventanaInicio = System.nanoTime()
            var ultimaPersistencia = 0L
            var velocidad = 0.0
            FileOutputStream(d.parte, desde > 0).use { salida ->
                con.inputStream.use { entrada ->
                    val buf = ByteArray(BUFFER)
                    var desdeChequeoRed = 0L
                    while (true) {
                        if (d.id in pedidosCancelar) {
                            salida.close(); d.parte.delete()
                            cambiarEstado(ctx, d.id, EstadoDl.CANCELADA, null)
                            d.tarea?.let { GestorTareas.terminar(it, EstadoTarea.CANCELADA) }
                            return EstadoDl.CANCELADA
                        }
                        if (d.id in pedidosPausa) {
                            salida.flush()
                            cambiarEstado(ctx, d.id, EstadoDl.PAUSADA, null, ContentValues().apply { put("bajados", bajados) })
                            return EstadoDl.PAUSADA
                        }
                        val n = entrada.read(buf)
                        if (n < 0) break
                        salida.write(buf, 0, n)
                        bajados += n; ventanaBytes += n; desdeChequeoRed += n
                        val ahora = System.nanoTime()
                        val dt = (ahora - ventanaInicio) / 1e9
                        if (dt >= 1.0) {
                            val inst = ventanaBytes / dt
                            velocidad = if (velocidad == 0.0) inst else velocidad * 0.7 + inst * 0.3
                            ventanaBytes = 0; ventanaInicio = ahora
                            val resta = if (velocidad > 0 && d.total > 0) ((d.total - bajados) / velocidad).toLong() else -1L
                            ritmos[d.id] = Ritmo(velocidad, resta)
                            alProgreso(bajados, d.total, velocidad)
                            avisar()
                        }
                        if (desdeChequeoRed > 8L * 1024 * 1024) {
                            desdeChequeoRed = 0
                            if (d.soloWifi && !redSinLimite(ctx)) throw IOException("se perdió el Wi-Fi")
                        }
                        val ms = System.currentTimeMillis()
                        if (ms - ultimaPersistencia > 2000) {
                            ultimaPersistencia = ms
                            db(ctx).update("descargas", ContentValues().apply { put("bajados", bajados); put("actualizada", ms) }, "id = ?", arrayOf(d.id))
                            d.tarea?.let { GestorTareas.progreso(it, if (d.total > 0) bajados.toDouble() / d.total else -1.0,
                                "${legible(bajados)} de ${legible(d.total)} · ${legible(velocidad.toLong())}/s") }
                        }
                    }
                }
            }
            db(ctx).update("descargas", ContentValues().apply { put("bajados", bajados) }, "id = ?", arrayOf(d.id))
            if (d.total > 0 && bajados < d.total) throw IOException("la conexión terminó antes de tiempo (${legible(bajados)} de ${legible(d.total)})")
            return EstadoDl.VERIFICANDO
        } finally {
            con.disconnect()
        }
    }

    private fun verificarEInstalar(ctx: Context, d: Descarga, alProgreso: (Long, Long, Double) -> Unit): EstadoDl {
        cambiarEstado(ctx, d.id, EstadoDl.VERIFICANDO, null)
        d.tarea?.let { GestorTareas.progreso(it, 1.0, "Verificando integridad…", null, true) }
        val parte = d.parte
        if (d.total > 0 && parte.length() != d.total) {
            parte.delete()
            return fallar(ctx, d, "El tamaño no coincide (${legible(parte.length())} de ${legible(d.total)}). Lo borré; reintentá.", null)
        }
        val detalle: String
        if (d.sha256 != null) {
            val md = MessageDigest.getInstance("SHA-256")
            val buf = ByteArray(1 shl 20)
            var leidos = 0L
            var ultimo = 0L
            parte.inputStream().use { i ->
                while (true) {
                    if (d.id in pedidosCancelar) return EstadoDl.CANCELADA.also { cambiarEstado(ctx, d.id, it, null) }
                    val n = i.read(buf); if (n < 0) break
                    md.update(buf, 0, n); leidos += n
                    val ms = System.currentTimeMillis()
                    if (ms - ultimo > 1000) { ultimo = ms; alProgreso(leidos, parte.length(), -1.0) }
                }
            }
            val hex = md.digest().joinToString("") { "%02x".format(it) }
            if (!hex.equals(d.sha256, ignoreCase = true)) {
                parte.delete()
                return fallar(ctx, d, "La verificación SHA-256 falló: el archivo llegó dañado. Lo borré; tocá Reintentar.", null)
            }
            detalle = "SHA-256 verificado (${d.sha256.take(12)}…)"
        } else {
            detalle = "el servidor no publicó hash: verificado por tamaño y cabecera GGUF"
        }
        // El proyector de imágenes de RAMA VISIÓN es un GGUF "clip" (no un modelo de lenguaje): basta la cabecera.
        val valido = if (ar.rama.ai.vision.VisionRama.esArchivoDeVision(d.archivo.name)) ar.rama.ai.motor.Descargador.INSTANCE.esGguf(parte)
            else Gguf.leer(parte) != null
        if (!valido) {
            parte.delete()
            return fallar(ctx, d, "El archivo no es un modelo GGUF válido. Lo borré.", null)
        }
        GestorModelos.instalar(parte, d.archivo)
        cambiarEstado(ctx, d.id, EstadoDl.COMPLETADA, null, ContentValues().apply { put("bajados", d.archivo.length()) })
        d.tarea?.let { GestorTareas.terminar(it, EstadoTarea.COMPLETADA, "${legible(d.archivo.length())} · $detalle", null, 1.0) }
        ar.rama.ai.Avisos.INSTANCE.aviso(ctx, ar.rama.ai.Avisos.ID_TAREA + (d.id.hashCode() and 0xff), "${d.nombre} descargado",
            "Listo para usar · $detalle.", "modelos")
        return EstadoDl.COMPLETADA
    }

    private fun fallar(ctx: Context, d: Descarga, motivo: String?, espera: EstadoDl?): EstadoDl {
        if (espera != null) {
            cambiarEstado(ctx, d.id, espera, null)
            d.tarea?.let { GestorTareas.pausar(it, espera.etiqueta) }
            return espera
        }
        cambiarEstado(ctx, d.id, EstadoDl.ERROR, motivo)
        d.tarea?.let { GestorTareas.terminar(it, EstadoTarea.ERROR, null, motivo) }
        ar.rama.ai.Avisos.INSTANCE.aviso(ctx, ar.rama.ai.Avisos.ID_TAREA + (d.id.hashCode() and 0xff), "No se pudo descargar ${d.nombre}",
            motivo ?: "error desconocido", "descargas")
        return EstadoDl.ERROR
    }

    private val ES = java.util.Locale("es", "AR")
    @JvmStatic
    fun legible(b: Long): String = when {
        b < 0 -> "?"
        b >= 1_000_000_000L -> String.format(ES, "%.2f GB", b / 1e9)
        b >= 1_000_000L -> String.format(ES, "%.1f MB", b / 1e6)
        b >= 1_000L -> String.format(ES, "%.0f KB", b / 1e3)
        else -> "$b B"
    }

    @JvmStatic
    fun tiempo(seg: Long): String = when {
        seg < 0 -> "calculando…"
        seg < 60 -> "${seg} s"
        seg < 3600 -> "${seg / 60} min ${seg % 60} s"
        else -> "${seg / 3600} h ${(seg % 3600) / 60} min"
    }

    /** Catálogo + archivo esperado de cada edición (para detectar modelos instalados). */
    @JvmStatic
    fun archivoDe(ctx: Context, edicion: Edicion): File = File(carpeta(ctx), edicion.archivoLocal)

    @JvmStatic
    fun edicionDe(id: String): Edicion? = Catalogo.INSTANCE.porId(id)
}

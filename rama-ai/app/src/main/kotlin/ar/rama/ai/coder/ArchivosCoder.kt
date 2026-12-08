package ar.rama.ai.coder

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.OutputStream
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

/**
 * Archivos de RAMA CODE: cada respuesta del modelo de código que trae bloques de
 * código se guarda como un "trabajo" (una carpeta) con sus archivos reales, en el
 * almacenamiento privado de la app (files/coder/<id>/). Desde el Centro RAMA se ven,
 * se descargan a la carpeta Descargas (o donde elijas), se comparten o se borran.
 */
object ArchivosCoder {

    class Archivo(val trabajo: String, val nombre: String, val lenguaje: String, val archivo: File) {
        val bytes: Long get() = archivo.length()
        val base: String get() = nombre.substringAfterLast('/')
        fun leer(): String = archivo.readText()
    }

    class Trabajo(
        val id: String, val titulo: String, val chat: String?, val modelo: String,
        val creado: Long, val origen: String, val archivos: List<Archivo>, val carpeta: File
    ) {
        val bytes: Long get() = archivos.sumOf { it.bytes }
    }

    private const val META = ".rama-trabajo.json"
    private const val PREF_TODOS = "coder-todos-los-modelos"
    private const val PREF_ACTIVO = "coder-guardar"

    @Volatile private var raizInt: File? = null
    private val oyentes = java.util.concurrent.CopyOnWriteArrayList<Runnable>()

    @JvmStatic fun iniciar(c: Context) { if (raizInt == null) raizInt = File(c.applicationContext.filesDir, "coder") }
    private fun raiz(): File = raizInt ?: error("ArchivosCoder sin iniciar")

    @JvmStatic fun agregarOyente(r: Runnable) { oyentes.add(r) }
    @JvmStatic fun quitarOyente(r: Runnable) { oyentes.remove(r) }
    private fun avisarCambio() = oyentes.forEach { try { it.run() } catch (e: Exception) { } }

    // ------------------------------------------------------------ preferencias

    private fun prefs(c: Context) = c.getSharedPreferences("rama", Context.MODE_PRIVATE)
    @JvmStatic fun activo(c: Context): Boolean = prefs(c).getBoolean(PREF_ACTIVO, true)
    @JvmStatic fun deTodosLosModelos(c: Context): Boolean = prefs(c).getBoolean(PREF_TODOS, false)
    @JvmStatic fun ajustar(c: Context, clave: String, v: Boolean) { prefs(c).edit().putBoolean(clave, v).apply() }
    const val CLAVE_ACTIVO = PREF_ACTIVO
    const val CLAVE_TODOS = PREF_TODOS

    /** ¿Es el modelo de código? (RAMA CODE del catálogo o un GGUF importado "Coder"). */
    @JvmStatic
    fun esModeloCoder(idEdicion: String?, nombre: String?): Boolean =
        idEdicion == "rama-code" || (nombre?.contains("coder", ignoreCase = true) == true) || (nombre?.contains("mellum", ignoreCase = true) == true) || (nombre?.contains("RAMA CODE", ignoreCase = true) == true)

    // ------------------------------------------------------------ guardar

    /**
     * Guarda los bloques de código de [respuesta]. Devuelve el trabajo creado, o null
     * si no había archivos (o ya estaba guardado exactamente igual).
     */
    @JvmStatic
    @Synchronized
    fun guardar(pregunta: String, respuesta: String, chat: String?, modelo: String, origen: String = "respuesta"): Trabajo? {
        val bloques = ExtractorCodigo.extraer(respuesta)
        if (bloques.isEmpty()) return null
        val huella = huella(bloques)
        if (huellas().contains(huella)) return null
        val creado = System.currentTimeMillis()
        val id = SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(Date(creado)) + "-" + huella.take(6)
        val carpeta = File(raiz(), id)
        if (!carpeta.mkdirs() && !carpeta.isDirectory) return null
        val arreglo = JSONArray()
        for (b in bloques) {
            val f = File(carpeta, b.nombre)
            if (!f.canonicalPath.startsWith(carpeta.canonicalPath + File.separator)) continue
            f.parentFile?.mkdirs()
            f.writeText(b.contenido)
            arreglo.put(JSONObject().put("nombre", b.nombre).put("lenguaje", b.lenguaje).put("dado", b.nombreDado))
        }
        val meta = JSONObject().put("titulo", titulo(pregunta)).put("pregunta", pregunta.take(2000)).put("chat", chat ?: JSONObject.NULL)
            .put("modelo", modelo).put("creado", creado).put("origen", origen).put("huella", huella).put("archivos", arreglo)
        File(carpeta, META).writeText(meta.toString())
        huellasCache = null
        avisarCambio()
        return leerTrabajo(carpeta)
    }

    private fun titulo(p: String): String {
        val t = p.replace(Regex("\\s+"), " ").trim()
        return if (t.isEmpty()) "Código" else if (t.length <= 70) t else t.take(69).trimEnd() + "…"
    }

    private fun huella(bloques: List<ExtractorCodigo.Bloque>): String {
        val md = MessageDigest.getInstance("SHA-256")
        bloques.forEach { md.update(it.nombre.toByteArray()); md.update(0); md.update(it.contenido.toByteArray()); md.update(1) }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    @Volatile private var huellasCache: Set<String>? = null
    private fun huellas(): Set<String> = huellasCache ?: (raiz().listFiles()?.mapNotNull { d ->
        try { JSONObject(File(d, META).readText()).optString("huella").ifEmpty { null } } catch (e: Exception) { null }
    }?.toSet() ?: emptySet()).also { huellasCache = it }

    // ------------------------------------------------------------ leer

    @JvmStatic
    fun listar(): List<Trabajo> = (raiz().listFiles { f -> f.isDirectory } ?: emptyArray())
        .mapNotNull { leerTrabajo(it) }.sortedByDescending { it.creado }

    @JvmStatic fun trabajo(id: String): Trabajo? = leerTrabajo(File(raiz(), id))

    private fun leerTrabajo(d: File): Trabajo? = try {
        val m = JSONObject(File(d, META).readText())
        val arr = m.optJSONArray("archivos") ?: JSONArray()
        val archivos = (0 until arr.length()).mapNotNull { k ->
            val o = arr.getJSONObject(k)
            val f = File(d, o.getString("nombre"))
            if (f.isFile) Archivo(d.name, o.getString("nombre"), o.optString("lenguaje"), f) else null
        }
        if (archivos.isEmpty()) null
        else Trabajo(d.name, m.optString("titulo", "Código"), if (m.isNull("chat")) null else m.optString("chat"),
            m.optString("modelo"), m.optLong("creado"), m.optString("origen", "respuesta"), archivos, d)
    } catch (e: Exception) { null }

    @JvmStatic fun cantidadArchivos(): Int = listar().sumOf { it.archivos.size }

    // ------------------------------------------------------------ borrar

    @JvmStatic
    @Synchronized
    fun borrarTrabajo(id: String): Boolean {
        val d = File(raiz(), id)
        if (d.parentFile?.canonicalPath != raiz().canonicalPath) return false
        val ok = d.deleteRecursively()
        huellasCache = null; avisarCambio(); return ok
    }

    @JvmStatic
    @Synchronized
    fun borrarArchivo(a: Archivo): Boolean {
        val d = File(raiz(), a.trabajo)
        val m = try { JSONObject(File(d, META).readText()) } catch (e: Exception) { return false }
        val arr = m.optJSONArray("archivos") ?: return false
        val nuevo = JSONArray()
        for (k in 0 until arr.length()) if (arr.getJSONObject(k).getString("nombre") != a.nombre) nuevo.put(arr.getJSONObject(k))
        a.archivo.delete()
        if (nuevo.length() == 0) return borrarTrabajo(a.trabajo)
        File(d, META).writeText(m.put("archivos", nuevo).toString())
        avisarCambio(); return true
    }

    @JvmStatic
    @Synchronized
    fun borrarTodo(): Int {
        val n = listar().size
        raiz().deleteRecursively()
        huellasCache = null; avisarCambio(); return n
    }

    // ------------------------------------------------------------ exportar

    /** Escribe un ZIP con los trabajos dados (cada uno en su carpeta si hay varios). */
    @JvmStatic
    fun zip(trabajos: List<Trabajo>, salida: OutputStream) {
        ZipOutputStream(salida).use { z ->
            val varios = trabajos.size > 1
            val usados = HashSet<String>()
            for (t in trabajos) for (a in t.archivos) {
                var ruta = (if (varios) carpetaZip(t) + "/" else "") + a.nombre
                var k = 2
                while (!usados.add(ruta)) { ruta = ruta.substringBeforeLast('.') + "-$k." + ruta.substringAfterLast('.'); k++ }
                z.putNextEntry(ZipEntry(ruta).apply { time = t.creado })
                a.archivo.inputStream().use { it.copyTo(z) }
                z.closeEntry()
            }
        }
    }

    private fun carpetaZip(t: Trabajo): String {
        val nombre = t.titulo.lowercase(Locale.ROOT).map { if (it.isLetterOrDigit()) it else '-' }.joinToString("")
            .replace(Regex("-+"), "-").trim('-').take(40).ifEmpty { "codigo" }
        return t.id.take(15) + "-" + nombre
    }

    @JvmStatic
    fun nombreZip(t: Trabajo?): String = if (t == null) "rama-coder-" + SimpleDateFormat("yyyyMMdd-HHmm", Locale.ROOT).format(Date()) + ".zip"
        else carpetaZip(t) + ".zip"

    /** MIME por extensión; desconocida → octet-stream para que Android no le cambie la extensión. */
    @JvmStatic
    fun mime(nombre: String): String {
        val ext = ExtractorCodigo.extension(nombre)
        if (ext == "zip") return "application/zip"
        return MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
    }

    /**
     * Android 10 o superior: guarda en Descargas/RAMA Coder sin pedir permisos
     * (MediaStore). Devuelve la ruta visible, o null si este Android no lo permite
     * (en ese caso hay que usar "Guardar como…").
     */
    @JvmStatic
    fun aDescargas(c: Context, nombre: String, escribir: (OutputStream) -> Unit): String? {
        if (Build.VERSION.SDK_INT < 29) return null
        val r = c.contentResolver
        val v = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, nombre)
            put(MediaStore.MediaColumns.MIME_TYPE, mime(nombre))
            put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/RAMA Coder")
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri: Uri = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v) ?: throw IllegalStateException("Android no creó el archivo en Descargas")
        try {
            (r.openOutputStream(uri) ?: throw IllegalStateException("no pude escribir en Descargas")).use { escribir(it) }
            r.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
            try { r.delete(uri, null, null) } catch (x: Exception) { }
            throw e
        }
        // El nombre final puede cambiar si ya había uno igual ("main (1).py").
        var final = nombre
        try {
            r.query(uri, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME), null, null, null)?.use { cur ->
                if (cur.moveToFirst()) final = cur.getString(0) ?: nombre
            }
        } catch (e: Exception) { }
        ultimoGuardado = uri
        return "Descargas/RAMA Coder/$final"
    }

    /** Uri (content://) del último archivo guardado en Descargas, para abrirlo. */
    @JvmStatic @Volatile var ultimoGuardado: Uri? = null

    // ------------------------------------------------------------ chats anteriores

    /**
     * Recorre los chats guardados y crea trabajos con el código de las respuestas que
     * todavía no estén guardadas. Los chats no registran qué modelo respondió, así que
     * se marcan como «de chats anteriores». Devuelve cuántos trabajos nuevos creó.
     */
    @JvmStatic
    fun importarDeChats(conv: ar.rama.ai.motor.Conversaciones): Int {
        var n = 0
        for (r in conv.listar()) {
            val mensajes = conv.cargar(r.id)
            var pregunta = ""
            for (m in mensajes) {
                if (m.rol == "user") { pregunta = m.contenido; continue }
                if (m.rol != "assistant") continue
                if (guardar(pregunta, m.contenido, r.id, "de chats anteriores", "chat") != null) n++
            }
        }
        return n
    }
}

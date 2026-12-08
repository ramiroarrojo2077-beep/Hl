package ar.rama.ai.vision

import android.content.Context
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Build
import java.io.ByteArrayOutputStream
import java.util.Locale
import java.util.zip.ZipInputStream

/**
 * Lee el CONTENIDO de los archivos que le pasás a RAMA (no sólo nombre y tamaño):
 * texto y código, CSV/JSON/HTML…, Word/Excel/PowerPoint (docx/xlsx/pptx), OpenDocument
 * (odt/ods/odp) y el texto de los PDF (Android 15+ trae la API para extraerlo; en
 * versiones anteriores, o si el PDF es escaneado, las páginas se leen con RAMA VISIÓN).
 */
object LectorArchivos {
    /** Tope de lo que se guarda del archivo (el asistente después recorta según el contexto). */
    const val TOPE_CARACTERES = 60_000
    private const val TOPE_BYTES = 4L * 1024 * 1024

    private val EXT_TEXTO = setOf("txt", "md", "markdown", "csv", "tsv", "json", "xml", "html", "htm", "css", "js", "mjs", "ts", "tsx", "jsx",
        "kt", "kts", "java", "py", "c", "h", "cpp", "hpp", "cc", "cs", "go", "rs", "rb", "php", "swift", "m", "sh", "bash", "zsh", "ps1", "bat",
        "sql", "yaml", "yml", "toml", "ini", "cfg", "conf", "properties", "gradle", "log", "srt", "vtt", "tex", "r", "lua", "dart", "scala",
        "vue", "svelte", "env", "gitignore", "dockerfile", "makefile", "ipynb")

    @JvmStatic
    fun extension(nombre: String): String = nombre.substringAfterLast('.', "").lowercase(Locale.ROOT)

    @JvmStatic
    fun esTexto(nombre: String, mime: String?): Boolean {
        val m = mime ?: ""
        return m.startsWith("text/") || m in setOf("application/json", "application/xml", "application/javascript", "application/x-sh",
            "application/x-yaml", "application/sql") || extension(nombre) in EXT_TEXTO || nombre.lowercase(Locale.ROOT) in setOf("dockerfile", "makefile")
    }

    @JvmStatic
    fun esOffice(nombre: String): Boolean = extension(nombre) in setOf("docx", "xlsx", "pptx", "odt", "ods", "odp")

    /** Contenido como texto, o null si el formato no se puede leer. */
    @JvmStatic
    fun leer(ctx: Context, uri: Uri, nombre: String, mime: String?): String? = try {
        when {
            esOffice(nombre) -> leerOffice(ctx, uri, extension(nombre))
            esTexto(nombre, mime) -> leerTexto(ctx, uri)
            else -> null
        }?.let { limpiar(it) }?.takeIf { it.isNotBlank() }
    } catch (e: Throwable) { null }

    private fun leerTexto(ctx: Context, uri: Uri): String? {
        val bytes = ctx.contentResolver.openInputStream(uri)?.use { leerHasta(it, TOPE_BYTES) } ?: return null
        // Un archivo binario disfrazado (muchos ceros) no es texto.
        val muestra = bytes.take(4096)
        if (muestra.count { it == 0.toByte() } > muestra.size / 20) return null
        val s = String(bytes, Charsets.UTF_8)
        return if (s.count { it == '�' } > s.length / 50) String(bytes, Charsets.ISO_8859_1) else s
    }

    private fun leerOffice(ctx: Context, uri: Uri, ext: String): String? {
        val partes = sortedMapOf<String, String>(compareBy({ orden(it) }, { it }))
        val compartidas = ArrayList<String>()
        ctx.contentResolver.openInputStream(uri)?.use { ent ->
            ZipInputStream(ent).use { z ->
                while (true) {
                    val e = z.nextEntry ?: break
                    val n = e.name
                    val sirve = when (ext) {
                        "docx" -> n == "word/document.xml"
                        "pptx" -> n.startsWith("ppt/slides/slide") && n.endsWith(".xml")
                        "xlsx" -> n == "xl/sharedStrings.xml" || (n.startsWith("xl/worksheets/sheet") && n.endsWith(".xml"))
                        else -> n == "content.xml"
                    }
                    if (sirve) {
                        val xml = String(leerHasta(z, TOPE_BYTES), Charsets.UTF_8)
                        if (n == "xl/sharedStrings.xml") compartidas.addAll(Regex("<si>(.*?)</si>", RegexOption.DOT_MATCHES_ALL).findAll(xml).map { textoXml(it.groupValues[1]) })
                        else partes[n] = xml
                    }
                }
            }
        } ?: return null
        val sb = StringBuilder()
        for ((n, xml) in partes) {
            when (ext) {
                "xlsx" -> {
                    sb.append("Hoja ").append(n.substringAfterLast("sheet").substringBefore(".xml")).append(":\n")
                    for (fila in Regex("<row[^>]*>(.*?)</row>", RegexOption.DOT_MATCHES_ALL).findAll(xml)) {
                        val celdas = Regex("<c ([^>]*?)(?:/>|>(.*?)</c>)", RegexOption.DOT_MATCHES_ALL).findAll(fila.groupValues[1]).map { c ->
                            val atr = c.groupValues[1]; val cuerpo = c.groupValues[2]
                            val v = Regex("<v>(.*?)</v>", RegexOption.DOT_MATCHES_ALL).find(cuerpo)?.groupValues?.get(1)
                                ?: Regex("<t[^>]*>(.*?)</t>", RegexOption.DOT_MATCHES_ALL).find(cuerpo)?.groupValues?.get(1) ?: ""
                            if (atr.contains("t=\"s\"")) compartidas.getOrNull(v.trim().toIntOrNull() ?: -1) ?: "" else entidades(v)
                        }.toList()
                        if (celdas.any { it.isNotBlank() }) sb.append(celdas.joinToString(" | ")).append('\n')
                    }
                    sb.append('\n')
                }
                "pptx" -> sb.append("Diapositiva ").append(n.substringAfterLast("slide").substringBefore(".xml")).append(":\n")
                    .append(parrafos(xml)).append("\n\n")
                else -> sb.append(parrafos(xml)).append('\n')
            }
        }
        return sb.toString()
    }

    private fun orden(n: String): Int = Regex("(\\d+)\\.xml$").find(n)?.groupValues?.get(1)?.toIntOrNull() ?: 0

    /** Separa por párrafos (w:p, a:p, text:p, text:h) y quita las etiquetas. */
    private fun parrafos(xml: String): String =
        xml.replace(Regex("</(w:p|a:p|text:p|text:h)>"), "\n").replace(Regex("<(w:tab|text:tab)/>"), "\t").replace(Regex("<w:br/>|<a:br/>"), "\n")
            .let { textoXml(it) }

    private fun textoXml(x: String): String = entidades(x.replace(Regex("<[^>]+>"), ""))

    private fun entidades(s: String): String = s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'")
        .replace(Regex("&#(\\d+);")) { m -> m.groupValues[1].toIntOrNull()?.let { String(Character.toChars(it)) } ?: "" }
        .replace("&amp;", "&")

    private fun limpiar(s: String): String {
        val t = s.replace("\r\n", "\n").replace(Regex("\n{3,}"), "\n\n").trim()
        return if (t.length > TOPE_CARACTERES) t.take(TOPE_CARACTERES) + "\n[… el archivo sigue; leí los primeros $TOPE_CARACTERES caracteres]" else t
    }

    private fun leerHasta(ent: java.io.InputStream, tope: Long): ByteArray {
        val out = ByteArrayOutputStream()
        val buf = ByteArray(64 * 1024)
        var total = 0L
        while (total < tope) {
            val n = ent.read(buf, 0, minOf(buf.size.toLong(), tope - total).toInt())
            if (n < 0) break
            out.write(buf, 0, n); total += n
        }
        return out.toByteArray()
    }

    /** Texto de las páginas de un PDF (Android 15+). null si no hay API o el PDF no tiene texto. */
    @JvmStatic
    fun textoPdf(ctx: Context, uri: Uri, maxPaginas: Int = 40): String? {
        if (Build.VERSION.SDK_INT < 35) return null
        return try {
            ctx.contentResolver.openFileDescriptor(uri, "r")?.use { fd ->
                PdfRenderer(fd).use { r ->
                    val sb = StringBuilder()
                    for (i in 0 until minOf(maxPaginas, r.pageCount)) {
                        r.openPage(i).use { p ->
                            val t = p.textContents.joinToString("\n") { it.text }.trim()
                            if (t.isNotEmpty()) sb.append("— Página ").append(i + 1).append(" —\n").append(t).append("\n\n")
                        }
                        if (sb.length > TOPE_CARACTERES) break
                    }
                    sb.toString().takeIf { it.replace(Regex("\\s|—|Página \\d+"), "").length > 40 }?.let { limpiar(it) }
                }
            }
        } catch (e: Throwable) { null }
    }
}

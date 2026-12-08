// Prueba con red real la parte HTTP del descargador (no necesita teléfono):
// redirecciones manuales, hash publicado por Hugging Face y reanudación con Range.
import ar.rama.ai.descargas.GestorDescargas
import ar.rama.ai.descargas.Integridad
import java.net.HttpURLConnection
import java.net.URL

fun main() {
    var fallas = 0
    fun prueba(n: String, ok: Boolean) { println((if (ok) "  OK   " else "  FALLA ") + n); if (!ok) fallas++ }
    val url = "https://huggingface.co/bartowski/Qwen2.5-Coder-3B-Instruct-GGUF/resolve/main/Qwen2.5-Coder-3B-Instruct-Q4_K_M.gguf?download=true"
    val r = GestorDescargas.resolver(url)
    prueba("resuelve la URL final (${r?.url?.take(60)}…)", r != null && r.url.startsWith("https://"))
    val esp = Integridad.esperado(url)!!
    prueba("tamaño publicado = tabla (${r?.total})", r?.total == esp.bytes)
    prueba("SHA-256 publicado = tabla (${r?.sha256?.take(12)}…)", r?.sha256 == esp.sha256)
    // Range: pedir 1 KiB desde el byte 1000 debe dar 206 y exactamente 1024 bytes
    val con = (URL(r!!.url).openConnection() as HttpURLConnection).apply { setRequestProperty("Range", "bytes=1000-2023") }
    val n = con.inputStream.use { it.readBytes().size }
    prueba("reanuda con Range (HTTP ${con.responseCode}, $n bytes)", con.responseCode == 206 && n == 1024)
    // Cabecera GGUF al comienzo
    val c2 = (URL(r.url).openConnection() as HttpURLConnection).apply { setRequestProperty("Range", "bytes=0-3") }
    prueba("el archivo empieza con GGUF", String(c2.inputStream.use { it.readBytes() }) == "GGUF")
    prueba("fuente inexistente devuelve null", GestorDescargas.resolver("https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q4_K_M.gguf") == null)
    println(if (fallas == 0) "red: todo OK" else "red: $fallas fallas")
    if (fallas > 0) kotlin.system.exitProcess(1)
}

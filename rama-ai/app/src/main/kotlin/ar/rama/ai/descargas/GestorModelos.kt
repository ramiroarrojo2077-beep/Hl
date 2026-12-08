package ar.rama.ai.descargas

import android.content.Context
import ar.rama.ai.motor.Catalogo
import ar.rama.ai.motor.Edicion
import ar.rama.ai.motor.Gguf
import java.io.File

/**
 * Gestor de modelos instalados. Regla central: nunca se reemplaza un modelo que
 * funciona sin tener el nuevo completo y verificado, y el anterior se conserva
 * (".anterior") hasta que el nuevo se abre bien. Si el nuevo no abre, se restaura.
 */
object GestorModelos {
    data class Instalado(val archivo: File, val edicion: Edicion?, val bytes: Long, val arquitectura: String?, val cuantizacion: String?,
                         val tieneAnterior: Boolean)

    /** Mueve [parte] a [destino] conservando el que hubiera como "<destino>.anterior". */
    @JvmStatic
    fun instalar(parte: File, destino: File) {
        val anterior = File(destino.path + ".anterior")
        if (destino.exists()) {
            anterior.delete()
            if (!destino.renameTo(anterior)) destino.copyTo(anterior, overwrite = true)
        }
        if (!parte.renameTo(destino)) {
            parte.copyTo(destino, overwrite = true); parte.delete()
        }
    }

    /** El modelo nuevo abrió bien: ya se puede borrar la versión anterior. */
    @JvmStatic
    fun confirmar(archivo: File) {
        File(archivo.path + ".anterior").delete()
    }

    /** El modelo nuevo no abrió: vuelve la versión anterior. Devuelve true si había una. */
    @JvmStatic
    fun revertir(archivo: File): Boolean {
        val anterior = File(archivo.path + ".anterior")
        if (!anterior.exists()) return false
        val fallido = File(archivo.path + ".fallido")
        fallido.delete()
        archivo.renameTo(fallido)
        val ok = anterior.renameTo(archivo)
        fallido.delete()
        return ok
    }

    @JvmStatic
    fun tieneAnterior(archivo: File): Boolean = File(archivo.path + ".anterior").exists()

    /** Modelos .gguf presentes en el teléfono (del catálogo o importados). */
    @JvmStatic
    fun instalados(ctx: Context): List<Instalado> {
        val salida = ArrayList<Instalado>()
        val carpetas = listOfNotNull(ctx.getExternalFilesDir("modelos"), File(ctx.filesDir, "modelos")).distinct()
        for (c in carpetas) {
            c.listFiles()?.filter { it.isFile && it.name.endsWith(".gguf") && !ar.rama.ai.vision.VisionRama.esArchivoDeVision(it.name) }?.forEach { f ->
                val info = try { Gguf.leer(f) } catch (e: Exception) { null }
                salida.add(Instalado(f, Catalogo.INSTANCE.deArchivo(f.name), f.length(), info?.arquitectura, info?.cuantizacion, tieneAnterior(f)))
            }
        }
        return salida.sortedBy { it.edicion?.let { e -> Catalogo.INSTANCE.getEDICIONES().indexOf(e) } ?: 99 }
    }
}

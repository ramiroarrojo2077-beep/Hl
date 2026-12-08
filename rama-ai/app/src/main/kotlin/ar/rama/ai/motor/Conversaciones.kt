package ar.rama.ai.motor

import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.atomic.AtomicLong

/**
 * Persistencia de chats en archivos JSON (formato idéntico al de la 4.1:
 * {id, titulo, creada, actualizada, mensajes:[{rol, contenido}]}).
 *
 * Reescrita a mano porque la versión descompilada no era fiel. Se agrega un
 * candado global: desde la 4.2 también escribe el gestor de tareas en segundo
 * plano (otra instancia sobre la misma carpeta), además de la pantalla.
 */
class Conversaciones(@JvmField val carpeta: File) {

    fun listar(): List<ResumenConversacion> {
        val archivos = carpeta.listFiles { f -> f.name.endsWith(EXTENSION) } ?: return emptyList()
        return archivos.mapNotNull { leerResumen(it) }.sortedByDescending { it.actualizada }
    }

    fun guardar(id: String, mensajes: List<Mensaje>, titulo: String?): ResumenConversacion? = synchronized(CANDADO) {
        val utiles = mensajes.filter { it.rol != "system" }
        if (utiles.isEmpty()) return null
        carpeta.mkdirs()
        val archivo = archivoDe(id)
        val previo = if (archivo.exists()) leerResumen(archivo) else null
        val creada = (if (previo != null) leerCampoLargo(archivo, "creada") else null) ?: ahora()
        val ahora2 = ahora()
        val arreglo = JSONArray()
        for (m in utiles) arreglo.put(JSONObject().put("rol", m.rol).put("contenido", m.contenido))
        // Si no se pide título nuevo se conserva el que tenía (p. ej. renombrado por el usuario).
        val nombre = titulo ?: previo?.titulo?.takeIf { it != SIN_TITULO } ?: tituloDe(utiles)
        val raiz = JSONObject().put("id", id).put("titulo", nombre).put("creada", creada)
            .put("actualizada", ahora2).put("mensajes", arreglo)
        escribirAtomico(archivo, raiz.toString())
        ResumenConversacion(id, nombre, ahora2, utiles.size)
    }

    fun cargar(id: String): List<Mensaje> = try {
        val archivo = archivoDe(id)
        if (!archivo.exists()) emptyList() else {
            val arreglo = JSONObject(archivo.readText()).optJSONArray("mensajes")
            if (arreglo == null) emptyList() else (0 until arreglo.length()).mapNotNull { i ->
                arreglo.optJSONObject(i)?.let { Mensaje(it.optString("rol"), it.optString("contenido")) }
            }
        }
    } catch (e: Exception) {
        emptyList()
    }

    fun existe(id: String): Boolean = archivoDe(id).exists()

    fun borrar(id: String): Boolean = synchronized(CANDADO) { archivoDe(id).delete() }

    fun borrarTodo(): Int = synchronized(CANDADO) {
        val archivos = carpeta.listFiles { f -> f.name.endsWith(EXTENSION) } ?: return 0
        archivos.count { it.delete() }
    }

    fun renombrar(id: String, titulo: String): Boolean = synchronized(CANDADO) {
        val mensajes = cargar(id)
        if (mensajes.isEmpty()) return false
        guardar(id, mensajes, titulo.trim().take(LARGO_TITULO))
        true
    }

    /**
     * Agrega (o reemplaza, si ya está) la respuesta del asistente a la pregunta
     * [pregunta] en el chat [id]. Lo usa el gestor de tareas cuando una respuesta
     * termina con la pantalla cerrada: el resultado queda guardado igual.
     */
    fun anexarRespuesta(id: String, pregunta: String, respuesta: String): Boolean = synchronized(CANDADO) {
        val mensajes = cargar(id).toMutableList()
        val iUser = mensajes.indexOfLast { it.rol == "user" && it.contenido == pregunta }
        if (iUser < 0) {
            mensajes.add(Mensaje("user", pregunta))
            mensajes.add(Mensaje("assistant", respuesta))
        } else {
            val siguiente = iUser + 1
            if (siguiente < mensajes.size && mensajes[siguiente].rol == "assistant") {
                mensajes[siguiente] = Mensaje("assistant", respuesta)
            } else {
                mensajes.add(siguiente, Mensaje("assistant", respuesta))
            }
        }
        guardar(id, mensajes, null) != null
    }

    /**
     * Si el último mensaje del chat es [pregunta] sin respuesta (respuesta cancelada
     * antes de escribir nada), lo quita para no dejar una pregunta huérfana.
     */
    fun quitarPreguntaSinRespuesta(id: String, pregunta: String): Boolean = synchronized(CANDADO) {
        val mensajes = cargar(id)
        val ultimo = mensajes.lastOrNull() ?: return false
        if (ultimo.rol != "user" || ultimo.contenido != pregunta) return false
        val resto = mensajes.dropLast(1)
        if (resto.isEmpty()) archivoDe(id).delete() else guardar(id, resto, null)
        true
    }

    fun archivoDe(id: String): File = File(carpeta, id + EXTENSION)

    fun leerResumen(archivo: File): ResumenConversacion? = try {
        val raiz = JSONObject(archivo.readText())
        ResumenConversacion(
            raiz.optString("id", archivo.nameWithoutExtension),
            raiz.optString("titulo", SIN_TITULO),
            raiz.optLong("actualizada", archivo.lastModified()),
            raiz.optJSONArray("mensajes")?.length() ?: 0
        )
    } catch (e: Exception) {
        null
    }

    fun leerCampoLargo(archivo: File, campo: String): Long? = try {
        JSONObject(archivo.readText()).optLong(campo).takeIf { it > 0 }
    } catch (e: Exception) {
        null
    }

    fun escribirAtomico(archivo: File, contenido: String) {
        val temporal = File(archivo.parentFile, archivo.name + ".tmp")
        temporal.writeText(contenido)
        if (!temporal.renameTo(archivo)) {
            archivo.writeText(contenido)
            temporal.delete()
        }
    }

    companion object INSTANCE {
        const val EXTENSION = ".chat.json"
        const val LARGO_TITULO = 48
        const val SIN_TITULO = "Chat sin título"
        private val CANDADO = Any()
        private val contador = AtomicLong(0)

        @JvmStatic
        var ahora: () -> Long = { System.currentTimeMillis() }

        fun nuevoId(): String {
            val azar = String.format("%06x", (0..0xFFFFFF).random())
            return "chat-" + System.currentTimeMillis() + "-" + contador.incrementAndGet() + "-" + azar
        }

        fun tituloDe(mensajes: List<Mensaje>): String {
            val primera = mensajes.firstOrNull { it.rol == "user" }?.contenido?.trim()
            if (primera.isNullOrEmpty()) return SIN_TITULO
            val enUnaLinea = primera.replace(Regex("\\s+"), " ")
            return if (enUnaLinea.length <= LARGO_TITULO) enUnaLinea
            else enUnaLinea.take(LARGO_TITULO - 1).trimEnd() + "…"
        }
    }
}

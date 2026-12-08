package ar.rama.ai.motor

import android.content.SharedPreferences
import org.json.JSONObject

/**
 * Perfiles de respuesta: un preajuste sobre lo que ya existía (nivel de pensamiento,
 * largo del estilo, temperatura y ventana de historial). EQUILIBRADA reproduce
 * exactamente el comportamiento de la 4.1, así que no cambia nada si no se toca.
 *
 * - [factorLargo] multiplica el largo máximo del estilo; [maxTokens] es un tope duro.
 * - [temperatura] null = la del estilo elegido.
 * - [maxHistorial] mensajes previos que entran al prompt (menos = menos tokens que
 *   evaluar = respuesta más rápida; la ventana se mueve en bloques para que la
 *   caché KV siga sirviendo, ver Asistente.armarPrompt).
 */
data class PerfilRespuesta(
    val id: String,
    val nombre: String,
    val descripcion: String,
    val nivel: NivelPensar,
    val factorLargo: Float,
    val maxTokens: Int,
    val temperatura: Float?,
    val maxHistorial: Int,
    val leerPaginas: Boolean,
) {
    fun aJson(): JSONObject = JSONObject().put("nivel", nivel.id).put("factorLargo", factorLargo.toDouble())
        .put("maxTokens", maxTokens).put("temperatura", temperatura?.toDouble() ?: -1.0)
        .put("maxHistorial", maxHistorial).put("leerPaginas", leerPaginas)

    fun resumen(): String = "nivel ${nivel.nombre} · largo ×${"%.1f".format(java.util.Locale.ROOT, factorLargo)} · " +
        "tope ${if (maxTokens >= SIN_TOPE) "sin tope" else "$maxTokens tokens"} · " +
        "temperatura ${temperatura?.let { "%.2f".format(java.util.Locale.ROOT, it) } ?: "del estilo"} · " +
        "historial $maxHistorial mensajes" + (if (leerPaginas) "" else " · sin leer páginas web")

    companion object {
        const val SIN_TOPE = 100000
        const val CLAVE = "perfil"
        const val CLAVE_AJUSTES = "perfiles"

        @JvmField val RAPIDA = PerfilRespuesta("rapida", "Respuesta rápida",
            "Respuestas cortas, sin razonar y con poco historial: el menor tiempo hasta la primera palabra.",
            NivelPensar.BAJO, 0.6f, 400, null, 4, false)
        @JvmField val EQUILIBRADA = PerfilRespuesta("equilibrada", "Equilibrada",
            "El comportamiento de siempre: largo según el estilo y el nivel que elijas.",
            NivelPensar.BAJO, 1.0f, SIN_TOPE, null, Asistente.MAX_HISTORIAL, true)
        @JvmField val PROFUNDA = PerfilRespuesta("profunda", "Análisis profundo",
            "Razona antes de responder, lee fuentes y permite respuestas largas. Es la más lenta.",
            NivelPensar.ALTO, 1.5f, 3000, null, 12, true)

        @JvmField val BASE = listOf(RAPIDA, EQUILIBRADA, PROFUNDA)

        @JvmStatic
        fun porId(id: String?): PerfilRespuesta = BASE.firstOrNull { it.id == id } ?: EQUILIBRADA

        /** Perfil con los ajustes que haya guardado el usuario (si los hay). */
        @JvmStatic
        fun cargar(prefs: SharedPreferences, id: String?): PerfilRespuesta {
            val base = porId(id)
            val json = try { JSONObject(prefs.getString(CLAVE_AJUSTES, "{}") ?: "{}").optJSONObject(base.id) } catch (e: Exception) { null }
                ?: return base
            val t = json.optDouble("temperatura", -1.0)
            return base.copy(
                nivel = NivelPensar.porId(json.optString("nivel", base.nivel.id)),
                factorLargo = json.optDouble("factorLargo", base.factorLargo.toDouble()).toFloat().coerceIn(0.2f, 3f),
                maxTokens = json.optInt("maxTokens", base.maxTokens).coerceIn(64, SIN_TOPE),
                temperatura = if (t < 0) null else t.toFloat().coerceIn(0f, 1.5f),
                maxHistorial = json.optInt("maxHistorial", base.maxHistorial).coerceIn(2, 24),
                leerPaginas = json.optBoolean("leerPaginas", base.leerPaginas)
            )
        }

        @JvmStatic
        fun guardar(prefs: SharedPreferences, perfil: PerfilRespuesta) {
            val raiz = try { JSONObject(prefs.getString(CLAVE_AJUSTES, "{}") ?: "{}") } catch (e: Exception) { JSONObject() }
            raiz.put(perfil.id, perfil.aJson())
            prefs.edit().putString(CLAVE_AJUSTES, raiz.toString()).apply()
        }

        @JvmStatic
        fun restablecer(prefs: SharedPreferences, id: String) {
            val raiz = try { JSONObject(prefs.getString(CLAVE_AJUSTES, "{}") ?: "{}") } catch (e: Exception) { JSONObject() }
            raiz.remove(id)
            prefs.edit().putString(CLAVE_AJUSTES, raiz.toString()).apply()
        }
    }
}

package ar.rama.ai.aprendizaje

import android.content.ContentValues
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import ar.rama.ai.motor.Asistente
import ar.rama.ai.motor.Buscador
import ar.rama.ai.motor.Resultado
import ar.rama.ai.motor.Texto
import ar.rama.ai.nucleo.BaseRama
import ar.rama.ai.nucleo.Nucleo
import java.security.MessageDigest

/**
 * Autoaprendizaje para usar SIN INTERNET.
 *
 * Con conexión (por defecto sólo Wi-Fi), en segundo plano, RAMA busca en la web lo
 * que no sabe y lo guarda en el teléfono (SQLite, con vectores para encontrarlo por
 * parecido). Cuando después no hay internet, o la búsqueda web está apagada, lo
 * guardado se le pasa al modelo como contexto: así responde con datos que el modelo
 * no traía.
 *
 * Qué busca (cola de «temas»):
 *  - preguntas que respondió sin fuentes y el modelo dijo no saber, o que hizo sin
 *    conexión ([registrarPregunta]);
 *  - preguntas de datos o de actualidad de tus chats (pasada en segundo plano);
 *  - los temas que le pidas vos (Centro RAMA → RAMA LEARNING → Conocimiento sin internet).
 * Además, las fuentes de cada respuesta que SÍ buscó en la web se guardan de una
 * ([guardarFuentes]): no hace falta volver a buscarlas.
 *
 * Es memoria de texto: NO cambia los pesos del modelo. Ocupa lugar en el teléfono
 * (se ve en Modelos como «versión con aprendizaje») y tiene un tope que elegís.
 */
object ConocimientoOffline {

    class Fragmento(val id: Long, val tema: String, val titulo: String, val url: String, val texto: String, val similitud: Float)
    class Tema(val id: Long, val tema: String, val origen: String, val estado: String, val intentos: Int, val ultimo: Long?, val fragmentos: Int, val actual: Boolean)

    private fun db() = BaseRama.de(Nucleo.app()).writableDatabase
    private fun p() = Nucleo.preferencias()

    // ------------------------------------------------------------ ajustes

    /** ¿Está activa la «versión con aprendizaje» de este modelo? (por id de edición o nombre de archivo) */
    @JvmStatic fun activoPara(clave: String?): Boolean = clave != null && p().getBoolean("con-aprendizaje-$clave", false)
    @JvmStatic fun activar(clave: String, v: Boolean) { p().edit().putBoolean("con-aprendizaje-$clave", v).apply() }
    /** Alguna versión con aprendizaje activa: sólo entonces trabaja en segundo plano. */
    @JvmStatic fun algunoActivo(): Boolean = p().all.any { (k, v) -> k.startsWith("con-aprendizaje-") && v == true }
    @JvmStatic fun claveDe(motor: ar.rama.ai.motor.MotorRama?): String? = motor?.let { it.edicion?.id ?: it.archivo.name }

    @JvmStatic fun soloWifi(): Boolean = p().getBoolean("offline-solo-wifi", true)
    @JvmStatic fun topeMb(): Int = p().getInt("offline-tope-mb", 200)
    @JvmStatic fun ajustarTope(mb: Int) { p().edit().putInt("offline-tope-mb", mb.coerceIn(20, 4000)).apply() }
    @JvmStatic fun ajustarSoloWifi(v: Boolean) { p().edit().putBoolean("offline-solo-wifi", v).apply() }

    // ------------------------------------------------------------ red

    @JvmStatic
    fun redDisponible(c: Context, exigirSinLimite: Boolean): Boolean = try {
        val cm = c.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val cap = cm.getNetworkCapabilities(cm.activeNetwork)
        cap != null && cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) &&
            (!exigirSinLimite || cap.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED))
    } catch (e: Exception) { false }

    // ------------------------------------------------------------ cola de temas

    private val NO_SABE = Regex("(?i)\\b(no (lo )?s[eé]|no tengo (esa )?informaci[oó]n|no tengo datos|no puedo saber|no tengo acceso|no estoy segur[oa]|mi (fecha de )?corte|no dispongo|no cuento con|desconozco|no conozco)\\b")

    private fun esFactual(plano: String): Boolean =
        !Asistente.INSTANCE.CHARLA.containsMatchIn(plano) && Asistente.INSTANCE.PIDE_HECHO.containsMatchIn(plano) && plano.split(' ').size >= 3

    /** Normaliza una pregunta a un tema de búsqueda corto. */
    @JvmStatic
    fun temaDe(pregunta: String): String? {
        val sinSignos = Regex("[¿?¡!]").replace(pregunta.trim(), " ")
        val t = Asistente.INSTANCE.MULETILLAS.replace(sinSignos, " ").replace(Regex("\\s+"), " ").trim().trimEnd('.', ',', ';', ':')
        return if (t.length < 4 || t.split(' ').size < 2) null else t.take(120)
    }

    @JvmStatic
    fun encolar(tema: String, origen: String, prioridad: Int = 1): Boolean {
        val limpio = tema.trim().take(120)
        if (limpio.length < 3) return false
        val plano = Texto.INSTANCE.normalizar(limpio)
        val actual = Asistente.INSTANCE.NECESITA_ACTUALIDAD.containsMatchIn(plano)
        db().query("temas", arrayOf("id", "prioridad"), "tema = ?", arrayOf(limpio), null, null, null).use { c ->
            if (c.moveToNext()) {
                if (prioridad > c.getInt(1)) db().execSQL("UPDATE temas SET prioridad = ?, estado = 'PENDIENTE' WHERE id = ?", arrayOf<Any>(prioridad, c.getLong(0)))
                return false
            }
        }
        val cv = ContentValues()
        cv.put("tema", limpio); cv.put("origen", origen); cv.put("prioridad", prioridad); cv.put("estado", "PENDIENTE")
        cv.put("actual", if (actual) 1 else 0); cv.put("creado", System.currentTimeMillis())
        return db().insert("temas", null, cv) > 0
    }

    /**
     * Mira cómo terminó una respuesta (lo llama Respuestas al cerrar): si el modelo dijo
     * no saber, o respondió sin fuentes una pregunta de datos, el tema va a la cola.
     */
    @JvmStatic
    fun registrarPregunta(pregunta: String, respuesta: String, conFuentes: Boolean, hayRed: Boolean) {
        if (!algunoActivo()) return
        try {
            val plano = Texto.INSTANCE.normalizar(pregunta)
            if (Asistente.INSTANCE.CHARLA.containsMatchIn(plano)) return
            val tema = temaDe(pregunta) ?: return
            when {
                !conFuentes && NO_SABE.containsMatchIn(respuesta.take(600)) -> encolar(tema, "No lo sabía", 3)
                !conFuentes && !hayRed && (esFactual(plano) || Asistente.INSTANCE.PARECE_CONSULTA.containsMatchIn(plano)) -> encolar(tema, "Preguntaste sin internet", 2)
                !conFuentes && Asistente.INSTANCE.NECESITA_ACTUALIDAD.containsMatchIn(plano) -> encolar(tema, "Dato de actualidad", 2)
            }
        } catch (e: Exception) { }
    }

    /** Las fuentes que ya trajo una respuesta con web quedan guardadas para después. */
    @JvmStatic
    fun guardarFuentes(pregunta: String, fuentes: List<Resultado>) {
        if (!algunoActivo() || fuentes.isEmpty()) return
        try {
            val tema = temaDe(pregunta) ?: pregunta.take(80)
            for (f in fuentes.take(6)) if (f.resumen.length >= 60) guardar(tema, f.titulo, f.url, f.resumen)
            podar()
        } catch (e: Exception) { }
    }

    /** Preguntas de datos o de actualidad de los chats (las encola; las de charla no). */
    @JvmStatic
    fun temasDeChats(conv: ar.rama.ai.motor.Conversaciones, seguir: () -> Boolean): Int {
        val desde = p().getLong("offline-chats-desde", 0)
        var n = 0
        for (r in conv.listar()) {
            if (!seguir()) break
            if (r.actualizada <= desde) continue
            for (m in conv.cargar(r.id)) {
                if (m.rol != "user") continue
                val plano = Texto.INSTANCE.normalizar(m.contenido)
                if (Asistente.INSTANCE.CHARLA.containsMatchIn(plano) || m.contenido.length > 300) continue
                if (esFactual(plano) || Asistente.INSTANCE.PARECE_CONSULTA.containsMatchIn(plano) ||
                    Asistente.INSTANCE.NECESITA_ACTUALIDAD.containsMatchIn(plano)) {
                    temaDe(m.contenido)?.let { if (encolar(it, "De tus chats", 1)) n++ }
                }
            }
        }
        p().edit().putLong("offline-chats-desde", System.currentTimeMillis()).apply()
        return n
    }

    @JvmStatic
    fun temas(limite: Int = 200): List<Tema> {
        val l = ArrayList<Tema>()
        db().query("temas", null, null, null, null, null, "CASE estado WHEN 'PENDIENTE' THEN 0 ELSE 1 END, prioridad DESC, id DESC", limite.toString()).use { c ->
            while (c.moveToNext()) l.add(Tema(c.getLong(0), c.getString(c.getColumnIndexOrThrow("tema")), c.getString(c.getColumnIndexOrThrow("origen")),
                c.getString(c.getColumnIndexOrThrow("estado")), c.getInt(c.getColumnIndexOrThrow("intentos")),
                c.getColumnIndexOrThrow("ultimo").let { if (c.isNull(it)) null else c.getLong(it) },
                c.getInt(c.getColumnIndexOrThrow("fragmentos")), c.getInt(c.getColumnIndexOrThrow("actual")) != 0))
        }
        return l
    }

    @JvmStatic fun borrarTema(id: Long) { db().delete("temas", "id = ?", arrayOf(id.toString())) }

    // ------------------------------------------------------------ aprender (red)

    /**
     * Procesa hasta [maximo] temas: Wikipedia + buscadores + lectura de páginas, y guarda
     * los párrafos útiles. Los temas de actualidad se vuelven a buscar cada 24 h.
     * Devuelve un resumen legible.
     */
    @JvmStatic
    fun aprender(c: Context, maximo: Int, seguir: () -> Boolean): String {
        if (!algunoActivo()) return "conocimiento sin internet: no hay ningún modelo con aprendizaje activado"
        if (!p().getBoolean("web", true)) return "conocimiento sin internet: la búsqueda web está apagada en Ajustes"
        if (!redDisponible(c, soloWifi())) return "conocimiento sin internet: " + (if (soloWifi()) "esperando Wi-Fi" else "sin conexión")
        val ahora = System.currentTimeMillis()
        val dia = 24L * 3600 * 1000
        val cola = ArrayList<Pair<Long, String>>()
        db().query("temas", arrayOf("id", "tema"),
            "(estado = 'PENDIENTE' AND intentos < 3) OR (actual = 1 AND estado = 'APRENDIDO' AND IFNULL(ultimo,0) < ?)",
            arrayOf((ahora - dia).toString()), null, null, "prioridad DESC, id ASC", maximo.toString()).use { cur ->
            while (cur.moveToNext()) cola.add(cur.getLong(0) to cur.getString(1))
        }
        if (cola.isEmpty()) return "conocimiento sin internet: nada nuevo para buscar"
        val buscador = Buscador()
        var temasOk = 0; var fragmentos = 0
        for ((id, tema) in cola) {
            if (!seguir()) break
            var guardados = 0
            try {
                buscador.wikipedia(tema, 10)?.let { w -> if (guardar(tema, w.titulo, w.url, w.resumen)) guardados++ }
                val web = buscador.web(tema, 5, 10).filter { !it.url.contains("wikipedia.org") }
                for (r in web) if (r.resumen.length >= 60 && guardar(tema, r.titulo, r.url, r.resumen)) guardados++
                if (seguir()) {
                    val leidas = buscador.leer(web.take(3), tema, 1800)
                    for ((url, texto) in leidas) {
                        val titulo = web.firstOrNull { it.url == url }?.titulo ?: url
                        for (parte in partir(texto)) if (guardar(tema, titulo, url, parte)) guardados++
                    }
                }
            } catch (e: Exception) { }
            val estado = if (guardados > 0) "APRENDIDO" else "PENDIENTE"
            db().execSQL("UPDATE temas SET estado = ?, intentos = intentos + ?, ultimo = ?, fragmentos = fragmentos + ? WHERE id = ?",
                arrayOf<Any>(estado, if (guardados > 0) 0 else 1, System.currentTimeMillis(), guardados, id))
            if (guardados > 0) temasOk++
            fragmentos += guardados
        }
        val borrados = podar()
        return "conocimiento sin internet: $temasOk de ${cola.size} temas aprendidos · $fragmentos fragmentos nuevos" +
            (if (borrados > 0) " · $borrados viejos borrados por el tope de ${topeMb()} MB" else "")
    }

    private fun partir(texto: String): List<String> {
        val limpio = texto.replace(Regex("\\s+"), " ").trim()
        if (limpio.length <= 900) return if (limpio.length >= 80) listOf(limpio) else emptyList()
        val partes = ArrayList<String>()
        var i = 0
        while (i < limpio.length && partes.size < 4) {
            var fin = minOf(limpio.length, i + 900)
            if (fin < limpio.length) limpio.lastIndexOf(". ", fin).takeIf { it > i + 300 }?.let { fin = it + 1 }
            partes.add(limpio.substring(i, fin).trim())
            i = fin
        }
        return partes.filter { it.length >= 80 }
    }

    private fun huella(url: String, texto: String): String {
        val d = MessageDigest.getInstance("SHA-1").digest((url + "\u0000" + Vectorizador.palabras(texto).joinToString(" ")).toByteArray())
        return d.joinToString("") { "%02x".format(it) }
    }

    private fun guardar(tema: String, titulo: String, url: String, texto: String): Boolean {
        val t = texto.trim()
        if (t.length < 60) return false
        val ahora = System.currentTimeMillis()
        val cv = ContentValues()
        cv.put("tema", tema); cv.put("titulo", titulo.take(200)); cv.put("url", url.take(500)); cv.put("texto", t.take(2000))
        cv.put("vector", Vectorizador.aBytes(Vectorizador.vector("$titulo. $t")))
        cv.put("huella", huella(url, t)); cv.put("creado", ahora); cv.put("actualizado", ahora)
        return db().insertWithOnConflict("conocimiento", null, cv, android.database.sqlite.SQLiteDatabase.CONFLICT_IGNORE) > 0
    }

    // ------------------------------------------------------------ usar

    @JvmStatic
    fun buscar(consulta: String, maximo: Int, umbral: Float): List<Fragmento> {
        val v = Vectorizador.vector(consulta)
        // Primero sólo los vectores (chicos): leer el texto de toda la base en cada pregunta
        // tardaba más cuanto más aprendía. El texto se trae sólo de los mejores.
        val puntajes = ArrayList<Pair<Long, Float>>()
        db().query("conocimiento", arrayOf("id", "vector"), null, null, null, null, null).use { c ->
            while (c.moveToNext()) {
                val vv = Vectorizador.deBytes(c.getBlob(1)) ?: continue
                val s = Vectorizador.coseno(v, vv)
                if (s >= umbral) puntajes.add(c.getLong(0) to s)
            }
        }
        if (puntajes.isEmpty()) return emptyList()
        val mejores = puntajes.sortedByDescending { it.second }.take(maximo * 3)
        val porId = mejores.toMap()
        val l = ArrayList<Fragmento>()
        db().query("conocimiento", arrayOf("id", "tema", "titulo", "url", "texto"),
            "id IN (${mejores.joinToString(",") { it.first.toString() }})", null, null, null, null).use { c ->
            while (c.moveToNext()) {
                val id = c.getLong(0)
                l.add(Fragmento(id, c.getString(1), c.getString(2), c.getString(3), c.getString(4), porId[id] ?: 0f))
            }
        }
        return l.sortedByDescending { it.similitud }.distinctBy { it.url + it.texto.take(80) }.take(maximo)
    }

    /**
     * Contexto para la pregunta, si el modelo en uso tiene el aprendizaje activado.
     * Sin internet (o con la web apagada) se usan hasta 4 fragmentos; con internet, sólo
     * 1 y muy parecido (la búsqueda web trae lo fresco).
     */
    @JvmStatic
    fun contextoPara(pregunta: String): String? {
        if (!activoPara(claveDe(Nucleo.motor))) return null
        return try {
            val conRed = p().getBoolean("web", true) && redDisponible(Nucleo.app(), false)
            // Todo lo que entra acá el modelo lo tiene que leer antes de la primera palabra (no
            // queda en caché): pocos fragmentos y recortados, que en el teléfono son segundos.
            val frags = if (conRed) buscar(pregunta, 1, 0.45f) else buscar(pregunta, 3, 0.25f)
            if (frags.isEmpty()) return null
            val ahora = System.currentTimeMillis()
            db().execSQL("UPDATE conocimiento SET usos = usos + 1, ultimo_uso = $ahora WHERE id IN (${frags.joinToString(",") { it.id.toString() }})")
            p().edit().putLong("offline-ultimo-uso", ahora).putInt("offline-usos", p().getInt("offline-usos", 0) + 1).apply()
            "CONOCIMIENTO GUARDADO EN EL TELÉFONO (RAMA lo buscó en la web antes; puede estar desactualizado, citá la fuente si lo usás):\n" +
                frags.joinToString("\n\n") { "[${it.titulo} — ${ar.rama.ai.motor.Html.INSTANCE.dominio(it.url)}]\n${recortar(it.texto, LARGO_FRAGMENTO)}" }
        } catch (e: Exception) { null }
    }

    /** Largo máximo de cada fragmento que se le pasa al modelo. */
    const val LARGO_FRAGMENTO = 600

    /** Recorta en el último fin de oración (o espacio) antes de [maximo]. */
    @JvmStatic
    fun recortar(texto: String, maximo: Int): String {
        if (texto.length <= maximo) return texto
        val corte = texto.take(maximo)
        val punto = corte.lastIndexOfAny(charArrayOf('.', '!', '?', '\n'))
        if (punto >= maximo / 2) return corte.substring(0, punto + 1)
        val espacio = corte.lastIndexOf(' ')
        return (if (espacio >= maximo / 2) corte.substring(0, espacio) else corte) + "…"
    }

    // ------------------------------------------------------------ tamaño

    /** Bytes que ocupa lo aprendido (texto + vectores + índice, aproximado). */
    @JvmStatic
    fun bytes(): Long = try {
        db().rawQuery("SELECT IFNULL(SUM(LENGTH(CAST(texto AS BLOB)) + LENGTH(vector) + LENGTH(titulo) + LENGTH(url) + 120), 0) FROM conocimiento", null)
            .use { c -> if (c.moveToNext()) c.getLong(0) else 0L }
    } catch (e: Exception) { 0L }

    @JvmStatic
    fun cantidad(): Int = try { db().rawQuery("SELECT COUNT(*) FROM conocimiento", null).use { c -> if (c.moveToNext()) c.getInt(0) else 0 } } catch (e: Exception) { 0 }

    /** Respeta el tope: borra primero lo menos usado y más viejo. */
    @JvmStatic
    fun podar(): Int {
        val tope = topeMb().toLong() * 1024 * 1024
        var borrados = 0
        var actual = bytes()
        while (actual > tope) {
            val n = db().delete("conocimiento", "id IN (SELECT id FROM conocimiento ORDER BY usos ASC, IFNULL(ultimo_uso, creado) ASC LIMIT 50)", null)
            if (n <= 0) break
            borrados += n
            actual = bytes()
        }
        return borrados
    }

    @JvmStatic
    fun borrarTodo() {
        db().delete("conocimiento", null, null)
        db().execSQL("UPDATE temas SET estado = 'PENDIENTE', intentos = 0, fragmentos = 0, ultimo = NULL")
        try { db().execSQL("VACUUM") } catch (e: Exception) { }
    }
}

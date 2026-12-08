package ar.rama.ai.aprendizaje

import android.content.ContentValues
import android.database.Cursor
import ar.rama.ai.motor.Buscador
import ar.rama.ai.motor.Mensaje
import ar.rama.ai.motor.Resultado
import ar.rama.ai.motor.Texto
import ar.rama.ai.nucleo.BaseRama
import ar.rama.ai.nucleo.EstadoTarea
import ar.rama.ai.nucleo.GestorTareas
import ar.rama.ai.nucleo.Nucleo
import ar.rama.ai.nucleo.TipoTarea
import org.json.JSONArray
import org.json.JSONObject
import java.security.MessageDigest
import java.util.concurrent.Executors

enum class Categoria(val etiqueta: String) {
    PERSONAL("Sobre vos"),
    PREFERENCIA("Preferencias"),
    DATO("Datos y hechos"),
    CORRECCION("Correcciones"),
    PROYECTO("Proyectos y tareas"),
    SOLUCION("Respuestas que te sirvieron"),
    OTRO("Otros");

    companion object { fun de(s: String?) = entries.firstOrNull { it.name == s } ?: OTRO }
}

/** ACTIVO = se usa al responder. PENDIENTE = espera que lo revises (no se usa). */
enum class EstadoRecuerdo(val etiqueta: String) {
    ACTIVO("En uso"), PENDIENTE("Para revisar");

    companion object { fun de(s: String?) = entries.firstOrNull { it.name == s } ?: PENDIENTE }
}

enum class EstadoCorreccion(val etiqueta: String) {
    PENDIENTE("Sin verificar"),
    VERIFICANDO("Verificando…"),
    RESPALDADA("Respaldada por fuentes"),
    DUDOSA("Respaldo parcial"),
    SIN_RESPALDO("Sin respaldo en fuentes"),
    SIN_CONEXION("No se pudo verificar (sin conexión o web desactivada)"),
    APROBADA("Aprobada por vos"),
    RECHAZADA("Rechazada");

    companion object { fun de(s: String?) = entries.firstOrNull { it.name == s } ?: PENDIENTE }
}

data class Recuerdo(
    val id: Long, val texto: String, val categoria: Categoria, val fuente: String, val confianza: Double,
    val estado: EstadoRecuerdo, val chat: String?, val evidencia: String?, val creado: Long, val actualizado: Long,
    val usos: Int, val ultimoUso: Long?, val similitud: Float = 0f,
)

data class Correccion(
    val id: Long, val chat: String?, val pregunta: String, val respuesta: String, val correccion: String,
    val estado: EstadoCorreccion, val confianza: Double, val verificacion: String?, val recuerdo: Long?,
    val creada: Long, val revisada: Long?,
)

data class EstadisticasLearning(
    val activos: Int, val pendientes: Int, val porCategoria: Map<Categoria, Int>, val correccionesPorRevisar: Int,
    val correccionesAprobadas: Int, val correccionesRechazadas: Int, val usos: Int, val ultimoUso: Long?,
)

/**
 * RAMA LEARNING: memoria local que aprende de lo que le contás y de tus correcciones.
 *
 * Qué hace de verdad (y qué NO):
 * - Guarda recuerdos en SQLite en el teléfono, los clasifica por reglas, detecta
 *   duplicados y los busca por similitud ([Vectorizador]) para sumarlos como
 *   contexto a la pregunta. NO cambia los pesos del modelo: el modelo es el mismo,
 *   sólo recibe más contexto.
 * - Lo que decís de vos o tus preferencias queda "para revisar" salvo que lo pidas
 *   explícitamente ("recordá que…") o actives guardar sin revisión.
 * - Una corrección ("no, eso está mal: …") NO se toma como verdad: se verifica
 *   contra fuentes web (si la web está permitida), se le asigna una confianza y
 *   sólo se usa cuando la aprobás (o, si lo activás, cuando quedó respaldada).
 */
object RamaLearning {
    // ---- Ajustes (todos en el teléfono)
    private fun p() = Nucleo.preferencias()
    @JvmStatic fun habilitado() = p().getBoolean("learning-activo", true)
    @JvmStatic fun pausado() = p().getBoolean("learning-pausado", false)
    @JvmStatic fun capturaAutomatica() = p().getBoolean("learning-auto", true)
    @JvmStatic fun sinRevision() = p().getBoolean("learning-sin-revision", false)
    @JvmStatic fun verificarEnWeb() = p().getBoolean("learning-verificar-web", true)
    @JvmStatic fun aplicarVerificadas() = p().getBoolean("learning-aplicar-verificadas", false)
    @JvmStatic fun funcionando() = habilitado() && !pausado()
    @JvmStatic fun ajustar(clave: String, valor: Boolean) { p().edit().putBoolean(clave, valor).apply() }

    private fun db() = BaseRama.de(Nucleo.app()).writableDatabase
    private val red = Executors.newSingleThreadExecutor { r -> Thread(r, "rama-learning").apply { isDaemon = true; priority = Thread.MIN_PRIORITY } }

    // ---- Detección en la conversación

    private val EXPLICITO = Regex("(?i)^\\s*(?:rama[,\\s]+)?(?:por favor\\s+)?(?:record[aá]|acord[aá]te|anot[aá]|guard[aá]|memoriz[aá]|no te olvides)\\s+(?:de\\s+)?que\\s+(.{3,400})$")
    private val PERSONAL = Regex("(?i)\\b(me llamo|mi nombre es|vivo en|soy de|trabajo (?:de|en|como)|estudio (?:en|para)?|tengo \\d{1,3} años|mi cumpleaños es|mi (?:esposa|esposo|pareja|hijo|hija|perro|gato|mamá|papá) se llama)\\b[^.?!\\n]{1,160}")
    private val PREFERENCIA = Regex("(?i)\\b(prefiero|me gustan?|no me gustan?|me encantan?|odio|(?:respond[eé]me|habl[aá]me|contest[aá]me|escrib[ií]me) (?:siempre|en|con|de forma|más|menos))\\b[^.?!\\n]{1,160}")
    private val CORRIGE = Regex("(?i)^\\s*(?:no[,.!:\\s]|eso (?:est[aá] mal|es incorrecto|no es (?:as[ií]|cierto|verdad|correcto))|incorrecto|est[aá]s equivocad[oa]|te equivocaste|te confundiste|en realidad|error[:,]|falso[,.:\\s])")
    private val LIMPIA_CORRECCION = Regex("(?i)^(?:\\s*(?:no[,.!:]?|eso (?:est[aá] mal|es incorrecto|no es (?:as[ií]|cierto|verdad|correcto))|incorrecto|est[aá]s equivocad[oa]|te equivocaste|te confundiste|en realidad|error|falso)[\\s,.:;!-]*)+")

    /**
     * Mira la pregunta nueva (antes de responder) y registra lo que corresponda.
     * Rápido (expresiones regulares + una escritura en SQLite); corre en el hilo del motor.
     */
    @JvmStatic
    fun observar(chat: String?, pregunta: String, historial: List<Mensaje>) {
        if (!funcionando()) return
        try {
            val texto = pregunta.trim()
            EXPLICITO.find(texto)?.let { m ->
                agregar(m.groupValues[1].trim().trimEnd('.'), null, "Lo pediste vos", 0.95, EstadoRecuerdo.ACTIVO, chat, null)
                return
            }
            if (!capturaAutomatica()) return
            val anterior = historial.lastOrNull()
            if (anterior != null && anterior.rol == "assistant" && CORRIGE.containsMatchIn(texto)) {
                val preguntaOriginal = historial.dropLast(1).lastOrNull { it.rol == "user" }?.contenido ?: ""
                registrarCorreccion(chat, preguntaOriginal, anterior.contenido, texto)
                return
            }
            if (texto.endsWith("?")) return
            val estado = if (sinRevision()) EstadoRecuerdo.ACTIVO else EstadoRecuerdo.PENDIENTE
            PERSONAL.find(texto)?.let { agregar(it.value.trim(), Categoria.PERSONAL, "Lo dijiste en un chat", 0.7, estado, chat, null) }
            PREFERENCIA.find(texto)?.let { agregar(it.value.trim(), Categoria.PREFERENCIA, "Lo dijiste en un chat", 0.7, estado, chat, null) }
        } catch (e: Exception) {
        }
    }

    // ---- Recuerdos

    @JvmStatic
    fun clasificar(texto: String): Categoria {
        val n = Texto.INSTANCE.normalizar(texto)
        return when {
            PERSONAL.containsMatchIn(texto) || Regex("\\b(mi|mis|yo|soy|tengo)\\b").containsMatchIn(n) && !Regex("\\b(prefiero|gusta)").containsMatchIn(n) -> Categoria.PERSONAL
            PREFERENCIA.containsMatchIn(texto) || Regex("\\b(siempre|nunca|preferi|quiero que)\\b").containsMatchIn(n) -> Categoria.PREFERENCIA
            Regex("\\b(proyecto|tarea|entrega|reunion|turno|examen|deadline|pendiente)\\b").containsMatchIn(n) -> Categoria.PROYECTO
            Regex("\\b(es|son|fue|tiene|mide|pesa|esta en|se llama)\\b").containsMatchIn(n) -> Categoria.DATO
            else -> Categoria.OTRO
        }
    }

    private fun huella(texto: String): String {
        val n = Vectorizador.palabras(texto).joinToString(" ")
        val d = MessageDigest.getInstance("SHA-1").digest(n.toByteArray())
        return d.joinToString("") { "%02x".format(it) }
    }

    /**
     * Guarda un recuerdo. Si ya existe uno igual o casi igual (coseno ≥ 0,9 en la
     * misma categoría) se fusiona en vez de duplicar. Devuelve el id.
     */
    @JvmStatic
    @JvmOverloads
    fun agregar(
        texto: String, categoria: Categoria?, fuente: String, confianza: Double, estado: EstadoRecuerdo,
        chat: String? = null, evidencia: String? = null
    ): Long? {
        val limpio = texto.trim()
        if (limpio.length < 3) return null
        val cat = categoria ?: clasificar(limpio)
        val h = huella(limpio)
        val v = Vectorizador.vector(limpio)
        val ahora = System.currentTimeMillis()
        val existente = porHuella(h) ?: similares(v, cat, 0.9f).firstOrNull()
        if (existente != null) {
            val cv = ContentValues()
            cv.put("confianza", maxOf(existente.confianza, confianza))
            cv.put("actualizado", ahora)
            // Si lo pidió el usuario explícitamente, se activa aunque estuviera para revisar.
            if (estado == EstadoRecuerdo.ACTIVO) cv.put("estado", EstadoRecuerdo.ACTIVO.name)
            if (evidencia != null) cv.put("evidencia", evidencia)
            db().update("recuerdos", cv, "id = ?", arrayOf(existente.id.toString()))
            return existente.id
        }
        val cv = ContentValues()
        cv.put("texto", limpio.take(600)); cv.put("categoria", cat.name); cv.put("fuente", fuente)
        cv.put("confianza", confianza); cv.put("estado", estado.name); cv.put("huella", h)
        cv.put("vector", Vectorizador.aBytes(v)); cv.put("chat", chat); cv.put("evidencia", evidencia)
        cv.put("creado", ahora); cv.put("actualizado", ahora)
        return db().insert("recuerdos", null, cv).takeIf { it > 0 }
    }

    private fun porHuella(h: String): Recuerdo? =
        consultarRecuerdos("huella = ?", arrayOf(h), 1).firstOrNull()

    private fun similares(v: FloatArray, cat: Categoria, umbral: Float): List<Recuerdo> =
        todosConVector("categoria = ?", arrayOf(cat.name)).map { (r, rv) -> r.copy(similitud = Vectorizador.coseno(v, rv)) }
            .filter { it.similitud >= umbral }.sortedByDescending { it.similitud }

    private fun todosConVector(donde: String?, args: Array<String>?): List<Pair<Recuerdo, FloatArray>> {
        val salida = ArrayList<Pair<Recuerdo, FloatArray>>()
        db().query("recuerdos", null, donde, args, null, null, null).use { c ->
            while (c.moveToNext()) {
                val r = leerRecuerdo(c)
                val v = Vectorizador.deBytes(c.getBlob(c.getColumnIndexOrThrow("vector"))) ?: Vectorizador.vector(r.texto)
                salida.add(r to v)
            }
        }
        return salida
    }

    /** Búsqueda por similitud (ordenada). Con [soloActivos] ignora los que esperan revisión. */
    @JvmStatic
    @JvmOverloads
    fun buscar(consulta: String, maximo: Int = 20, umbral: Float = 0.12f, soloActivos: Boolean = false): List<Recuerdo> {
        val v = Vectorizador.vector(consulta)
        val donde = if (soloActivos) "estado = 'ACTIVO'" else null
        return todosConVector(donde, null).map { (r, rv) -> r.copy(similitud = Vectorizador.coseno(v, rv)) }
            .filter { it.similitud >= umbral }.sortedByDescending { it.similitud }.take(maximo)
    }

    @JvmStatic
    @JvmOverloads
    fun listar(estado: EstadoRecuerdo? = null, categoria: Categoria? = null): List<Recuerdo> {
        val cond = ArrayList<String>(); val args = ArrayList<String>()
        if (estado != null) { cond.add("estado = ?"); args.add(estado.name) }
        if (categoria != null) { cond.add("categoria = ?"); args.add(categoria.name) }
        return consultarRecuerdos(if (cond.isEmpty()) null else cond.joinToString(" AND "), args.toTypedArray().ifEmpty { null }, 1000)
    }

    @JvmStatic fun aprobar(id: Long) { cambiar(id, ContentValues().apply { put("estado", EstadoRecuerdo.ACTIVO.name); put("fuente", "Aprobado por vos") }) }
    @JvmStatic fun borrar(id: Long): Boolean = db().delete("recuerdos", "id = ?", arrayOf(id.toString())) > 0
    @JvmStatic
    fun editar(id: Long, texto: String) {
        val t = texto.trim(); if (t.length < 3) return
        cambiar(id, ContentValues().apply {
            put("texto", t.take(600)); put("huella", huella(t) + ":" + id); put("vector", Vectorizador.aBytes(Vectorizador.vector(t)))
            put("categoria", clasificar(t).name)
        })
    }

    private fun cambiar(id: Long, cv: ContentValues) {
        cv.put("actualizado", System.currentTimeMillis())
        db().update("recuerdos", cv, "id = ?", arrayOf(id.toString()))
    }

    /**
     * Contexto para una pregunta: hasta 4 recuerdos EN USO parecidos a la pregunta,
     * más las preferencias con confianza alta (afectan cualquier respuesta).
     * Va en el turno del usuario, no en el sistema, para no romper la caché de prefijo.
     */
    @JvmStatic
    fun contextoPara(pregunta: String): String? {
        if (!funcionando()) return null
        return try {
            val relevantes = buscar(pregunta, 4, 0.22f, soloActivos = true)
            val prefs = listar(EstadoRecuerdo.ACTIVO, Categoria.PREFERENCIA).filter { it.confianza >= 0.8 }.take(3)
            val todos = (relevantes + prefs).distinctBy { it.id }
            if (todos.isEmpty()) return null
            val ahora = System.currentTimeMillis()
            db().execSQL("UPDATE recuerdos SET usos = usos + 1, ultimo_uso = $ahora WHERE id IN (${todos.joinToString(",") { it.id.toString() }})")
            "RECUERDOS DE RAMA LEARNING (los guardó el usuario en este teléfono; usalos sólo si vienen al caso y no los menciones si no hace falta):\n" +
                todos.joinToString("\n") { "- " + it.texto }
        } catch (e: Exception) {
            null
        }
    }

    private fun consultarRecuerdos(donde: String?, args: Array<String>?, limite: Int): List<Recuerdo> {
        val salida = ArrayList<Recuerdo>()
        db().query("recuerdos", null, donde, args, null, null, "actualizado DESC", limite.toString()).use { c ->
            while (c.moveToNext()) salida.add(leerRecuerdo(c))
        }
        return salida
    }

    private fun Cursor.s(n: String): String? = getColumnIndex(n).let { if (it < 0 || isNull(it)) null else getString(it) }
    private fun Cursor.l(n: String): Long? = getColumnIndex(n).let { if (it < 0 || isNull(it)) null else getLong(it) }
    private fun Cursor.d(n: String): Double = getColumnIndex(n).let { if (it < 0 || isNull(it)) 0.0 else getDouble(it) }

    private fun leerRecuerdo(c: Cursor) = Recuerdo(
        c.l("id") ?: 0, c.s("texto") ?: "", Categoria.de(c.s("categoria")), c.s("fuente") ?: "", c.d("confianza"),
        EstadoRecuerdo.de(c.s("estado")), c.s("chat"), c.s("evidencia"), c.l("creado") ?: 0, c.l("actualizado") ?: 0,
        (c.l("usos") ?: 0).toInt(), c.l("ultimo_uso")
    )

    // ---- Correcciones

    @JvmStatic
    fun registrarCorreccion(chat: String?, pregunta: String, respuesta: String, correccion: String): Long {
        // La misma corrección en el mismo chat no se registra dos veces (p. ej. al repasar chats en segundo plano).
        db().query("correcciones", arrayOf("id"), "IFNULL(chat,'') = ? AND correccion = ?", arrayOf(chat ?: "", correccion.take(1000)), null, null, null, "1").use { c ->
            if (c.moveToNext()) return c.getLong(0)
        }
        val cv = ContentValues()
        cv.put("chat", chat); cv.put("pregunta", pregunta.take(1000)); cv.put("respuesta", respuesta.take(4000))
        cv.put("correccion", correccion.take(1000)); cv.put("estado", EstadoCorreccion.PENDIENTE.name)
        cv.put("confianza", 0.3); cv.put("creada", System.currentTimeMillis())
        val id = db().insert("correcciones", null, cv)
        if (id > 0 && verificarEnWeb() && webPermitida()) verificarEnSegundoPlano(id)
        return id
    }

    private fun webPermitida() = Nucleo.preferencias().getBoolean("web", true)

    @JvmStatic
    fun listarCorrecciones(): List<Correccion> {
        val salida = ArrayList<Correccion>()
        db().query("correcciones", null, null, null, null, null, "id DESC", "500").use { c ->
            while (c.moveToNext()) salida.add(leerCorreccion(c))
        }
        return salida
    }

    private fun obtenerCorreccion(id: Long): Correccion? =
        db().query("correcciones", null, "id = ?", arrayOf(id.toString()), null, null, null).use { c -> if (c.moveToNext()) leerCorreccion(c) else null }

    private fun leerCorreccion(c: Cursor) = Correccion(
        c.l("id") ?: 0, c.s("chat"), c.s("pregunta") ?: "", c.s("respuesta") ?: "", c.s("correccion") ?: "",
        EstadoCorreccion.de(c.s("estado")), c.d("confianza"), c.s("verificacion"), c.l("recuerdo"), c.l("creada") ?: 0, c.l("revisada")
    )

    /** Lo que afirma la corrección, sin "no, eso está mal…". */
    @JvmStatic
    fun afirmacion(correccion: String): String = LIMPIA_CORRECCION.replace(correccion.trim(), "").trim().ifEmpty { correccion.trim() }

    @JvmStatic
    fun verificarEnSegundoPlano(id: Long) {
        val tarea = GestorTareas.crear(TipoTarea.APRENDIZAJE, "Verificar corrección", null, null, false)
        red.execute {
            GestorTareas.empezar(tarea, "Buscando fuentes…")
            try {
                val r = verificar(id)
                GestorTareas.terminar(tarea, EstadoTarea.COMPLETADA, r?.etiqueta ?: "corrección inexistente", null, 1.0)
            } catch (t: Throwable) {
                GestorTareas.terminar(tarea, EstadoTarea.ERROR, null, t.message)
            }
        }
    }

    /**
     * Verificación: busca la afirmación en la web (los mismos buscadores que usa la
     * app) y mide cuánto de su contenido aparece en las fuentes. Los números y fechas
     * tienen que aparecer textualmente. Es coincidencia con fuentes, no una prueba
     * de verdad: por eso el resultado es una confianza y la decisión final es tuya.
     */
    @JvmStatic
    fun verificar(id: Long): EstadoCorreccion? {
        val c = obtenerCorreccion(id) ?: return null
        if (c.estado == EstadoCorreccion.APROBADA || c.estado == EstadoCorreccion.RECHAZADA) return c.estado
        if (!webPermitida() || !verificarEnWeb()) {
            guardarVerificacion(id, EstadoCorreccion.SIN_CONEXION, c.confianza, "La verificación en la web está desactivada.")
            return EstadoCorreccion.SIN_CONEXION
        }
        guardarVerificacion(id, EstadoCorreccion.VERIFICANDO, c.confianza, null)
        val claim = afirmacion(c.correccion)
        val consulta = (Vectorizador.palabras(c.pregunta).take(5) + claim.split(Regex("\\s+")).take(12)).joinToString(" ").take(200)
        val buscador = Buscador()
        val fuentes = ArrayList<Resultado>()
        try { fuentes.addAll(buscador.web(consulta, 5, 8)) } catch (e: Exception) { }
        try { buscador.wikipedia(claim.take(120), 6)?.let { fuentes.add(it) } } catch (e: Exception) { }
        if (fuentes.isEmpty()) {
            guardarVerificacion(id, EstadoCorreccion.SIN_CONEXION, c.confianza, "No pude consultar fuentes (¿sin conexión?).")
            return EstadoCorreccion.SIN_CONEXION
        }
        val res = puntuar(claim, fuentes)
        val estado = when {
            res.confianza >= 0.7 && res.numerosOk && res.apoyos >= 1 -> EstadoCorreccion.RESPALDADA
            res.confianza >= 0.45 -> EstadoCorreccion.DUDOSA
            else -> EstadoCorreccion.SIN_RESPALDO
        }
        guardarVerificacion(id, estado, res.confianza, res.detalle)
        if (estado == EstadoCorreccion.RESPALDADA && aplicarVerificadas()) aprobarCorreccion(id, null, automatica = true)
        return estado
    }

    data class Puntaje(val confianza: Double, val apoyos: Int, val numerosOk: Boolean, val detalle: String)

    /** Puntaje de respaldo (público para poder probarlo sin red). */
    @JvmStatic
    fun puntuar(claim: String, fuentes: List<Resultado>): Puntaje {
        val clave = Vectorizador.palabras(claim).filter { it.length >= 4 }.toSet()
        val numeros = Regex("\\d+(?:[.,]\\d+)?").findAll(claim).map { it.value.replace(",", ".") }.toSet()
        var mejor = 0.0
        var apoyos = 0
        var numerosOk = numeros.isEmpty()
        val vistas = ArrayList<String>()
        for (f in fuentes) {
            val texto = f.titulo + " " + f.resumen
            val ps = Vectorizador.palabras(texto).toSet()
            val cobertura = if (clave.isEmpty()) 0.0 else clave.count { it in ps }.toDouble() / clave.size
            if (cobertura > mejor) mejor = cobertura
            if (cobertura >= 0.6) { apoyos++; vistas.add("· " + f.titulo + " — " + f.url) }
            if (numeros.isNotEmpty()) {
                val plano = texto.replace(",", ".")
                if (numeros.all { plano.contains(it) }) numerosOk = true
            }
        }
        var conf = 0.2 + 0.5 * mejor + 0.15 * minOf(apoyos, 2)
        if (!numerosOk) conf = minOf(conf, 0.45)
        conf = conf.coerceIn(0.0, 0.95)
        val detalle = "Coincidencia máxima con una fuente: ${(mejor * 100).toInt()}% de los términos · fuentes que la respaldan: $apoyos" +
            (if (numeros.isNotEmpty()) " · cifras ${if (numerosOk) "encontradas" else "NO encontradas"} en las fuentes" else "") +
            (if (vistas.isNotEmpty()) "\n" + vistas.take(3).joinToString("\n") else "")
        return Puntaje(conf, apoyos, numerosOk, detalle)
    }

    private fun guardarVerificacion(id: Long, estado: EstadoCorreccion, confianza: Double, detalle: String?) {
        val cv = ContentValues(); cv.put("estado", estado.name); cv.put("confianza", confianza)
        if (detalle != null) cv.put("verificacion", detalle)
        db().update("correcciones", cv, "id = ?", arrayOf(id.toString()))
    }

    /** Aprueba una corrección: pasa a ser un recuerdo en uso. [texto] permite editarla antes. */
    @JvmStatic
    @JvmOverloads
    fun aprobarCorreccion(id: Long, texto: String?, automatica: Boolean = false): Long? {
        val c = obtenerCorreccion(id) ?: return null
        val claim = texto?.trim()?.ifEmpty { null } ?: afirmacion(c.correccion)
        val contenido = if (c.pregunta.isNotBlank()) "Sobre «${c.pregunta.take(120)}»: $claim" else claim
        val rid = agregar(contenido, Categoria.CORRECCION, if (automatica) "Corrección respaldada por fuentes" else "Corrección aprobada por vos",
            maxOf(c.confianza, if (automatica) 0.7 else 0.6), EstadoRecuerdo.ACTIVO, c.chat, c.verificacion)
        val cv = ContentValues(); cv.put("estado", EstadoCorreccion.APROBADA.name); cv.put("revisada", System.currentTimeMillis())
        if (rid != null) cv.put("recuerdo", rid)
        db().update("correcciones", cv, "id = ?", arrayOf(id.toString()))
        return rid
    }

    @JvmStatic
    fun rechazarCorreccion(id: Long) {
        val cv = ContentValues(); cv.put("estado", EstadoCorreccion.RECHAZADA.name); cv.put("revisada", System.currentTimeMillis())
        db().update("correcciones", cv, "id = ?", arrayOf(id.toString()))
    }

    @JvmStatic fun borrarCorreccion(id: Long) { db().delete("correcciones", "id = ?", arrayOf(id.toString())) }

    // ---- Estadísticas, privacidad y mantenimiento

    @JvmStatic
    fun estadisticas(): EstadisticasLearning {
        val todos = listar()
        val corr = listarCorrecciones()
        return EstadisticasLearning(
            todos.count { it.estado == EstadoRecuerdo.ACTIVO }, todos.count { it.estado == EstadoRecuerdo.PENDIENTE },
            todos.groupingBy { it.categoria }.eachCount(),
            corr.count { it.estado != EstadoCorreccion.APROBADA && it.estado != EstadoCorreccion.RECHAZADA },
            corr.count { it.estado == EstadoCorreccion.APROBADA }, corr.count { it.estado == EstadoCorreccion.RECHAZADA },
            todos.sumOf { it.usos }, todos.mapNotNull { it.ultimoUso }.maxOrNull()
        )
    }

    @JvmStatic
    fun exportarJson(): String {
        val raiz = JSONObject().put("app", "RAMA AI").put("exportado", System.currentTimeMillis())
        val r = JSONArray()
        listar().forEach {
            r.put(JSONObject().put("texto", it.texto).put("categoria", it.categoria.name).put("fuente", it.fuente)
                .put("confianza", it.confianza).put("estado", it.estado.name).put("creado", it.creado).put("usos", it.usos))
        }
        val c = JSONArray()
        listarCorrecciones().forEach {
            c.put(JSONObject().put("pregunta", it.pregunta).put("correccion", it.correccion).put("estado", it.estado.name)
                .put("confianza", it.confianza).put("verificacion", it.verificacion ?: ""))
        }
        return raiz.put("recuerdos", r).put("correcciones", c).toString(2)
    }

    /** Borra todo lo aprendido (recuerdos y correcciones). */
    @JvmStatic
    fun borrarTodo() {
        db().delete("recuerdos", null, null)
        db().delete("correcciones", null, null)
    }

    /** Borra todo y vuelve los ajustes de RAMA LEARNING a sus valores iniciales. */
    @JvmStatic
    fun reiniciar() {
        borrarTodo()
        p().edit().remove("learning-activo").remove("learning-pausado").remove("learning-auto").remove("learning-sin-revision")
            .remove("learning-verificar-web").remove("learning-aplicar-verificadas").apply()
        Adaptacion.quitarAdaptador()
    }

    /**
     * Mantenimiento: fusiona duplicados que hayan quedado, recalcula vectores
     * faltantes y reintenta verificar correcciones que no se pudieron verificar.
     * Devuelve un resumen legible.
     */
    @JvmStatic
    fun mantener(seguir: () -> Boolean): String {
        var fusionados = 0
        var vectores = 0
        val lista = todosConVector(null, null).sortedBy { it.first.creado }
        val borrados = HashSet<Long>()
        for (i in lista.indices) {
            if (!seguir()) break
            val (a, va) = lista[i]
            if (a.id in borrados) continue
            for (j in i + 1 until lista.size) {
                val (b, vb) = lista[j]
                if (b.id in borrados || a.categoria != b.categoria) continue
                if (Vectorizador.coseno(va, vb) >= 0.9f) {
                    // Se conserva el más antiguo con la mayor confianza y la suma de usos.
                    val cv = ContentValues()
                    cv.put("confianza", maxOf(a.confianza, b.confianza)); cv.put("usos", a.usos + b.usos)
                    if (b.estado == EstadoRecuerdo.ACTIVO) cv.put("estado", EstadoRecuerdo.ACTIVO.name)
                    db().update("recuerdos", cv, "id = ?", arrayOf(a.id.toString()))
                    borrar(b.id); borrados.add(b.id); fusionados++
                }
            }
        }
        db().query("recuerdos", arrayOf("id", "texto"), "vector IS NULL", null, null, null, null).use { c ->
            while (c.moveToNext()) {
                val cv = ContentValues(); cv.put("vector", Vectorizador.aBytes(Vectorizador.vector(c.getString(1))))
                db().update("recuerdos", cv, "id = ?", arrayOf(c.getLong(0).toString())); vectores++
            }
        }
        var verificadas = 0
        if (verificarEnWeb() && webPermitida()) {
            val viejo = System.currentTimeMillis() - 10 * 60_000L
            for (c in listarCorrecciones().filter { it.estado == EstadoCorreccion.PENDIENTE || it.estado == EstadoCorreccion.SIN_CONEXION ||
                    (it.estado == EstadoCorreccion.VERIFICANDO && it.creada < viejo) }.take(5)) {
                if (!seguir()) break
                verificar(c.id); verificadas++
            }
        }
        return "recuerdos fusionados: $fusionados · vectores recalculados: $vectores · correcciones verificadas: $verificadas"
    }

    // ---- Aprendizaje en segundo plano (TrabajoAprendizaje)

    private val candadoVistos = Any()
    private fun mapa(clave: String): JSONObject = try { JSONObject(p().getString(clave, null) ?: "{}") } catch (e: Exception) { JSONObject() }

    /** Cuántos mensajes de [chat] ya miró RAMA LEARNING (lo marca la respuesta en vivo). */
    @JvmStatic
    fun marcarVistos(chat: String?, n: Int) {
        if (chat == null) return
        synchronized(candadoVistos) {
            val m = mapa("learn-vistos")
            if (m.optInt(chat, 0) < n) { m.put(chat, n); p().edit().putString("learn-vistos", m.toString()).apply() }
        }
    }

    private val TE_SIRVIO = Regex("(?i)^\\W*(?:(?:muchas\\s+)?gracias|funcion[oó]|anduvo|ahora (?:s[ií] )?(?:funciona|anda)|perfecto|excelente|genial|eso era|era eso|me sirvi[oó]|joya|b[aá]rbaro|buen[ií]simo|listo,? (?:anda|funciona))\\b")
    private val PERO_NO = Regex("(?i)\\b(no (?:funcion|anda|sirv|me sirv|era)|pero|sigue (?:sin|dando|fallando)|error|tampoco|falla)")

    /** ¿El mensaje del usuario dice que la respuesta anterior le sirvió? */
    @JvmStatic
    fun leSirvio(texto: String): Boolean {
        val t = texto.trim()
        return t.length <= 160 && TE_SIRVIO.containsMatchIn(t) && !PERO_NO.containsMatchIn(t)
    }

    /**
     * Una pasada de aprendizaje en segundo plano sobre los chats guardados:
     * - mira los mensajes que RAMA LEARNING todavía no vio (recordá que…, datos tuyos, correcciones);
     * - detecta las respuestas que te sirvieron («gracias, funcionó») y las propone como recuerdo,
     *   para usarlas de contexto cuando vuelvas a preguntar algo parecido;
     * - aprende en qué lenguaje programás con RAMA CODE (por los archivos que generó).
     * Lo detectado queda «para revisar» salvo que actives «Guardar sin revisar».
     * NO cambia los pesos del modelo. Devuelve un resumen legible.
     */
    @JvmStatic
    fun aprenderDeChats(conv: ar.rama.ai.motor.Conversaciones, seguir: () -> Boolean): String {
        if (!funcionando()) return "RAMA LEARNING está apagado o en pausa: no se aprendió nada"
        // La primera vez no se repasan los mensajes viejos (ya se miraron al responder).
        val primera = !p().getBoolean("learn-bg-iniciado", false)
        val vistos = synchronized(candadoVistos) { mapa("learn-vistos") }
        val revisadosFb = mapa("learn-fb")
        val estado = if (sinRevision()) EstadoRecuerdo.ACTIVO else EstadoRecuerdo.PENDIENTE
        var chats = 0; var mensajes = 0; var sirvieron = 0
        for (r in conv.listar()) {
            if (!seguir()) break
            val lista = conv.cargar(r.id)
            val n = lista.size
            val desdeObs = if (primera && !vistos.has(r.id)) n else vistos.optInt(r.id, 0).coerceAtMost(n)
            val desdeFb = revisadosFb.optInt(r.id, 0).coerceAtMost(n)
            if (desdeObs >= n && desdeFb >= n) continue
            chats++
            for (i in desdeObs until n) {
                val m = lista[i]
                if (m.rol == "user") { observar(r.id, m.contenido, lista.subList(0, i)); mensajes++ }
            }
            if (capturaAutomatica()) for (i in maxOf(desdeFb, 2) until n) {
                val m = lista[i]; val resp = lista[i - 1]; val preg = lista[i - 2]
                if (m.rol != "user" || resp.rol != "assistant" || preg.rol != "user" || !leSirvio(m.contenido)) continue
                val plano = ar.rama.ai.Avisos.INSTANCE.textoPlano(resp.contenido).replace(Regex("\\s+"), " ").trim()
                val texto = "Te sirvió esta respuesta sobre «${preg.contenido.replace(Regex("\\s+"), " ").trim().take(110)}»: " +
                    (if (plano.length > 320) plano.take(319).trimEnd() + "…" else plano)
                if (agregar(texto, Categoria.SOLUCION, "Aprendido en segundo plano: dijiste que te sirvió", 0.75, estado, r.id, m.contenido.take(200)) != null) sirvieron++
            }
            marcarVistos(r.id, n)
            revisadosFb.put(r.id, n)
        }
        if (primera && seguir()) p().edit().putBoolean("learn-bg-iniciado", true).apply()
        p().edit().putString("learn-fb", revisadosFb.toString()).apply()
        val lenguaje = if (seguir()) preferenciaDeLenguaje(estado) else null
        return "chats con novedades: $chats · mensajes nuevos analizados: $mensajes · respuestas que te sirvieron: $sirvieron" +
            (lenguaje?.let { " · $it" } ?: "")
    }

    private val NOMBRES_LENGUAJE = mapOf(
        "python" to "Python", "javascript" to "JavaScript", "typescript" to "TypeScript", "java" to "Java", "kotlin" to "Kotlin",
        "c" to "C", "cpp" to "C++", "csharp" to "C#", "go" to "Go", "rust" to "Rust", "ruby" to "Ruby", "php" to "PHP",
        "swift" to "Swift", "dart" to "Dart", "html" to "HTML", "css" to "CSS", "sql" to "SQL", "lua" to "Lua", "r" to "R"
    )

    /** Si la mayoría del código de RAMA CODE está en un lenguaje, lo propone como preferencia (una sola vez). */
    private fun preferenciaDeLenguaje(estado: EstadoRecuerdo): String? {
        val trabajos = try { ar.rama.ai.coder.ArchivosCoder.listar().filter { it.origen != "chat" } } catch (e: Exception) { return null }
        val conteo = HashMap<String, Int>()
        for (t in trabajos) {
            val l = t.archivos.map { it.lenguaje }.firstOrNull { NOMBRES_LENGUAJE.containsKey(it) } ?: continue
            conteo[l] = (conteo[l] ?: 0) + 1
        }
        val total = conteo.values.sum()
        val (l, n) = conteo.maxByOrNull { it.value }?.toPair() ?: return null
        if (n < 3 || n * 2 < total) return null
        val texto = "Cuando programás con RAMA CODE solés usar ${NOMBRES_LENGUAJE[l]}: si no aclarás otro lenguaje, preferí ${NOMBRES_LENGUAJE[l]}."
        val propuestos = p().getStringSet("learn-propuestos", emptySet()) ?: emptySet()
        if (texto in propuestos) return null
        agregar(texto, Categoria.PREFERENCIA, "Aprendido en segundo plano de tus archivos de RAMA CODE", 0.7, estado, null, "$n de $total trabajos en ${NOMBRES_LENGUAJE[l]}")
        p().edit().putStringSet("learn-propuestos", propuestos + texto).apply()
        return "preferencia nueva: ${NOMBRES_LENGUAJE[l]}"
    }
}

package ar.rama.ai.motor

import ar.rama.ai.Adjunto
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit

/**
 * Orquestador de una respuesta: habilidades exactas → base propia → web →
 * modelo local. Reescrito a mano desde el bytecode de la 4.1.0 (la versión
 * descompilada de responder() tenía flujo incorrecto), mismo comportamiento.
 */
class Asistente @JvmOverloads constructor(
    val rama: Rama,
    private val buscador: Buscador = Buscador()
) {
    @Volatile private var cancelado = false
    @Volatile var motor: ModeloDeLenguaje? = null
    /** Estrategia de historial que preserva el prefijo en la caché KV (ver armarPrompt). */
    @Volatile var ventanaEstable: Boolean = true
    /** Preajuste de velocidad/profundidad (EQUILIBRADA = comportamiento de la 4.1). */
    @Volatile var perfil: PerfilRespuesta = PerfilRespuesta.EQUILIBRADA
    /** Caché en disco del prefijo de sistema (null = precalentar evaluándolo, como la 4.1). */
    @Volatile var cachePrefijo: CachePrefijo? = null
    /** Contexto extra que aporta RAMA LEARNING (recuerdos verificados relevantes). */
    @Volatile var memoriaExtra: ((String) -> String?)? = null
    /** ¿Hay internet? Sin conexión no se intenta buscar (se usa lo guardado en el teléfono). */
    @Volatile var hayRed: (() -> Boolean)? = null

    fun cancelar() {
        cancelado = true
        motor?.cancelar()
    }

    /** Evalúa el prompt de sistema para que quede en la caché KV (prefijo reutilizable). */
    fun precalentar(estilo: Estilo) {
        val m = motor ?: return
        if (!m.esChatML) return
        val prefijo = "<|im_start|>system\n" + sistemaPara(m, estilo) + "<|im_end|>\n"
        try {
            val cache = cachePrefijo
            if (cache != null && m is MotorRama && cache.preparar(m, prefijo)) return
            m.generar(prefijo, 1, 0.7f, 0.8f, 20) { false }
        } catch (t: Throwable) {
        }
    }

    fun responder(preguntaConMarca: String, historial: List<Mensaje>, adjunto: Adjunto?, ajustes: AjustesRama, oyente: OyenteRama): RespuestaRama {
        // «📎 archivo» va arriba del mensaje sólo para mostrarlo en el chat: no es parte de la pregunta.
        val pregunta = sinMarcaDeAdjunto(preguntaConMarca)
        cancelado = false
        val pasos = ArrayList<PasoRama>()
        fun paso(tipo: TipoPaso, titulo: String, detalle: String) {
            val p = PasoRama(tipo, titulo, detalle); pasos.add(p); oyente.paso(p)
        }
        fun sigue(): Boolean = !cancelado && oyente.seguir()

        val plano = Texto.INSTANCE.normalizar(pregunta)
        rama.memoria.registrarTurno("usuario", pregunta)

        for ((nombre, habilidad) in Skills.INSTANCE.getCOMANDOS()) {
            val r = try { habilidad.invoke(pregunta, rama) } catch (e: Exception) { null }
            if (r != null) {
                paso(TipoPaso.HABILIDAD, "Orden directa", "«$nombre»: es una orden, no hace falta el modelo")
                oyente.texto(r)
                rama.memoria.registrarTurno("rama", r)
                return RespuestaRama(r, "", emptyList(), Respaldo.CALCULO, pasos, 0L, 0, false, false)
            }
        }
        var dato: String? = null
        for ((nombre, habilidad) in Skills.INSTANCE.getTODAS()) {
            val r = try { habilidad.invoke(pregunta, rama) } catch (e: Exception) { null }
            if (r != null) {
                paso(TipoPaso.HABILIDAD, "Dato exacto", "la habilidad «$nombre» resolvió: $r")
                dato = r
                break
            }
        }
        val local: List<String> = try { rama.recuperar(pregunta, 3, 0.42) } catch (e: Exception) { null } ?: emptyList()
        if (local.isNotEmpty()) {
            paso(TipoPaso.BASE, "Base propia",
                if (local.size == 1) "1 fragmento de mi base se parece a tu pregunta" else "${local.size} fragmentos de mi base se parecen a tu pregunta")
        }
        // La primera pregunta después de adjuntar se refiere al adjunto aunque no lo nombre.
        val usaAdjunto = adjunto != null && (adjunto.recien || PREGUNTA_POR_ADJUNTO.containsMatchIn(plano))
        if (adjunto != null) adjunto.recien = false
        if (usaAdjunto) paso(TipoPaso.ADJUNTO, "Archivo", "tu pregunta habla del archivo «${adjunto!!.nombre}», que ya analicé")

        val resultados = ArrayList<Resultado>()
        var paginas: Map<String, String> = emptyMap()
        val nivel = ajustes.nivel
        var motivo = motivoParaBuscar(plano, ajustes, dato != null, local.isNotEmpty(), usaAdjunto)
        if (motivo != null && hayRed?.invoke() == false) {
            paso(TipoPaso.AVISO, "Sin internet", "no hay conexión: respondo con el modelo y con lo que aprendí y guardé en el teléfono")
            motivo = null
        }
        if (motivo != null && sigue()) {
            val consulta = consultaDeBusqueda(pregunta, historial)
            paso(TipoPaso.WEB, "Búsqueda web", "$motivo — busco «$consulta»")
            val lugar = if (CLIMA.containsMatchIn(plano)) lugarDelClima(plano) else null
            val fDolar: Future<Resultado?>? = if (DOLAR.containsMatchIn(plano)) buscador.lanzar { buscador.dolar() } else null
            val fClima: Future<Resultado?>? = if (lugar != null) buscador.lanzar { buscador.clima(lugar) } else null
            val fNoticias: Future<List<Resultado>>? = if (NOTICIAS.containsMatchIn(plano)) buscador.lanzar { buscador.noticias(consulta, 5) } else null
            val fWeb: Future<List<Resultado>> = buscador.lanzar { buscador.web(consulta, nivel.resultadosWeb, 8) }
            val fWiki: Future<Resultado?>? = if (esFactual(plano) || nivel >= NivelPensar.ALTO) buscador.lanzar { buscador.wikipedia(consulta, 6) } else null

            // Un solo plazo para todas las consultas: antes se esperaba cada una hasta 9 s
            // por separado y con red lenta las esperas se sumaban.
            val limite = System.currentTimeMillis() + ESPERA_RED * 1000
            var herramienta = false
            esperar(fDolar, limite)?.let {
                resultados.add(it); paso(TipoPaso.HERRAMIENTA, "Cotizaciones", "traje las cotizaciones actuales del dólar"); herramienta = true
            }
            esperar(fClima, limite)?.let {
                resultados.add(it); paso(TipoPaso.HERRAMIENTA, "Clima", "pronóstico de Open-Meteo para «$lugar»"); herramienta = true
            }
            esperar(fNoticias, limite)?.takeIf { it.isNotEmpty() }?.let {
                resultados.addAll(it); paso(TipoPaso.WEB, "Noticias", "${it.size} titulares recientes de Google Noticias")
            }
            var web: List<Resultado> = esperar(fWeb, limite) ?: emptyList()
            if (herramienta) web = web.take(3)
            resultados.addAll(web)
            if (!herramienta) {
                esperar(fWiki, limite)?.let { wiki ->
                    if (resultados.none { it.url == wiki.url }) resultados.add(0, wiki)
                    paso(TipoPaso.WEB, "Wikipedia", wiki.titulo)
                }
            } else {
                fWiki?.cancel(true)
            }
            if (resultados.isEmpty()) paso(TipoPaso.AVISO, "Sin resultados", "la web no respondió (¿hay conexión?)")
            else paso(TipoPaso.WEB, "Resultados", resultados.joinToString("\n") { "· " + it.titulo + "  (" + Html.INSTANCE.dominio(it.url) + ")" })

            if (motor != null && perfil.leerPaginas && nivel.paginasALeer > 0 && web.isNotEmpty() && sigue()) {
                val aLeer = web.filter { !it.url.contains("wikipedia.org") }.take(nivel.paginasALeer)
                if (aLeer.isNotEmpty()) {
                    paso(TipoPaso.LECTURA, "Leyendo páginas", aLeer.joinToString("\n") { "· " + Html.INSTANCE.dominio(it.url) })
                    val leidas = buscador.leer(aLeer, consulta, nivel.caracteresPorPagina)
                    paso(TipoPaso.LECTURA, "Páginas leídas", if (leidas.isEmpty()) "ninguna se dejó leer" else "saqué los párrafos útiles de ${leidas.size}")
                    paginas = leidas
                }
            }
        }
        val fuentes: List<Resultado> = Buscador.INSTANCE.depurar(resultados).ifEmpty {
            val vistos = HashSet<String>(); resultados.filter { vistos.add(it.url) }
        }
        val respaldo = when {
            dato != null -> Respaldo.CALCULO
            fuentes.isNotEmpty() -> Respaldo.WEB
            local.isNotEmpty() -> Respaldo.BASE
            else -> Respaldo.SOLO_MODELO
        }
        val m = motor
        if (dato != null && !usaAdjunto && nivel <= NivelPensar.NORMAL && fuentes.isEmpty() && m != null && sigue()) {
            paso(TipoPaso.HABILIDAD, "Respuesta directa", "el dato exacto alcanza: no hace falta que el modelo lo redacte")
            oyente.texto(dato)
            rama.memoria.registrarTurno("rama", dato)
            return RespuestaRama(dato, "", emptyList(), Respaldo.CALCULO, pasos, 0L, 0, false, false)
        }
        if (m == null || !sigue()) {
            val texto = when {
                !sigue() -> "(detenido)"
                dato != null -> dato
                usaAdjunto -> adjunto!!.contenido?.let { adjunto.resumen + "\n\n" + it.take(1500) } ?: adjunto.resumen
                local.isNotEmpty() -> local.first()
                fuentes.isNotEmpty() -> resumenDeBusqueda(fuentes)
                else -> Identidad.SIN_MODELO
            }
            if (m == null) paso(TipoPaso.AVISO, "Sin modelo", "todavía no hay un modelo cargado: respondo con lo que tengo")
            oyente.texto(texto)
            rama.memoria.registrarTurno("rama", texto)
            return RespuestaRama(texto, "", fuentes, respaldo, pasos, 0L, 0, !sigue(), false)
        }

        val perfil = this.perfil
        var maxRespuesta = ((ajustes.estilo.maxTokens * nivel.factorRespuesta * perfil.factorLargo).toInt())
            .coerceAtMost(perfil.maxTokens).coerceAtLeast(64).coerceAtMost(m.contexto / 3)
        if (m.esCodigo) {
            // RAMA CODE escribe archivos enteros: el largo del estilo de charla los cortaría.
            maxRespuesta = maxOf(maxRespuesta, minOf(if (perfil.maxTokens < 1000) MAX_CODIGO_RAPIDO else MAX_CODIGO, m.contexto / 2))
            if (m.enAhorro) maxRespuesta = minOf(maxRespuesta, MAX_CODIGO_AHORRO)
        } else if (m.enAhorro) maxRespuesta = minOf(maxRespuesta, MAX_RESPUESTA_AHORRO)
        val sistema = sistemaPara(m, ajustes.estilo)
        val recuerdos = try { memoriaExtra?.invoke(pregunta) } catch (e: Exception) { null }
        if (!recuerdos.isNullOrEmpty()) paso(TipoPaso.BASE, "RAMA LEARNING",
            if (recuerdos.contains("CONOCIMIENTO GUARDADO")) "uso lo que aprendí de la web y guardé en el teléfono" else "uso recuerdos verificados que guardaste")
        val contexto = listOfNotNull(recuerdos?.takeIf { it.isNotEmpty() },
            armarContexto(dato, local, if (usaAdjunto) adjunto else null, fuentes, paginas, (m.contexto * 3 / 2).coerceIn(2000, 24000), plano).takeIf { it.isNotEmpty() }).joinToString("\n\n")
        val pedido = (if (m.piensaConThink && nivel.piensa) Identidad.INSTANCE.pedidoDelNivel(nivel) else null) ?: ""
        val sinFuentes = contexto.isEmpty() && esFactual(plano)
        var armado = armarPrompt(m, sistema, historial, contexto, pregunta, pedido, sinFuentes, maxRespuesta,
            if (m.piensaConThink) nivel.presupuesto else 0, ventanaEstable, perfil.maxHistorial)
        if (m.enAhorro && armado.presupuesto > PRESUPUESTO_AHORRO) {
            armado = Armado(armado.prompt, PRESUPUESTO_AHORRO)
            paso(TipoPaso.PRESUPUESTO, "Ahorro de RAM",
                "el modelo está leyendo parte de sus pesos del almacenamiento, así que pienso hasta 256 tokens para no tardar demasiado")
        }
        paso(TipoPaso.MOTOR, "Escribiendo", m.nombre + " · nivel " + nivel.nombre +
            (if (armado.presupuesto > 0) " · hasta ${armado.presupuesto} tokens para pensar" else " · sin razonar") + "\n" + m.info)
        val escrito = escribir(m, armado.prompt, ajustes, armado.presupuesto, maxRespuesta, oyente, { sigue() }) { t, d -> paso(TipoPaso.PRESUPUESTO, t, d) }
        var texto = escrito.respuesta.trim()
        if (texto.isEmpty()) {
            texto = when {
                !sigue() -> "(detenido)"
                dato != null -> dato
                else -> "Me quedé sin palabras. Probá preguntarlo de otra forma o subí el nivel de pensamiento."
            }
            oyente.texto(texto)
        }
        rama.memoria.registrarTurno("rama", texto)
        return RespuestaRama(texto, escrito.pensamiento.trim(), fuentes, respaldo, pasos, escrito.milisPensando, escrito.tokensPensados, !sigue(), true)
    }

    private fun <T> esperar(f: Future<T>?, limite: Long): T? {
        if (f == null) return null
        return try {
            f.get((limite - System.currentTimeMillis()).coerceAtLeast(1L), TimeUnit.MILLISECONDS)
        } catch (e: Exception) {
            f.cancel(true); null
        }
    }

    /** Prompt de sistema; con RAMA CODE agrega cómo entregar el código (así se guarda como archivos). */
    fun sistemaPara(m: ModeloDeLenguaje, estilo: Estilo): String {
        val base = Identidad.INSTANCE.sistema(estilo, Identidad.INSTANCE.fechaDeHoy(java.util.Calendar.getInstance()))
        return if (m.esCodigo) base + "\n\n" + INSTRUCCION_CODIGO else base
    }

    class Escrito(val respuesta: String, val pensamiento: String, val tokensPensados: Int, val milisPensando: Long)

    fun escribir(
        m: ModeloDeLenguaje, promptBase: String, ajustes: AjustesRama, presupuesto: Int, maxRespuesta: Int,
        oyente: OyenteRama, sigue: () -> Boolean, avisar: (String, String) -> Unit
    ): Escrito {
        val piensa = presupuesto > 0
        val creativo = ajustes.estilo.id == Estilos.INSTANCE.getCREATIVO().id
        // Muestreo recomendado para Mellum2.1 (y razonable para cualquier modelo de código): 0.6 / 0.95 / 20;
        // con el estilo Preciso se baja la temperatura para que repita la misma solución.
        val codigo = m.esCodigo && !piensa
        val temperatura = if (piensa) (if (creativo) 0.8f else 0.6f)
            else perfil.temperatura ?: if (codigo) minOf(0.6f, ajustes.estilo.temperatura) else ajustes.estilo.temperatura
        val topP = if (piensa || codigo) 0.95f else ajustes.estilo.topP
        val topK = if (piensa || codigo) 20 else ajustes.estilo.topK
        val apertura = if (!m.piensaConThink) "" else if (piensa) "<think>\n" else "<think>\n\n</think>\n\n"
        val prompt = promptBase + apertura
        val sep = SeparadorPensamiento(piensa)
        val crudo = StringBuilder()
        var tokPensados = 0
        var tokRespuesta = 0
        var agotoPresupuesto = false
        val tope = if (piensa) presupuesto else 512
        val inicio = System.currentTimeMillis()
        var primerTexto = 0L
        val alPensar: (String) -> Unit = { oyente.pensamiento(it) }
        val alResponder: (String) -> Unit = {
            if (primerTexto == 0L) primerTexto = System.currentTimeMillis()
            oyente.texto(it)
        }
        m.generar(prompt, if (piensa) presupuesto + maxRespuesta + 16 else maxRespuesta, temperatura, topP, topK) { frag ->
            if (!sigue()) return@generar false
            crudo.append(frag)
            val estaba = sep.pensando
            sep.procesar(frag, alPensar, alResponder)
            if (estaba || sep.pensando) tokPensados++ else tokRespuesta++
            when {
                sep.terminado -> false
                sep.pensando && tokPensados >= tope -> { agotoPresupuesto = true; false }
                else -> sep.pensando || tokRespuesta < maxRespuesta
            }
        }
        sep.cerrar(alPensar, alResponder)
        if ((agotoPresupuesto || sep.pensando) && sep.respuesta.isEmpty() && sigue()) {
            avisar("Presupuesto de razonamiento",
                if (agotoPresupuesto) "usé los $presupuesto tokens para pensar del nivel ${ajustes.nivel.nombre}: cierro el razonamiento y respondo"
                else "el razonamiento quedó abierto: lo cierro y respondo")
            val cierre = prompt + crudo + (if (crudo.endsWith("\n")) "" else "\n") +
                "\nListo, con esto alcanza. Ahora escribo la respuesta final.\n</think>\n\n"
            sep.pasarARespuesta()
            tokRespuesta = 0
            m.generar(cierre, maxRespuesta, temperatura, topP, topK) { frag ->
                if (!sigue()) return@generar false
                sep.procesar(frag, alPensar, alResponder)
                tokRespuesta++
                !sep.terminado && tokRespuesta < maxRespuesta
            }
            sep.cerrar(alPensar, alResponder)
        }
        val milis = if (piensa) (if (primerTexto > 0) primerTexto else System.currentTimeMillis()) - inicio else 0L
        return Escrito(sep.respuesta.toString(), sep.pensamiento.toString(), tokPensados, milis)
    }

    class Armado(val prompt: String, val presupuesto: Int)

    fun armarContexto(dato: String?, local: List<String>, adjunto: Adjunto?, fuentes: List<Resultado>, paginas: Map<String, String>,
                      maxContenido: Int = 6000, plano: String = ""): String {
        val sb = StringBuilder()
        if (dato != null) sb.append("DATO VERIFICADO (calculado por una herramienta exacta):\n").append(dato).append("\n\n")
        if (adjunto != null) {
            // Los datos técnicos (cámara, fecha, resolución…) sólo si se preguntan: si no, el modelo
            // los repite en vez de contestar lo que se le preguntó.
            val tecnicos = !plano.isEmpty() && PREGUNTA_POR_DATOS.containsMatchIn(plano)
            val esImagen = adjunto.tipo == "imagen"
            sb.append("ARCHIVO ADJUNTO «").append(adjunto.nombre).append("» (").append(adjunto.tipo).append("). ")
                .append("Respondé exactamente lo que el usuario pregunta sobre él; no lo describas entero ni des datos técnicos que no pidió.\n")
            if (tecnicos || plano.isEmpty()) for ((k, v) in adjunto.datos) sb.append("- ").append(k).append(": ").append(v).append('\n')
            if (!esImagen || tecnicos || plano.isEmpty()) sb.append(adjunto.resumen.take(1500)).append("\n")
            sb.append('\n')
            val contenido = adjunto.contenido
            if (!contenido.isNullOrBlank()) {
                sb.append(when (adjunto.tipo) {
                    "imagen" -> "LO QUE RAMA VISIÓN YA VIO EN LA IMAGEN (usalo como si la vieras):\n"
                    "pdf", "documento" -> "TEXTO DEL DOCUMENTO:\n"
                    else -> "CONTENIDO DEL ARCHIVO:\n"
                })
                sb.append(if (contenido.length > maxContenido) contenido.take(maxContenido) + "\n[… sigue; mostré los primeros $maxContenido caracteres]" else contenido)
                    .append("\n\n")
            }
        }
        if (local.isNotEmpty()) {
            sb.append("DE LA BASE PROPIA DE RAMA:\n")
            for (l in local) sb.append("- ").append(l).append('\n')
            sb.append('\n')
        }
        if (fuentes.isNotEmpty()) {
            sb.append("RESULTADOS WEB (consultados hoy):\n")
            fuentes.forEachIndexed { i, r ->
                sb.append('[').append(i + 1).append("] ").append(r.titulo).append('\n')
                if (r.resumen.isNotBlank()) sb.append(r.resumen.take(420)).append('\n')
                sb.append("Fuente: ").append(r.url).append("\n\n")
            }
        }
        if (paginas.isNotEmpty()) {
            sb.append("PÁGINAS LEÍDAS (fragmentos relevantes):\n")
            for ((url, texto) in paginas) {
                val i = fuentes.indexOfFirst { it.url == url }
                sb.append(if (i >= 0) "[${i + 1}] " else "").append(Html.INSTANCE.dominio(url)).append(":\n").append(texto).append("\n\n")
            }
        }
        return sb.toString().trim()
    }

    fun ajustarAlContexto(
        m: ModeloDeLenguaje, sistema: String, historialCompleto: List<Mensaje>, contextoCompleto: String,
        pregunta: String, pedido: String, sinFuentes: Boolean, maxRespuesta: Int, nivel: NivelPensar
    ): Armado = armarPrompt(m, sistema, historialCompleto, contextoCompleto, pregunta, pedido, sinFuentes, maxRespuesta,
        if (m.piensaConThink) nivel.presupuesto else 0, ventanaEstable)

    fun motivoParaBuscar(plano: String, ajustes: AjustesRama, hayDato: Boolean, hayLocal: Boolean, usaAdjunto: Boolean): String? {
        if (!ajustes.buscarWeb) return null
        if (PIDE_BUSCAR.containsMatchIn(plano)) return "me lo pediste"
        if (!ajustes.estilo.buscaEnWeb || hayDato || usaAdjunto) return null
        val palabras = plano.split(' ').count { it.isNotBlank() }
        if (DOLAR.containsMatchIn(plano) || CLIMA.containsMatchIn(plano)) return "es un dato que cambia todos los días"
        if (NECESITA_ACTUALIDAD.containsMatchIn(plano) && !CHARLA.containsMatchIn(plano)) return "la pregunta depende de datos actuales"
        if (esFactual(plano)) return "es una pregunta de datos y prefiero traer la fuente antes que confiar en la memoria"
        if (ajustes.nivel >= NivelPensar.ALTO && palabras >= 4 && !CHARLA.containsMatchIn(plano))
            return "en nivel ${ajustes.nivel.nombre} verifico en la web antes de responder"
        if (hayLocal || palabras < 4 || ajustes.nivel == NivelPensar.BAJO || !PARECE_CONSULTA.containsMatchIn(plano) || CHARLA.containsMatchIn(plano)) return null
        return "no tengo nada parecido en mi base"
    }

    fun esFactual(plano: String): Boolean =
        !CHARLA.containsMatchIn(plano) && PIDE_HECHO.containsMatchIn(plano) && plano.split(' ').size >= 3

    fun consultaDeBusqueda(pregunta: String, historial: List<Mensaje>): String {
        val signos = Regex("[¿?¡!]")
        val espacios = Regex("\\s+")
        var c = espacios.replace(MULETILLAS.replace(signos.replace(pregunta.trim(), " "), " "), " ").trim()
        if (c.isEmpty()) c = pregunta.trim()
        if (c.split(' ').size <= 3) {
            val previa = historial.lastOrNull { it.rol == "user" }?.contenido
            if (previa != null && previa.length < 200) c = MULETILLAS.replace(signos.replace(previa, " "), " ").trim() + " " + c
        }
        return espacios.replace(c, " ").take(160)
    }

    fun lugarDelClima(plano: String): String? {
        val m = Regex("\\b(?:en|de|para|por)\\s+([a-zñ][a-zñ ]{1,40}?)(?:\\s+(?:hoy|manana|ahora|esta semana|este fin de semana|el finde|pasado manana))?\\s*$").find(plano) ?: return null
        val l = m.groupValues[1].trim()
        if (l.isEmpty() || l in setOf("hoy", "manana", "la semana", "el dia")) return null
        return l
    }

    fun resumenDeBusqueda(resultados: List<Resultado>): String {
        val sb = StringBuilder("Todavía no tengo el modelo Rama descargado para redactarte una respuesta, pero busqué en la web y encontré esto:\n\n")
        resultados.take(6).forEachIndexed { i, r ->
            sb.append("**").append(i + 1).append(". ").append(r.titulo).append("**\n")
            if (r.resumen.isNotBlank()) sb.append(r.resumen.take(300)).append('\n')
            sb.append('\n')
        }
        sb.append("Las fuentes están abajo. Bajá el modelo desde **Modelo** y la próxima vez te lo explico yo.")
        return sb.toString()
    }

    companion object INSTANCE {
        const val CARACTERES_POR_TOKEN = 3.2
        const val ESPERA_RED = 9L
        const val MAX_HISTORIAL = 8
        const val MIN_HISTORIAL = 4
        const val BLOQUE_HISTORIAL = 8
        const val PENSAMIENTO_VACIO = "<think>\n\n</think>\n\n"
        const val MAX_RESPUESTA_AHORRO = 450
        const val MAX_CODIGO = 3072
        const val MAX_CODIGO_RAPIDO = 1024
        const val MAX_CODIGO_AHORRO = 1536
        const val INSTRUCCION_CODIGO = "Sos RAMA CODE, especialista en programación. Cuando escribas código, entregalo completo y listo para usar " +
            "(sin «...» ni partes omitidas). Poné cada archivo en su propio bloque ``` con el lenguaje, y en la línea anterior escribí " +
            "el nombre del archivo en negrita, por ejemplo **index.html**. Explicá lo justo, en español."
        const val PRESUPUESTO_AHORRO = 256

        @JvmField val PIDE_BUSCAR = Regex("\\b(busca|buscar|buscame|busques|googlea|googleame|investiga|chequea|fijate en (internet|la web|google)|en la web|en internet|en google)\\b")
        @JvmField val PIDE_HECHO = Regex("\\b(quien|quienes|cuando|donde|cuantos?|cuantas?|cual|cuales|que ano|en que ano|que fecha|de que|por que|como se llama|nombre de|autor de|invento|descubrio|gano|fundo|escribio|nacio|murio|capital de|poblacion|altura de|distancia|precio|cuesta|vale)\\b")
        @JvmField val CHARLA = Regex("\\b(hola|buenas|gracias|chau|como estas|como andas|contame un chiste|chiste|escribi|escribime|inventa|imagina|un cuento|un poema|una historia|que opinas|que te parece|ayudame a|traduci|resumi|redacta|corregi|programa|codigo|funcion en)\\b")
        @JvmField val NECESITA_ACTUALIDAD = Regex("\\b(hoy|ahora|actual|actualmente|ultimo|ultima|ultimos|ultimas|reciente|recientes|noticia|noticias|precio|precios|cotizacion|dolar|quien es|quien gano|quien fue|cuando (sale|salio|es|juega)|resultado|partido|elecciones|clima|pronostico|20[2-9][0-9])\\b")
        @JvmField val PARECE_CONSULTA = Regex("\\b(que es|que son|que significa|como funciona|como se|para que sirve|diferencia entre|historia de|informacion sobre|datos de|explicame)\\b")
        @JvmField val DOLAR = Regex("\\b(dolar|dolares|blue|cotizacion|mep|ccl|contado con liqui)\\b")
        @JvmField val CLIMA = Regex("\\b(clima|pronostico|temperatura|llueve|llover|lluvia|hace frio|hace calor)\\b")
        @JvmField val NOTICIAS = Regex("\\b(noticia|noticias|novedades|ultimo momento|que paso|que esta pasando|actualidad)\\b")
        @JvmField val PREGUNTA_POR_ADJUNTO = Regex("\\b(archivo|foto|fotito|imagen|captura|pdf|video|adjunt\\w*|documento|planilla|hoja|diapositiva\\w*|codigo|texto|esto|esta|este|eso|ahi|que (dice|hay|ves|se ve|aparece)|lo que te (mande|pase))\\b")
        /** La pregunta pide datos técnicos del archivo (cámara, fecha, tamaño…). Sobre texto normalizado. */
        @JvmField val PREGUNTA_POR_DATOS = Regex("\\b(camara|celular|telefono|movil|con que (la )?(saco|sacaron|tomo|tomaron)|que (celu|celular|telefono|camara)|exif|metadato\\w*|resolucion|pixeles|megapixel\\w*|cuando (la |lo )?(saco|sacaron|tomo|tomaron|hizo|hicieron|creo|crearon)|fecha|gps|coordenadas|cuanto pesa|peso del|tamano del archivo|que formato|duracion|cuantas paginas|fps)\\b")

        /** Saca el «📎 nombre» con el que se muestra un mensaje que llevó un adjunto. */
        @JvmStatic
        fun sinMarcaDeAdjunto(texto: String): String {
            if (!texto.startsWith(MARCA_ADJUNTO)) return texto
            val i = texto.indexOf('\n')
            return if (i < 0) "" else texto.substring(i + 1).trim()
        }

        const val MARCA_ADJUNTO = "📎 "

        @JvmField val MULETILLAS = Regex("(?i)^\\s*(rama[,\\s]+)?((por favor|porfa)\\s+)?(busca(me)?|buscar|googlea(me)?|investiga|fijate|decime|contame|me (podes|podrias) decir|quiero saber|sabes|necesito saber)\\b( (en|por) (internet|la web|google))?( (si|que|sobre|acerca de))?")

        /**
         * Arma el prompt final respetando el contexto del modelo.
         *
         * [ventanaEstable] = false reproduce la 4.1: siempre los últimos 8 mensajes, así
         * que a partir del 5.º turno la ventana se corre de a un turno y el prefijo
         * cambia en cada mensaje (la caché KV no sirve y se reevalúa todo el historial).
         * true: la ventana arranca en un múltiplo de [BLOQUE_HISTORIAL] mensajes y sólo
         * salta cada 4 turnos; entre saltos el prefijo (sistema + historial) es idéntico
         * y el motor reusa la caché KV, evaluando sólo la última respuesta y la pregunta.
         */
        @JvmStatic
        fun armarPrompt(
            m: ModeloDeLenguaje, sistema: String, historialCompleto: List<Mensaje>, contextoCompleto: String,
            pregunta: String, pedido: String, sinFuentes: Boolean, maxRespuesta: Int, presupuestoNivel: Int,
            ventanaEstable: Boolean, maxHistorial: Int = MAX_HISTORIAL
        ): Armado {
            val disponible = m.contexto - maxRespuesta - 48
            val presupuesto = presupuestoNivel
            val reserva = if (presupuesto > 0) minOf(presupuesto, 200) else 0
            val ventana = if (ventanaEstable) {
                val n = historialCompleto.size
                // Con maxHistorial = 8 es exactamente ((n - 4) / 8) * 8: la ventana salta en bloques.
                val bloque = maxHistorial.coerceAtLeast(2)
                val inicio = if (n <= bloque) 0 else ((n - bloque / 2) / bloque) * bloque
                historialCompleto.subList(minOf(inicio, n), n)
            } else historialCompleto.takeLast(maxHistorial)
            var hist: List<Mensaje> = ventana.map { Mensaje(it.rol, recortar(it.contenido, 1500)) }
            hist = hist.dropWhile { it.rol != "user" }
            var ctx = contextoCompleto

            fun ultimo(): String {
                val sb = StringBuilder()
                if (ctx.isNotEmpty()) sb.append(ctx).append("\n\n---\n")
                else if (sinFuentes) sb.append("(Para esta pregunta no hay fuentes ni datos verificados: respondé sólo lo que sepas con seguridad y, si dudás de una fecha, cifra o nombre, decilo.)\n\n")
                if (pedido.isNotEmpty()) sb.append(pedido).append('\n')
                sb.append(if (ctx.isEmpty() && pedido.isEmpty()) "" else "Pregunta: ")
                sb.append(pregunta)
                return sb.toString()
            }
            fun armar(): String {
                val lista = ArrayList<Mensaje>()
                lista.add(Mensaje("system", sistema))
                if (ventanaEstable && m.piensaConThink) {
                    // Las respuestas previas se generaron después de "<think>\n\n</think>\n\n":
                    // renderizarlas igual mantiene idénticos los tokens que ya están en la caché KV.
                    hist.forEach { lista.add(if (it.rol == "assistant") Mensaje(it.rol, PENSAMIENTO_VACIO + it.contenido) else it) }
                } else {
                    lista.addAll(hist)
                }
                lista.add(Mensaje("user", ultimo()))
                if (m.esChatML) return chatML(lista)
                return m.formatearNativo(lista).ifEmpty { chatML(lista) }
            }

            var prompt = armar()
            while (tokens(prompt) + reserva > disponible && hist.isNotEmpty()) {
                hist = hist.drop(2).dropWhile { it.rol != "user" }
                prompt = armar()
            }
            if (tokens(prompt) + reserva > disponible && ctx.isNotEmpty()) {
                val sobra = ((tokens(prompt) + reserva - disponible) * CARACTERES_POR_TOKEN).toInt() + 200
                ctx = ctx.take(maxOf(400, ctx.length - sobra)) + "\n[…]"
                prompt = armar()
            }
            var pres = 0
            if (presupuesto != 0) {
                val p = minOf(presupuesto, disponible - tokens(prompt))
                if (p >= 96) pres = p
            }
            return Armado(prompt, pres)
        }

        fun tokens(texto: String): Int = (texto.length / CARACTERES_POR_TOKEN).toInt() + 8

        fun chatML(mensajes: List<Mensaje>): String {
            val sb = StringBuilder()
            for (m in mensajes) sb.append("<|im_start|>").append(m.rol).append('\n').append(m.contenido).append("<|im_end|>\n")
            sb.append("<|im_start|>assistant\n")
            return sb.toString()
        }

        fun recortar(texto: String, maximo: Int): String =
            if (texto.length <= maximo) texto else texto.take(maximo).substringBeforeLast(' ') + " […]"
    }
}

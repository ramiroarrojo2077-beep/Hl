package ar.rama.ai.coder

/**
 * Saca los archivos de código de una respuesta en Markdown (bloques ``` o ~~~).
 * Lógica pura, sin Android: se prueba en la JVM.
 *
 * El nombre del archivo se toma, en este orden, de:
 *  1. la línea del bloque: ```python main.py, ```js title="app.js", ```file:index.html
 *  2. un comentario en la primera línea del código: # main.py, // src/App.js, <!-- index.html -->
 *  3. el texto justo antes del bloque: **main.py**, `main.py`, «Archivo: main.py», ### main.py
 *  4. si no hay nada, codigo-N con la extensión del lenguaje (o deducida del contenido).
 *
 * No se guardan como archivo los bloques que son comandos sueltos (```bash de una o
 * dos líneas sin nombre) ni salidas de programa (```text / ```output sin nombre).
 */
object ExtractorCodigo {

    data class Bloque(
        /** Ruta relativa saneada (p. ej. "src/main.py"). */
        val nombre: String,
        /** Lenguaje normalizado ("python", "html", …) o "" si no se sabe. */
        val lenguaje: String,
        val contenido: String,
        /** true si el nombre vino de la respuesta (no fue inventado). */
        val nombreDado: Boolean
    )

    private val EXT = linkedMapOf(
        "python" to "py", "py" to "py", "python3" to "py",
        "javascript" to "js", "js" to "js", "node" to "js", "mjs" to "mjs",
        "typescript" to "ts", "ts" to "ts", "tsx" to "tsx", "jsx" to "jsx",
        "java" to "java", "kotlin" to "kt", "kt" to "kt", "kts" to "kts",
        "c" to "c", "h" to "h", "cpp" to "cpp", "c++" to "cpp", "cc" to "cpp", "cxx" to "cpp", "hpp" to "hpp",
        "csharp" to "cs", "cs" to "cs", "c#" to "cs",
        "go" to "go", "golang" to "go", "rust" to "rs", "rs" to "rs",
        "ruby" to "rb", "rb" to "rb", "php" to "php", "swift" to "swift", "dart" to "dart",
        "lua" to "lua", "r" to "r", "perl" to "pl", "pl" to "pl", "scala" to "scala",
        "haskell" to "hs", "hs" to "hs", "elixir" to "ex", "clojure" to "clj", "julia" to "jl",
        "html" to "html", "htm" to "html", "xml" to "xml", "svg" to "svg",
        "css" to "css", "scss" to "scss", "sass" to "sass", "less" to "less",
        "vue" to "vue", "svelte" to "svelte",
        "json" to "json", "jsonc" to "json", "yaml" to "yml", "yml" to "yml", "toml" to "toml", "ini" to "ini",
        "sql" to "sql", "sqlite" to "sql", "mysql" to "sql", "postgresql" to "sql", "plpgsql" to "sql",
        "bash" to "sh", "sh" to "sh", "shell" to "sh", "zsh" to "sh",
        "powershell" to "ps1", "ps1" to "ps1", "bat" to "bat", "batch" to "bat", "cmd" to "bat",
        "markdown" to "md", "md" to "md", "csv" to "csv", "tex" to "tex", "latex" to "tex",
        "gradle" to "gradle", "groovy" to "groovy", "arduino" to "ino", "ino" to "ino",
        "asm" to "asm", "nasm" to "asm", "graphql" to "graphql", "proto" to "proto", "protobuf" to "proto",
        "solidity" to "sol", "sol" to "sol", "matlab" to "m", "objectivec" to "m", "objc" to "m",
        "txt" to "txt", "text" to "txt", "plaintext" to "txt"
    )
    /** Archivos sin extensión que se reconocen por nombre. */
    private val NOMBRES_ESPECIALES = mapOf("dockerfile" to "Dockerfile", "makefile" to "Makefile", "procfile" to "Procfile")
    private val SALIDAS = setOf("text", "txt", "plaintext", "output", "console", "terminal", "log", "salida")
    private val COMANDOS = setOf("bash", "sh", "shell", "zsh", "console", "terminal", "powershell", "ps1", "cmd", "bat")

    private val EXTENSIONES_CONOCIDAS: Set<String> = EXT.values.toSet() + setOf("cfg", "conf", "env", "lock", "properties", "gitignore", "htaccess", "jsonl", "mod", "sum")

    // nombre de archivo: segmentos de ruta con letras, números, _ - . y una extensión
    private val RE_ARCHIVO = Regex("""(?:[A-Za-z0-9_\-]+/)*[A-Za-z0-9_\-][A-Za-z0-9_\-.]*\.[A-Za-z0-9]{1,10}""")
    private val RE_ATRIBUTO = Regex("""(?:title|file|filename|name|archivo|path)\s*[=:]\s*["']?([^"'\s]+)["']?""", RegexOption.IGNORE_CASE)
    private val RE_COMENTARIO = Regex(
        """^\s*(?:#|//|--|;|%|/\*|<!--|\{/\*)\s*(?:(?:archivo|file|filename|nombre|ruta|path)\s*:\s*)?([^\s*>]+?)\s*(?:\*/|-->|\*/\})?\s*$""",
        RegexOption.IGNORE_CASE
    )

    @JvmStatic
    fun extraer(markdown: String): List<Bloque> {
        val lineas = markdown.replace("\r\n", "\n").split('\n')
        val salida = ArrayList<Bloque>()
        val usados = HashSet<String>()
        var i = 0
        var n = 0
        while (i < lineas.size) {
            val apertura = abre(lineas[i])
            if (apertura == null) { i++; continue }
            val (marca, info) = apertura
            val desde = i + 1
            var j = desde
            while (j < lineas.size && !cierra(lineas[j], marca)) j++
            val codigo = lineas.subList(desde, minOf(j, lineas.size)).joinToString("\n").trimEnd()
            val previo = textoPrevio(lineas, i)
            i = j + 1
            val b = armar(info, codigo, previo, n + 1) ?: continue
            n++
            salida.add(b.copy(nombre = unico(b.nombre, usados)))
        }
        return salida
    }

    /** ``` o ~~~ (3 o más) con hasta 3 espacios delante: devuelve (marca, info). */
    private fun abre(linea: String): Pair<String, String>? {
        val t = linea.trimStart()
        if (linea.length - t.length > 3) return null
        val c = t.firstOrNull() ?: return null
        if (c != '`' && c != '~') return null
        val largo = t.takeWhile { it == c }.length
        if (largo < 3) return null
        val info = t.substring(largo).trim()
        if (c == '`' && info.contains('`')) return null
        return c.toString().repeat(largo) to info
    }

    private fun cierra(linea: String, marca: String): Boolean {
        val t = linea.trim()
        return t.length >= marca.length && t.all { it == marca[0] }
    }

    /** Las dos últimas líneas con texto antes del bloque (para «**main.py**:»). */
    private fun textoPrevio(lineas: List<String>, apertura: Int): String {
        val r = ArrayList<String>()
        var k = apertura - 1
        while (k >= 0 && r.size < 2) {
            val l = lineas[k].trim()
            if (abre(l) != null) break
            if (l.isNotEmpty()) r.add(0, l) else if (r.isNotEmpty()) break
            k--
        }
        return r.joinToString("\n")
    }

    private fun armar(info: String, codigo: String, previo: String, numero: Int): Bloque? {
        if (codigo.isBlank()) return null
        val palabras = info.split(Regex("""[\s{}]+""")).filter { it.isNotBlank() }
        var lenguaje = palabras.firstOrNull()?.lowercase()?.substringBefore(':')?.removePrefix(".").orEmpty()
        var nombre: String? = null
        // 1. la línea del bloque
        RE_ATRIBUTO.find(info)?.groupValues?.get(1)?.let { nombre = archivoValido(it) }
        if (nombre == null) {
            // ```python:main.py o ```main.py
            val primera = palabras.firstOrNull().orEmpty()
            if (primera.contains(':')) nombre = archivoValido(primera.substringAfter(':'))
            if (nombre == null) for (p in palabras) { archivoValido(p)?.let { nombre = it }; if (nombre != null) break }
            if (nombre != null && lenguaje.contains('.')) lenguaje = ""
        }
        var cuerpo = codigo
        // 2. comentario con el nombre en la primera línea
        if (nombre == null) {
            val primeraLinea = codigo.lineSequence().first()
            RE_COMENTARIO.matchEntire(primeraLinea)?.groupValues?.get(1)?.let { nombre = archivoValido(it) }
        }
        // 3. el texto de antes
        if (nombre == null && previo.isNotBlank()) nombre = nombreEnTexto(previo)
        val nombreDado = nombre != null
        if (lenguaje.isEmpty() || EXT[lenguaje] == null && NOMBRES_ESPECIALES[lenguaje] == null) {
            val porNombre = nombre?.substringAfterLast('.', "")?.lowercase()
            lenguaje = when {
                porNombre != null && porNombre.isNotEmpty() && EXT.containsKey(porNombre) -> porNombre
                lenguaje.isNotEmpty() && !SALIDAS.contains(lenguaje) -> lenguaje
                else -> if (SALIDAS.contains(lenguaje)) lenguaje else adivinar(cuerpo)
            }
        }
        val lineasUtiles = cuerpo.lineSequence().count { it.isNotBlank() }
        if (!nombreDado) {
            // Comandos sueltos y salidas de programa no son archivos.
            if (COMANDOS.contains(lenguaje) && lineasUtiles <= 2) return null
            if (SALIDAS.contains(lenguaje)) return null
            if (lenguaje.isEmpty() && lineasUtiles <= 2) return null
        }
        val final = nombre ?: run {
            NOMBRES_ESPECIALES[lenguaje] ?: ("codigo-$numero." + (EXT[lenguaje] ?: "txt"))
        }
        cuerpo = cuerpo.trimEnd() + "\n"
        return Bloque(final, normalizar(lenguaje), cuerpo, nombreDado)
    }

    private fun normalizar(l: String): String = when (l) {
        "py", "python3" -> "python"; "js", "node", "mjs" -> "javascript"; "ts" -> "typescript"; "kt", "kts" -> "kotlin"
        "c++", "cc", "cxx" -> "cpp"; "cs", "c#" -> "csharp"; "rs" -> "rust"; "rb" -> "ruby"; "yml" -> "yaml"
        "sh", "shell", "zsh" -> "bash"; "md" -> "markdown"; "htm" -> "html"; "golang" -> "go"
        else -> l
    }

    /** Busca un nombre de archivo en el texto que precede al bloque. */
    private fun nombreEnTexto(t: String): String? {
        // entre `…`, **…**, «…», "…"
        val marcados = Regex("""`([^`]+)`|\*\*([^*]+)\*\*|«([^»]+)»|"([^"]+)"""").findAll(t)
            .map { m -> m.groupValues.drop(1).firstOrNull { it.isNotEmpty() }.orEmpty() }.toList()
        for (m in marcados.asReversed()) archivoValido(m.trim().trimEnd(':'))?.let { return it }
        // «Archivo: main.py», «### main.py», «main.py:»
        val limpio = t.lines().last().trim().trimStart('#', ' ', '-', '*').trimEnd(':', ' ')
        archivoValido(limpio)?.let { return it }
        Regex("""(?:archivo|file|fichero|nombre)\s*:?\s*([^\s,;:()]+)""", RegexOption.IGNORE_CASE).find(t)?.let { m ->
            archivoValido(m.groupValues[1].trimEnd('.'))?.let { return it }
        }
        return null
    }

    /** Devuelve una ruta relativa segura si [s] parece un nombre de archivo de código. */
    @JvmStatic
    fun archivoValido(s0: String): String? {
        var s = s0.trim().trim('`', '*', '"', '\'', '«', '»', '(', ')', ',', ':').replace('\\', '/')
        s = s.removePrefix("./")
        while (s.startsWith("/")) s = s.substring(1)
        if (s.isEmpty() || s.length > 120) return null
        val base = s.substringAfterLast('/')
        if (NOMBRES_ESPECIALES.containsKey(base.lowercase())) return sanear(s)
        if (base.startsWith(".") && base.length > 1 && base.count { it == '.' } == 1) {
            return if (EXTENSIONES_CONOCIDAS.contains(base.substring(1).lowercase())) sanear(s) else null
        }
        if (!RE_ARCHIVO.matches(s)) return null
        val ext = base.substringAfterLast('.', "").lowercase()
        if (!EXTENSIONES_CONOCIDAS.contains(ext)) return null
        // "1.5" o "v2.0" no son archivos
        if (base.substringBeforeLast('.').all { it.isDigit() || it == '.' }) return null
        return sanear(s)
    }

    private fun sanear(s: String): String? {
        val partes = s.split('/').filter { it.isNotEmpty() && it != "." }
        if (partes.any { it == ".." }) return null
        val r = partes.joinToString("/") { p -> p.map { c -> if (c.isLetterOrDigit() || c in "._-") c else '_' }.joinToString("") }
        return r.ifEmpty { null }
    }

    private fun unico(nombre: String, usados: MutableSet<String>): String {
        if (usados.add(nombre.lowercase())) return nombre
        val punto = nombre.lastIndexOf('.').takeIf { it > nombre.lastIndexOf('/') + 0 } ?: -1
        val base = if (punto > 0) nombre.substring(0, punto) else nombre
        val ext = if (punto > 0) nombre.substring(punto) else ""
        var k = 2
        while (!usados.add("$base-$k$ext".lowercase())) k++
        return "$base-$k$ext"
    }

    /** Lenguaje probable de un bloque sin etiqueta. "" si no se reconoce. */
    @JvmStatic
    fun adivinar(c: String): String {
        val t = c.trimStart()
        val primeras = t.lineSequence().take(12).joinToString("\n")
        return when {
            t.startsWith("<!DOCTYPE html", true) || t.startsWith("<html", true) -> "html"
            t.startsWith("<?php") -> "php"
            t.startsWith("<?xml") -> "xml"
            t.startsWith("#!/bin/bash") || t.startsWith("#!/bin/sh") || t.startsWith("#!/usr/bin/env bash") -> "bash"
            t.startsWith("#!/usr/bin/env python") || t.startsWith("#!/usr/bin/python") -> "python"
            t.startsWith("#!/usr/bin/env node") -> "javascript"
            Regex("""^\s*#include\s*[<"]""", RegexOption.MULTILINE).containsMatchIn(primeras) ->
                if (Regex("""std::|cout|class\s|template\s*<|namespace\s""").containsMatchIn(t)) "cpp" else "c"
            Regex("""^\s*package\s+[\w.]+\s*$""", RegexOption.MULTILINE).containsMatchIn(primeras) && Regex("""\bfun\s+\w+""").containsMatchIn(t) -> "kotlin"
            Regex("""^\s*package\s+\w+\s*$""", RegexOption.MULTILINE).containsMatchIn(primeras) && Regex("""\bfunc\s+\w+""").containsMatchIn(t) -> "go"
            Regex("""\bpublic\s+(static\s+)?(class|void|interface)\b""").containsMatchIn(t) && t.contains(";") -> "java"
            Regex("""\busing\s+System\b|\bnamespace\s+\w+\s*\{""").containsMatchIn(t) -> "csharp"
            Regex("""^\s*fn\s+\w+\s*\(|\blet\s+mut\b|println!\(""", RegexOption.MULTILINE).containsMatchIn(t) -> "rust"
            Regex("""^\s*(def|class)\s+\w+.*:\s*$|^\s*(from\s+[\w.]+\s+)?import\s+[\w.]+(\s+as\s+\w+)?\s*$|\bprint\(""", RegexOption.MULTILINE).containsMatchIn(t) &&
                !t.contains(";\n") && !t.contains("{\n") -> "python"
            Regex("""\b(const|let|var)\s+\w+\s*=|\bfunction\s+\w+\s*\(|=>\s*\{|console\.log\(|document\.|require\(""").containsMatchIn(t) -> "javascript"
            Regex("""^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE\s+TABLE|ALTER\s+TABLE)\b""", setOf(RegexOption.IGNORE_CASE, RegexOption.MULTILINE)).containsMatchIn(primeras) -> "sql"
            Regex("""^\s*[.#]?[\w-]+(\s*[.#:][\w-]+)*\s*\{\s*$""", RegexOption.MULTILINE).containsMatchIn(primeras) && Regex("""^\s*[\w-]+\s*:\s*[^;]+;\s*$""", RegexOption.MULTILINE).containsMatchIn(t) -> "css"
            (t.startsWith("{") && t.trimEnd().endsWith("}") || t.startsWith("[") && t.trimEnd().endsWith("]")) && Regex(""""\w+"\s*:""").containsMatchIn(t) -> "json"
            else -> ""
        }
    }

    /** Extensión del archivo (sin punto) o "". */
    @JvmStatic fun extension(nombre: String): String = nombre.substringAfterLast('/').substringAfterLast('.', "").lowercase()
}

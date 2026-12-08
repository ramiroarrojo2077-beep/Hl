package ar.rama.ai.aprendizaje

import ar.rama.ai.motor.Texto
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.sqrt

/**
 * Representación vectorial local y liviana de un texto para buscar recuerdos
 * parecidos: palabras normalizadas (sin tildes, con raíz simple) + trigramas de
 * letras, proyectados por hashing a [DIM] dimensiones y normalizados (coseno).
 *
 * Es similitud de contenido sin red neuronal: encuentra "me gusta el café" al
 * preguntar "¿qué café me recomendás?" y tolera faltas de ortografía y plurales,
 * pero NO entiende sinónimos lejanos ("auto" ≠ "vehículo"). Se eligió así porque
 * corre en microsegundos, no necesita el modelo cargado y no suma latencia al
 * tiempo hasta la primera palabra.
 */
object Vectorizador {
    const val DIM = 512

    private val VACIAS = setOf(
        "el", "la", "los", "las", "un", "una", "unos", "unas", "de", "del", "al", "a", "en", "y", "o", "que", "por",
        "para", "con", "sin", "se", "su", "sus", "lo", "le", "les", "me", "mi", "mis", "te", "tu", "tus", "es", "son",
        "fue", "ser", "esta", "este", "esto", "eso", "esa", "ese", "como", "mas", "pero", "si", "no", "ya", "muy",
        "hay", "yo", "vos", "usted", "nos", "the", "and", "of", "to", "is", "in"
    )

    fun palabras(texto: String): List<String> =
        Texto.INSTANCE.normalizar(texto).split(Regex("[^a-z0-9ñ]+")).filter { it.length >= 2 && it !in VACIAS }.map { raiz(it) }

    /** Raíz muy simple: quita plurales y algunos sufijos comunes del español. */
    fun raiz(p: String): String {
        if (p.length <= 4) return p
        for (suf in listOf("mente", "ciones", "cion", "es", "s")) {
            if (p.endsWith(suf) && p.length - suf.length >= 3) return p.dropLast(suf.length)
        }
        return p
    }

    fun vector(texto: String): FloatArray {
        val v = FloatArray(DIM)
        val ps = palabras(texto)
        for (p in ps) {
            sumar(v, "w:$p", 1.0f)
            val s = " $p "
            for (i in 0..s.length - 3) sumar(v, "t:" + s.substring(i, i + 3), 0.35f)
        }
        for (i in 0 until ps.size - 1) sumar(v, "b:" + ps[i] + "_" + ps[i + 1], 0.6f)
        var n = 0.0
        for (x in v) n += x * x
        val norma = sqrt(n).toFloat()
        if (norma > 0f) for (i in v.indices) v[i] /= norma
        return v
    }

    private fun sumar(v: FloatArray, clave: String, peso: Float) {
        val h = clave.hashCode()
        val i = (h and 0x7fffffff) % DIM
        v[i] += if ((h ushr 31) == 0) peso else -peso
    }

    fun coseno(a: FloatArray, b: FloatArray): Float {
        var s = 0f
        for (i in 0 until minOf(a.size, b.size)) s += a[i] * b[i]
        return s
    }

    fun aBytes(v: FloatArray): ByteArray {
        val bb = ByteBuffer.allocate(v.size * 4).order(ByteOrder.LITTLE_ENDIAN)
        v.forEach { bb.putFloat(it) }
        return bb.array()
    }

    fun deBytes(b: ByteArray?): FloatArray? {
        if (b == null || b.size != DIM * 4) return null
        val bb = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN)
        return FloatArray(DIM) { bb.getFloat() }
    }
}

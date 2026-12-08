package ar.rama.ai.motor

import java.io.BufferedInputStream
import java.io.DataInputStream
import java.io.EOFException
import java.io.File
import java.io.FileInputStream
import java.io.InputStream

/**
 * Lector mínimo de la cabecera GGUF (metadatos clave/valor). Reescrito a mano
 * desde la 4.1.0 con el mismo comportamiento; no carga tensores.
 */
object Gguf {
    const val T_UINT8 = 0; const val T_INT8 = 1; const val T_UINT16 = 2; const val T_INT16 = 3
    const val T_UINT32 = 4; const val T_INT32 = 5; const val T_FLOAT32 = 6; const val T_BOOL = 7
    const val T_STRING = 8; const val T_ARRAY = 9; const val T_UINT64 = 10; const val T_INT64 = 11
    const val T_FLOAT64 = 12

    fun leer(archivo: File): InfoGguf? = try {
        FileInputStream(archivo).use { leer(it) }
    } catch (e: Exception) {
        null
    }

    fun leer(entrada: InputStream): InfoGguf? {
        val d = LittleEndian(DataInputStream(BufferedInputStream(entrada, 65536)))
        val magia = ByteArray(4)
        d.leerBytes(magia)
        if (String(magia, Charsets.US_ASCII) != "GGUF" || d.u32() < 2) return null
        d.u64() // cantidad de tensores
        val n = d.u64()
        val mapa = HashMap<String, Any>()
        var i = 0L
        while (i < n) {
            val clave = d.texto()
            val valor = leerValor(d, d.u32().toInt(), clave)
            if (valor != null) mapa[clave] = valor
            i++
        }
        val arq = mapa["general.architecture"] as? String ?: return null
        fun entero(campo: String): Int? = (mapa["$arq.$campo"] as? Number)?.toInt()
        val capas = entero("block_count") ?: return null
        val embedding = entero("embedding_length") ?: return null
        val cabezas = entero("attention.head_count") ?: return null
        val cabezasKv = entero("attention.head_count_kv") ?: cabezas
        val dimCabeza = if (cabezas > 0) embedding / cabezas else 0
        val nombre = mapa["general.name"] as? String ?: ""
        val largoK = entero("attention.key_length") ?: dimCabeza
        val largoV = entero("attention.value_length") ?: dimCabeza
        val ctx = entero("context_length") ?: 0
        val tipo = (mapa["general.file_type"] as? Number)?.toInt() ?: -1
        return InfoGguf(arq, nombre, capas, cabezas, cabezasKv, embedding, largoK, largoV, ctx, tipo)
    }

    private fun leerValor(d: LittleEndian, tipo: Int, clave: String): Any? = when (tipo) {
        T_UINT8, T_INT8, T_BOOL -> d.u8()
        T_UINT16, T_INT16 -> d.u16()
        T_UINT32 -> d.u32()
        T_INT32 -> d.u32().toInt()
        T_FLOAT32 -> java.lang.Float.intBitsToFloat(d.u32().toInt())
        T_STRING -> if (clave.startsWith("tokenizer.chat_template")) { d.saltearTexto(); null } else d.texto()
        T_ARRAY -> {
            val sub = d.u32().toInt()
            val cant = d.u64()
            val ancho = when (sub) {
                T_UINT8, T_INT8, T_BOOL -> 1L
                T_UINT16, T_INT16 -> 2L
                T_UINT32, T_INT32, T_FLOAT32 -> 4L
                T_UINT64, T_INT64, T_FLOAT64 -> 8L
                else -> -1L
            }
            if (ancho > 0) d.saltear(ancho * cant)
            else if (sub == T_STRING) { var j = 0L; while (j < cant) { d.saltearTexto(); j++ } }
            else { var j = 0L; while (j < cant) { leerValor(d, sub, ""); j++ } }
            null
        }
        T_UINT64, T_INT64 -> d.u64()
        T_FLOAT64 -> java.lang.Double.longBitsToDouble(d.u64())
        else -> throw IllegalStateException("tipo GGUF desconocido $tipo")
    }

    internal class LittleEndian(private val d: DataInputStream) {
        private val ocho = ByteArray(8)
        fun leerBytes(destino: ByteArray) = d.readFully(destino)
        fun u8(): Int = d.readUnsignedByte()
        fun u16(): Int { d.readFully(ocho, 0, 2); return ((ocho[1].toInt() and 0xFF) shl 8) or (ocho[0].toInt() and 0xFF) }
        fun u32(): Long { d.readFully(ocho, 0, 4); var v = 0L; for (i in 3 downTo 0) v = (v shl 8) or (ocho[i].toLong() and 0xFF); return v }
        fun u64(): Long { d.readFully(ocho, 0, 8); var v = 0L; for (i in 7 downTo 0) v = (v shl 8) or (ocho[i].toLong() and 0xFF); return v }
        fun texto(): String {
            val largo = u64()
            if (largo > 64L * 1024 * 1024) throw IllegalStateException("texto GGUF demasiado largo")
            val b = ByteArray(largo.toInt()); d.readFully(b); return String(b, Charsets.UTF_8)
        }
        fun saltearTexto() = saltear(u64())
        fun saltear(bytes: Long) {
            var resto = bytes
            while (resto > 0) {
                val s = d.skip(resto)
                if (s > 0) resto -= s else { if (d.read() < 0) throw EOFException(); resto-- }
            }
        }
    }
}

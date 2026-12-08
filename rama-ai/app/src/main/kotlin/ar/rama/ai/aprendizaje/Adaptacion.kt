package ar.rama.ai.aprendizaje

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import ar.rama.ai.motor.MotorRama
import ar.rama.ai.nucleo.Nucleo
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Arquitectura de adaptación del modelo (LoRA / QLoRA).
 *
 * Estado real en esta versión:
 * - APLICAR un adaptador LoRA en formato GGUF: SÍ (llama.cpp lo soporta). El
 *   adaptador es un archivo aparte; los pesos originales del modelo NO se modifican
 *   y se puede quitar en cualquier momento.
 * - ENTRENAR el adaptador en el teléfono: NO. El motor (llama.cpp) no ofrece
 *   entrenamiento LoRA sobre modelos cuantizados en Android, y entrenar un 1,7–8 B
 *   en un teléfono tardaría horas con riesgo térmico. En su lugar se exporta un
 *   conjunto de datos (sólo correcciones aprobadas y recuerdos en uso) para entrenar
 *   en una computadora y volver a importar el adaptador.
 *
 * La app nunca dice que "aprendió" en los parámetros si sólo guardó memoria.
 */
object Adaptacion {
    data class Compatibilidad(val puedeAplicar: Boolean, val puedeEntrenar: Boolean, val ramGb: Int, val motivos: List<String>)

    private fun carpeta(): File = File(Nucleo.app().filesDir, "adaptadores").apply { mkdirs() }

    @JvmStatic
    fun compatibilidad(contexto: Context): Compatibilidad {
        val am = contexto.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val mi = ActivityManager.MemoryInfo(); am.getMemoryInfo(mi)
        val ramGb = Math.ceil(mi.totalMem / 1e9).toInt()
        val abi = Build.SUPPORTED_ABIS.firstOrNull() ?: "?"
        val motivos = ArrayList<String>()
        val aplicar = abi == "arm64-v8a" || abi == "x86_64"
        if (!aplicar) motivos.add("La arquitectura $abi no corre el motor.")
        motivos.add("Entrenar en el teléfono no está disponible: el motor llama.cpp no entrena adaptadores LoRA sobre modelos cuantizados en Android.")
        if (ramGb < 8) motivos.add("Aun con un motor que entrene, harían falta 8 GB de RAM o más (este teléfono tiene ~$ramGb GB).")
        return Compatibilidad(aplicar, false, ramGb, motivos)
    }

    /** Adaptador elegido por el usuario (se aplica al cargar el modelo). */
    @JvmStatic fun adaptadorGuardado(): File? = Nucleo.preferencias().getString("lora", null)?.let { File(it) }?.takeIf { it.exists() }
    @JvmStatic fun escala(): Float = Nucleo.preferencias().getFloat("lora-escala", 1.0f)

    /**
     * Copia el adaptador a la carpeta privada y lo aplica al modelo cargado.
     * Si falla, no queda nada aplicado ni guardado. Devuelve null o el error.
     */
    @JvmStatic
    fun instalarYAplicar(origen: java.io.InputStream, nombre: String, escala: Float): String? {
        val destino = File(carpeta(), nombre.replace(Regex("[^A-Za-z0-9._-]"), "_").let { if (it.endsWith(".gguf")) it else "$it.gguf" })
        val tmp = File(destino.path + ".tmp")
        origen.use { i -> tmp.outputStream().use { o -> i.copyTo(o) } }
        val cabecera = ByteArray(4); tmp.inputStream().use { it.read(cabecera) }
        if (String(cabecera) != "GGUF") { tmp.delete(); return "el archivo no es GGUF" }
        if (destino.exists()) destino.delete()
        tmp.renameTo(destino)
        val motor = Nucleo.motor ?: return "primero cargá un modelo"
        val error = aplicarEnMotor(motor, destino, escala)
        if (error != null) { destino.delete(); return error }
        Nucleo.preferencias().edit().putString("lora", destino.absolutePath).putFloat("lora-escala", escala).apply()
        return null
    }

    /** Se ejecuta en el hilo del motor para no pisar una generación. */
    @JvmStatic
    fun aplicarEnMotor(motor: MotorRama, archivo: File, escala: Float): String? {
        val f = Nucleo.trabajador.submit<String?> { motor.aplicarAdaptador(archivo, escala) }
        return try { f.get() } catch (e: Exception) { e.message ?: "error al aplicar" }
    }

    /** Al cargar un modelo: reaplica el adaptador guardado si corresponde. Devuelve el error, si hubo. */
    @JvmStatic
    fun reaplicar(motor: MotorRama): String? {
        val f = adaptadorGuardado() ?: return null
        val r = motor.aplicarAdaptador(f, escala())
        if (r != null) Nucleo.preferencias().edit().remove("lora").apply()  // no corresponde a este modelo
        return r
    }

    @JvmStatic
    fun quitarAdaptador() {
        val p = Nucleo.preferencias()
        p.getString("lora", null)?.let { File(it).delete() }
        p.edit().remove("lora").remove("lora-escala").apply()
        val m = Nucleo.motor ?: return
        Nucleo.trabajador.execute { m.quitarAdaptador() }
    }

    /**
     * Conjunto de datos para entrenar un LoRA afuera del teléfono (formato JSONL de
     * mensajes, el que aceptan las herramientas habituales). Sólo incluye material
     * respaldado: correcciones APROBADAS y recuerdos EN USO.
     */
    @JvmStatic
    fun exportarDataset(): String {
        val sb = StringBuilder()
        for (c in RamaLearning.listarCorrecciones().filter { it.estado == EstadoCorreccion.APROBADA && it.pregunta.isNotBlank() }) {
            val msgs = JSONArray()
                .put(JSONObject().put("role", "user").put("content", c.pregunta))
                .put(JSONObject().put("role", "assistant").put("content", RamaLearning.afirmacion(c.correccion)))
            sb.append(JSONObject().put("messages", msgs).toString()).append('\n')
        }
        for (r in RamaLearning.listar(EstadoRecuerdo.ACTIVO).filter { it.categoria != Categoria.CORRECCION }) {
            val msgs = JSONArray()
                .put(JSONObject().put("role", "system").put("content", "Dato que el usuario le pidió recordar a RAMA."))
                .put(JSONObject().put("role", "user").put("content", "¿Qué recordás de esto? " + r.categoria.etiqueta))
                .put(JSONObject().put("role", "assistant").put("content", r.texto))
            sb.append(JSONObject().put("messages", msgs).toString()).append('\n')
        }
        return sb.toString()
    }
}

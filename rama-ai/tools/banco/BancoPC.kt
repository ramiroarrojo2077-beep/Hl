// Corre BancoDePruebas en la PC (JVM + librama_llama.so para x86_64) con un GGUF real.
// Uso: BancoPC <modelo.gguf> <ctx> <turnos> <config...>
// config = etiqueta:hilos:hilosBatch:nBatch:nUbatch:kv:ventana(41|estable)
import ar.rama.ai.motor.*
import java.io.File

fun main(args: Array<String>) {
    val archivo = File(args[0])
    val ctx = args[1].toInt()
    val turnos = args[2].toInt()
    println(Llama.nativeSistema())
    val plan = PlanDeMemoria.INSTANCE.calcular(archivo.length(), Gguf.leer(archivo)!!.elementosKvPorToken, ctx, 64L shl 30, false)
    for (c in args.drop(3)) {
        val p = c.split(":")
        val cfg = ConfigMotor(p[1].toInt(), p[2].toInt(), p[3].toInt(), p[4].toInt(), p[5], -1, false)
        val r = BancoDePruebas.correr(archivo, plan, cfg, p[6] == "estable", p[0], 96, turnos) ?: error("no abrió")
        println(r.resumen())
        for (t in r.turnos) {
            val m = t.metricas
            println(String.format(java.util.Locale.ROOT, "    t%d prompt %4d (reusa %4d) %6.0f ms · TTFT %6.0f ms · gen %3d tok %6.0f ms", t.indice + 1,
                m.promptTokens, m.reusados, m.promptMs, m.ttftMs, m.genTokens, m.genMs))
        }
        if (System.getenv("RESPUESTAS") != null) r.turnos.forEach { println("    > " + it.respuesta.replace("\n", " ").take(160)) }
    }
}

object Prefijo {
    @JvmStatic
    fun main(args: Array<String>) {
        val archivo = File(args[0])
        val plan = PlanDeMemoria.INSTANCE.calcular(archivo.length(), Gguf.leer(archivo)!!.elementosKvPorToken, 4096, 64L shl 30, false)
        val motor = MotorRama.abrir(archivo, plan, Gguf.leer(archivo), ConfigMotor(4, 4))!!
        val cal = java.util.Calendar.getInstance().apply { set(2026, 0, 15) }
        val sistema = Identidad.INSTANCE.sistema(Estilos.INSTANCE.getPREDETERMINADO(), Identidad.INSTANCE.fechaDeHoy(cal))
        val prefijo = "<|im_start|>system\n$sistema<|im_end|>\n"
        val m = CachePrefijo(File(args[1])).medir(motor, prefijo)
        println("prefijo de sistema: ${m.tokens} tokens · evaluar ${"%.0f".format(m.evaluarMs)} ms · guardar ${"%.0f".format(m.guardarMs)} ms · cargar de disco ${"%.0f".format(m.cargarMs)} ms · ${m.bytes / 1024} KiB")
        // ¿la carga deja la caché usable? el turno siguiente debe reusar el prefijo
        val p2 = prefijo + "<|im_start|>user\nHola<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n"
        motor.generarConSemilla(p2, 8, 0.7f, 0.8f, 20, 1L) { true }
        val mm = motor.metricas()!!
        println("después de cargar: prompt ${mm.promptTokens} tok, reusados ${mm.reusados}, TTFT ${"%.0f".format(mm.ttftMs)} ms")
        motor.cerrar()
    }
}

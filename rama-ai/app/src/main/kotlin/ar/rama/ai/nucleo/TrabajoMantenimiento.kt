package ar.rama.ai.nucleo

import android.app.ActivityManager
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import ar.rama.ai.aprendizaje.RamaLearning
import ar.rama.ai.descargas.EstadoDl
import ar.rama.ai.descargas.GestorDescargas
import java.io.File
import java.util.Calendar
import java.util.concurrent.TimeUnit

/**
 * Mantenimiento en segundo plano con JobScheduler (el planificador del sistema
 * decide el momento; respeta Doze y el ahorro de batería). Además de las
 * restricciones del sistema (cargando, en reposo, batería y almacenamiento no
 * bajos) se controla en cada paso: temperatura de la batería, estado térmico,
 * RAM disponible, carga de CPU y el horario elegido. Si algo deja de cumplirse,
 * se detiene y el sistema lo reprograma.
 */
class TrabajoMantenimiento : JobService() {
    @Volatile private var detenido = false

    override fun onStartJob(params: JobParameters): Boolean {
        detenido = false
        Thread({
            try {
                val c = Condiciones.evaluar(this, respetarHorario = true)
                if (c.motivo == null) ejecutar(this, origen = "programado") { !detenido && Condiciones.evaluar(this, respetarHorario = false).motivo == null }
            } catch (e: Exception) {
            } finally {
                jobFinished(params, false)
            }
        }, "rama-mantenimiento").apply { priority = Thread.MIN_PRIORITY }.start()
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean {
        detenido = true
        return true
    }

    data class Estado(val motivo: String?, val detalle: String)

    object Condiciones {
        private fun p(ctx: Context) = ctx.getSharedPreferences("rama", Context.MODE_PRIVATE)
        fun tempMax(ctx: Context) = p(ctx).getInt("mant-temp-max", 38)
        fun bateriaMin(ctx: Context) = p(ctx).getInt("mant-bateria-min", 30)
        fun desde(ctx: Context) = p(ctx).getInt("mant-desde", 1)
        fun hasta(ctx: Context) = p(ctx).getInt("mant-hasta", 6)

        /** null = se puede trabajar; si no, el motivo para no hacerlo ahora. */
        fun evaluar(ctx: Context, respetarHorario: Boolean): Estado {
            val partes = ArrayList<String>()
            val bat = ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            val temp = (bat?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1) ?: -1) / 10.0
            val nivel = bat?.let { it.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) * 100 / it.getIntExtra(BatteryManager.EXTRA_SCALE, 100).coerceAtLeast(1) } ?: -1
            val cargando = (bat?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0
            partes.add("batería ${nivel}%${if (cargando) " (cargando)" else ""} · ${"%.1f".format(java.util.Locale.ROOT, temp)} °C")
            if (temp > 0 && temp > tempMax(ctx)) return Estado("la batería está a ${"%.1f".format(java.util.Locale.ROOT, temp)} °C (máximo ${tempMax(ctx)} °C)", partes.joinToString(" · "))
            if (!cargando && nivel in 0 until bateriaMin(ctx)) return Estado("batería al $nivel% (mínimo ${bateriaMin(ctx)}% si no está cargando)", partes.joinToString(" · "))
            if (Build.VERSION.SDK_INT >= 29) {
                val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
                val termico = pm.currentThermalStatus
                partes.add("estado térmico $termico")
                if (termico >= PowerManager.THERMAL_STATUS_MODERATE) return Estado("el teléfono está caliente (estado térmico $termico)", partes.joinToString(" · "))
            }
            val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
            val mi = ActivityManager.MemoryInfo(); am.getMemoryInfo(mi)
            partes.add("RAM libre ${mi.availMem / 1_000_000} MB")
            if (mi.lowMemory || mi.availMem < 700L * 1024 * 1024) return Estado("poca RAM libre (${mi.availMem / 1_000_000} MB)", partes.joinToString(" · "))
            val libre = ctx.filesDir.usableSpace
            partes.add("almacenamiento libre ${libre / 1_000_000} MB")
            if (libre < 300L * 1024 * 1024) return Estado("poco almacenamiento libre", partes.joinToString(" · "))
            cargaCpu()?.let { (carga, nucleos) ->
                partes.add("carga de CPU ${"%.2f".format(java.util.Locale.ROOT, carga)} / $nucleos núcleos")
                if (carga > nucleos * 0.75) return Estado("la CPU está ocupada (carga ${"%.1f".format(java.util.Locale.ROOT, carga)})", partes.joinToString(" · "))
            }
            if (Respuestas.hayActivas()) return Estado("RAMA está respondiendo", partes.joinToString(" · "))
            if (respetarHorario) {
                val h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
                val d = desde(ctx); val hh = hasta(ctx)
                val dentro = if (d <= hh) h in d until hh else (h >= d || h < hh)
                if (!dentro) return Estado("fuera del horario elegido ($d:00–$hh:00)", partes.joinToString(" · "))
            }
            return Estado(null, partes.joinToString(" · "))
        }

        /** Carga media de 1 minuto (si el sistema deja leerla; en Android 8+ suele estar restringido). */
        private fun cargaCpu(): Pair<Double, Int>? = try {
            val l = File("/proc/loadavg").readText().trim().split(" ").first().toDouble()
            l to Runtime.getRuntime().availableProcessors()
        } catch (e: Exception) {
            null
        }
    }

    companion object {
        const val ID_TRABAJO = 4207

        @JvmStatic fun activo(ctx: Context) = ctx.getSharedPreferences("rama", 0).getBoolean("mant-activo", true)

        /** Programa (o cancela) el mantenimiento periódico según los ajustes. */
        @JvmStatic
        fun programar(ctx: Context) {
            val js = ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
            if (!activo(ctx)) { js.cancel(ID_TRABAJO); return }
            val p = ctx.getSharedPreferences("rama", 0)
            val info = JobInfo.Builder(ID_TRABAJO, ComponentName(ctx, TrabajoMantenimiento::class.java))
                .setPeriodic(TimeUnit.HOURS.toMillis(6), TimeUnit.HOURS.toMillis(2))
                .setRequiresCharging(p.getBoolean("mant-cargando", true))
                .setRequiresDeviceIdle(p.getBoolean("mant-inactivo", true))
                .setRequiresBatteryNotLow(true)
                .setRequiresStorageNotLow(true)
                .setPersisted(false)
                .build()
            val actual = js.getPendingJob(ID_TRABAJO)
            if (actual == null || actual.isRequireCharging != info.isRequireCharging || actual.isRequireDeviceIdle != info.isRequireDeviceIdle) js.schedule(info)
        }

        /**
         * Una pasada de mantenimiento. [seguir] se consulta entre pasos (cancelación
         * del sistema y condiciones). Registra una tarea MANTENIMIENTO con el resumen.
         */
        @JvmStatic
        fun ejecutar(ctx: Context, origen: String, seguir: () -> Boolean): String {
            Nucleo.iniciar(ctx)
            val tarea = GestorTareas.crear(TipoTarea.MANTENIMIENTO, "Mantenimiento ($origen)", null, null, false)
            GestorTareas.empezar(tarea, "Empezando…")
            val hechos = ArrayList<String>()
            try {
                GestorTareas.progreso(tarea, 0.1, "RAMA LEARNING: duplicados y verificaciones", null, true)
                if (seguir()) hechos.add("RAMA LEARNING: " + RamaLearning.mantener(seguir))
                GestorTareas.progreso(tarea, 0.5, "Cachés de prefijo viejas", null, true)
                if (seguir()) {
                    val limite = System.currentTimeMillis() - TimeUnit.DAYS.toMillis(7)
                    val viejos = File(ctx.cacheDir, "prefijos").listFiles()?.filter { it.lastModified() < limite } ?: emptyList()
                    val bytes = viejos.sumOf { it.length() }
                    viejos.forEach { it.delete() }
                    hechos.add("cachés de prefijo borradas: ${viejos.size} (${GestorDescargas.legible(bytes)})")
                }
                GestorTareas.progreso(tarea, 0.7, "Descargas canceladas o fallidas", null, true)
                if (seguir()) {
                    var n = 0
                    for (d in GestorDescargas.lista(ctx)) {
                        if ((d.estado == EstadoDl.CANCELADA || d.estado == EstadoDl.ERROR) && d.parte.exists()) { d.parte.delete(); n++ }
                    }
                    hechos.add("restos de descargas borrados: $n")
                }
                GestorTareas.progreso(tarea, 0.9, "Historial de tareas y base de datos", null, true)
                if (seguir()) {
                    val podadas = GestorTareas.podar(300)
                    BaseRama.de(ctx).writableDatabase.execSQL("PRAGMA optimize")
                    hechos.add("tareas viejas podadas: $podadas")
                }
                val resumen = hechos.joinToString("\n").ifEmpty { "nada que hacer" }
                val completo = seguir()
                GestorTareas.terminar(tarea, if (completo) EstadoTarea.COMPLETADA else EstadoTarea.INTERRUMPIDA, resumen,
                    if (completo) null else "se detuvo porque cambiaron las condiciones (temperatura, batería, uso)", 1.0)
                ctx.getSharedPreferences("rama", 0).edit().putLong("mant-ultimo", System.currentTimeMillis()).putString("mant-resumen", resumen).apply()
                return resumen
            } catch (e: Exception) {
                GestorTareas.terminar(tarea, EstadoTarea.ERROR, hechos.joinToString("\n"), e.message)
                return "error: ${e.message}"
            }
        }
    }
}

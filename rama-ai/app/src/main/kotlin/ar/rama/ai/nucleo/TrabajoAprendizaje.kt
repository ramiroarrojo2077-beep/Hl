package ar.rama.ai.nucleo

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
import java.util.concurrent.TimeUnit

/**
 * RAMA LEARNING en segundo plano: JobScheduler lo corre más o menos cada hora, con
 * la app cerrada, sin pedir que el teléfono esté cargando (es trabajo liviano: lee
 * chats y escribe en SQLite; sólo sale a la web para verificar correcciones, si lo
 * permitiste). Cada pasada:
 *  1. repasa los chats con mensajes nuevos ([RamaLearning.aprenderDeChats]);
 *  2. fusiona recuerdos duplicados, recalcula vectores y verifica correcciones pendientes
 *     ([RamaLearning.mantener]).
 * No corre si RAMA está respondiendo, si el teléfono está caliente o con poca batería.
 */
class TrabajoAprendizaje : JobService() {
    @Volatile private var detenido = false

    override fun onStartJob(params: JobParameters): Boolean {
        detenido = false
        val soloWeb = params.jobId == ID_WEB
        Thread({
            try {
                if (motivoParaNoCorrer(this) == null) {
                    if (soloWeb) aprenderDeLaWeb(this, "con Wi-Fi") { !detenido && motivoParaNoCorrer(this) == null }
                    else ejecutar(this, "segundo plano") { !detenido && motivoParaNoCorrer(this) == null }
                }
            } catch (e: Exception) {
            } finally {
                jobFinished(params, false)
            }
        }, "rama-aprendizaje").apply { priority = Thread.MIN_PRIORITY }.start()
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean {
        detenido = true
        return true
    }

    companion object {
        const val ID_TRABAJO = 4209
        /** Pasada que sólo busca en la web (se dispara al haber Wi-Fi / red). */
        const val ID_WEB = 4210
        private const val CLAVE = "learn-bg-activo"

        @JvmStatic fun activo(ctx: Context) = ctx.getSharedPreferences("rama", 0).getBoolean(CLAVE, true)
        @JvmStatic fun ultimo(ctx: Context) = ctx.getSharedPreferences("rama", 0).getLong("learn-bg-ultimo", 0)
        @JvmStatic fun resumen(ctx: Context): String? = ctx.getSharedPreferences("rama", 0).getString("learn-bg-resumen", null)

        @JvmStatic
        fun activar(ctx: Context, v: Boolean) {
            ctx.getSharedPreferences("rama", 0).edit().putBoolean(CLAVE, v).apply()
            programar(ctx)
        }

        /** Programa (o cancela) la pasada periódica. */
        @JvmStatic
        fun programar(ctx: Context) {
            try {
                val js = ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
                if (!activo(ctx)) { js.cancel(ID_TRABAJO); js.cancel(ID_WEB); return }
                if (js.getPendingJob(ID_TRABAJO) == null) js.schedule(JobInfo.Builder(ID_TRABAJO, ComponentName(ctx, TrabajoAprendizaje::class.java))
                    .setPeriodic(TimeUnit.HOURS.toMillis(1), TimeUnit.MINUTES.toMillis(20))
                    .setRequiresBatteryNotLow(true)
                    .setRequiresStorageNotLow(true)
                    .build())
                val red = if (ctx.getSharedPreferences("rama", 0).getBoolean("offline-solo-wifi", true)) JobInfo.NETWORK_TYPE_UNMETERED else JobInfo.NETWORK_TYPE_ANY
                val web = js.getPendingJob(ID_WEB)
                if (web == null || web.networkType != red) js.schedule(JobInfo.Builder(ID_WEB, ComponentName(ctx, TrabajoAprendizaje::class.java))
                    .setPeriodic(TimeUnit.HOURS.toMillis(2), TimeUnit.MINUTES.toMillis(45))
                    .setRequiredNetworkType(red)
                    .setRequiresBatteryNotLow(true)
                    .setRequiresStorageNotLow(true)
                    .build())
            } catch (e: Exception) {
            }
        }

        /** null = puede correr; si no, por qué no. */
        @JvmStatic
        fun motivoParaNoCorrer(ctx: Context): String? {
            if (Respuestas.hayActivas()) return "RAMA está respondiendo"
            val bat = ctx.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
            val temp = (bat?.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1) ?: -1) / 10.0
            val max = TrabajoMantenimiento.Condiciones.tempMax(ctx)
            if (temp > max) return "la batería está a ${"%.1f".format(java.util.Locale.ROOT, temp)} °C"
            val nivel = bat?.let { it.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) * 100 / it.getIntExtra(BatteryManager.EXTRA_SCALE, 100).coerceAtLeast(1) } ?: -1
            val cargando = (bat?.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) ?: 0) != 0
            if (!cargando && nivel in 0 until 15) return "batería al $nivel%"
            if (Build.VERSION.SDK_INT >= 29) {
                val t = (ctx.getSystemService(Context.POWER_SERVICE) as PowerManager).currentThermalStatus
                if (t >= PowerManager.THERMAL_STATUS_MODERATE) return "el teléfono está caliente"
            }
            return null
        }

        /** Sólo la parte de la web (autoaprendizaje para usar sin internet). */
        @JvmStatic
        fun aprenderDeLaWeb(ctx: Context, origen: String, seguir: () -> Boolean): String {
            Nucleo.iniciar(ctx)
            val off = ar.rama.ai.aprendizaje.ConocimientoOffline
            if (!off.algunoActivo()) return "no hay ningún modelo con aprendizaje activado"
            val tarea = GestorTareas.crear(TipoTarea.APRENDIZAJE, "Autoaprendizaje en la web ($origen)", null, null, false)
            GestorTareas.empezar(tarea, "Buscando en la web lo que no sé…")
            return try {
                val nuevos = off.temasDeChats(Nucleo.conversaciones(), seguir)
                val r = off.aprender(ctx, 12, seguir) + (if (nuevos > 0) " · temas nuevos de tus chats: $nuevos" else "")
                GestorTareas.terminar(tarea, if (seguir()) EstadoTarea.COMPLETADA else EstadoTarea.INTERRUMPIDA, r, null, 1.0)
                ctx.getSharedPreferences("rama", 0).edit().putLong("offline-ultimo", System.currentTimeMillis()).putString("offline-resumen", r).apply()
                r
            } catch (e: Exception) {
                GestorTareas.terminar(tarea, EstadoTarea.ERROR, null, e.message)
                "error: ${e.message}"
            }
        }

        /** Una pasada. Registra una tarea APRENDIZAJE (se ve en Actividad RAMA). */
        @JvmStatic
        fun ejecutar(ctx: Context, origen: String, seguir: () -> Boolean): String {
            Nucleo.iniciar(ctx)
            val tarea = GestorTareas.crear(TipoTarea.APRENDIZAJE, "Aprendizaje en segundo plano ($origen)", null, null, false)
            GestorTareas.empezar(tarea, "Repasando chats…")
            return try {
                val partes = ArrayList<String>()
                partes.add(RamaLearning.aprenderDeChats(Nucleo.conversaciones(), seguir))
                GestorTareas.progreso(tarea, 0.4, "Ordenando recuerdos y verificando correcciones…", null, true)
                if (seguir() && RamaLearning.funcionando()) partes.add(RamaLearning.mantener(seguir))
                if (seguir() && ar.rama.ai.aprendizaje.ConocimientoOffline.algunoActivo()) {
                    GestorTareas.progreso(tarea, 0.6, "Buscando en la web lo que no sé (para usar sin internet)…", null, true)
                    val off = ar.rama.ai.aprendizaje.ConocimientoOffline
                    val nuevos = off.temasDeChats(Nucleo.conversaciones(), seguir)
                    partes.add(off.aprender(ctx, 8, seguir) + (if (nuevos > 0) " · temas nuevos de tus chats: $nuevos" else ""))
                }
                val resumen = partes.joinToString("\n")
                val completo = seguir()
                GestorTareas.terminar(tarea, if (completo) EstadoTarea.COMPLETADA else EstadoTarea.INTERRUMPIDA, resumen,
                    if (completo) null else "se detuvo: ${motivoParaNoCorrer(ctx) ?: "lo pidió el sistema"}", 1.0)
                ctx.getSharedPreferences("rama", 0).edit().putLong("learn-bg-ultimo", System.currentTimeMillis()).putString("learn-bg-resumen", resumen).apply()
                resumen
            } catch (e: Exception) {
                GestorTareas.terminar(tarea, EstadoTarea.ERROR, null, e.message)
                "error: ${e.message}"
            }
        }
    }
}

package ar.rama.ai.nucleo

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Handler
import android.os.Looper

/**
 * Guardia de las respuestas en segundo plano.
 *
 * Mientras haya una respuesta generándose, este trabajo de JobScheduler queda en
 * marcha. Si Android mata el proceso (cerrar la app desde Recientes en teléfonos con
 * ahorro agresivo, falta de RAM), el sistema da el trabajo por interrumpido y lo
 * vuelve a lanzar: eso levanta la app sin pantalla, [Nucleo.iniciar] encuentra la
 * respuesta interrumpida y la retoma ([Respuestas.recuperarInterrumpidas]).
 *
 * Funciona junto con ServicioRama (servicio en primer plano, START_STICKY), que es lo
 * que normalmente mantiene vivo el proceso. Lo único que no se puede sortear es
 * «Forzar detención»: Android cancela entonces también los trabajos programados.
 */
class TrabajoRespuestas : JobService() {

    override fun onStartJob(params: JobParameters): Boolean {
        Nucleo.iniciar(this)          // si el proceso es nuevo, acá se retoman las interrumpidas
        if (!Respuestas.hayActivas()) return false
        actual = this to params
        return true                    // se queda en marcha hasta que terminen (ver terminaron)
    }

    override fun onStopJob(params: JobParameters): Boolean {
        if (actual?.second === params) actual = null
        // Android lo detuvo (tope de tiempo del sistema): si sigue habiendo respuestas, que lo reprograme.
        return Respuestas.hayActivas()
    }

    companion object {
        const val ID_TRABAJO = 4208
        @Volatile private var actual: Pair<JobService, JobParameters>? = null
        private val principal = Handler(Looper.getMainLooper())

        /** Lo llama Respuestas al encolar una respuesta. */
        @JvmStatic
        fun programar(ctx: Context) {
            if (actual != null) return
            try {
                val js = ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
                if (js.getPendingJob(ID_TRABAJO) != null) return
                val info = JobInfo.Builder(ID_TRABAJO, ComponentName(ctx, TrabajoRespuestas::class.java))
                    .setOverrideDeadline(0)
                    .setBackoffCriteria(10_000, JobInfo.BACKOFF_POLICY_LINEAR)
                    .build()
                js.schedule(info)
            } catch (e: Exception) {
            }
        }

        /** No quedan respuestas: se libera el trabajo. */
        @JvmStatic
        fun terminaron(ctx: Context) {
            principal.post {
                if (Respuestas.hayActivas()) return@post
                val a = actual
                actual = null
                if (a != null) try { a.first.jobFinished(a.second, false) } catch (e: Exception) { }
                try { (ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler).cancel(ID_TRABAJO) } catch (e: Exception) { }
            }
        }
    }
}

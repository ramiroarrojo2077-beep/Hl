package ar.rama.ai.descargas

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import ar.rama.ai.Avisos
import ar.rama.ai.Colores
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Servicio en primer plano (tipo dataSync) que ejecuta la cola de descargas.
 * Si se corta la red (o el Wi-Fi, con "sólo Wi-Fi") espera hasta 30 minutos a que
 * vuelva; después queda "esperando" y se retoma al abrir la app.
 * Límite de Android 15+: los servicios dataSync pueden correr ~6 h por día.
 */
class ServicioDescargas : Service() {
    @Volatile private var hilo: Thread? = null
    private var despierto: PowerManager.WakeLock? = null
    private var wifiLock: android.net.wifi.WifiManager.WifiLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val id = intent?.getStringExtra(EXTRA_ID)
        when (intent?.action) {
            ACCION_PAUSAR -> { id?.let { GestorDescargas.pausar(this, it) } }
            ACCION_CANCELAR -> { id?.let { GestorDescargas.cancelar(this, it) } }
        }
        try {
            val n = notificacion("Preparando descargas…", "", -1, null)
            if (Build.VERSION.SDK_INT >= 29) startForeground(Avisos.ID_DESCARGAS, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
            else startForeground(Avisos.ID_DESCARGAS, n)
        } catch (e: Exception) {
            stopSelf(); return START_NOT_STICKY
        }
        if (hilo == null) {
            hilo = Thread({ bucle() }, "rama-descargas").apply { priority = Thread.NORM_PRIORITY - 1; start() }
        }
        return START_NOT_STICKY
    }

    private fun bucle() {
        tomarCandados()
        try {
            var esperas = 0
            while (true) {
                val d = GestorDescargas.siguiente(this)
                if (d == null) {
                    if (GestorDescargas.hayEsperando(this) && esperas < 1) {
                        actualizar("Esperando conexión…", "La descarga sigue apenas vuelva la red", -1, null)
                        esperas++
                        esperarRed(TimeUnit.MINUTES.toMillis(30))
                        continue
                    }
                    break
                }
                esperas = 0
                var ultimo = 0L
                actualizar("Descargando ${d.nombre}", "Conectando…", -1, d.id)
                GestorDescargas.ejecutar(this, d) { bajados, total, velocidad ->
                    val ms = System.currentTimeMillis()
                    if (ms - ultimo > 1000) {
                        ultimo = ms
                        val pct = if (total > 0) (bajados * 100 / total).toInt() else -1
                        val texto = if (velocidad < 0) "Verificando integridad… ${GestorDescargas.legible(bajados)} de ${GestorDescargas.legible(total)}"
                        else {
                            val resta = if (velocidad > 0 && total > 0) ((total - bajados) / velocidad).toLong() else -1
                            "${GestorDescargas.legible(bajados)} de ${GestorDescargas.legible(total)} · ${GestorDescargas.legible(velocidad.toLong())}/s · ${GestorDescargas.tiempo(resta)}"
                        }
                        actualizar(if (velocidad < 0) "Verificando ${d.nombre}" else "Descargando ${d.nombre}", texto, pct, d.id)
                    }
                }
            }
        } finally {
            soltarCandados()
            hilo = null
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
        }
    }

    private fun esperarRed(maxMs: Long) {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val listo = CountDownLatch(1)
        val cb = object : ConnectivityManager.NetworkCallback() {
            override fun onCapabilitiesChanged(network: Network, caps: NetworkCapabilities) {
                if (caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) && GestorDescargas.siguiente(this@ServicioDescargas) != null) listo.countDown()
            }
        }
        try {
            cm.registerDefaultNetworkCallback(cb)
            listo.await(maxMs, TimeUnit.MILLISECONDS)
        } catch (e: Exception) {
        } finally {
            try { cm.unregisterNetworkCallback(cb) } catch (e: Exception) { }
        }
    }

    private fun tomarCandados() {
        try {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            despierto = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "rama:descarga").apply { setReferenceCounted(false); acquire(TimeUnit.HOURS.toMillis(3)) }
            val wm = applicationContext.getSystemService(Context.WIFI_SERVICE) as android.net.wifi.WifiManager
            @Suppress("DEPRECATION")
            wifiLock = wm.createWifiLock(android.net.wifi.WifiManager.WIFI_MODE_FULL_HIGH_PERF, "rama:descarga").apply { setReferenceCounted(false); acquire() }
        } catch (e: Exception) {
        }
    }

    private fun soltarCandados() {
        try { despierto?.takeIf { it.isHeld }?.release() } catch (e: Exception) { }
        try { wifiLock?.takeIf { it.isHeld }?.release() } catch (e: Exception) { }
        despierto = null; wifiLock = null
    }

    private fun actualizar(titulo: String, texto: String, pct: Int, id: String?) {
        try {
            (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).notify(Avisos.ID_DESCARGAS, notificacion(titulo, texto, pct, id))
        } catch (e: Exception) {
        }
    }

    private fun notificacion(titulo: String, texto: String, pct: Int, id: String?): Notification {
        Avisos.INSTANCE.crearCanales(this)
        val icono = resources.getIdentifier("ic_notificacion", "drawable", packageName).takeIf { it != 0 } ?: applicationInfo.icon
        val b = Notification.Builder(this, Avisos.CANAL_TAREAS).setSmallIcon(icono).setColor(Colores.ACENTO)
            .setContentTitle(titulo).setContentText(texto).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false)
            .setCategory(Notification.CATEGORY_PROGRESS)
            .setContentIntent(Avisos.INSTANCE.abrirPantalla(this, "descargas"))
        if (pct >= 0) b.setProgress(100, pct, false) else b.setProgress(0, 0, true)
        if (id != null) {
            b.addAction(Notification.Action.Builder(null, "Pausar", accion(ACCION_PAUSAR, id, 2)).build())
            b.addAction(Notification.Action.Builder(null, "Cancelar", accion(ACCION_CANCELAR, id, 3)).build())
        }
        return b.build()
    }

    private fun accion(accion: String, id: String, codigo: Int): PendingIntent =
        PendingIntent.getService(this, codigo, Intent(this, ServicioDescargas::class.java).setAction(accion).putExtra(EXTRA_ID, id),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    companion object {
        const val ACCION_PAUSAR = "ar.rama.ai.descargas.PAUSAR"
        const val ACCION_CANCELAR = "ar.rama.ai.descargas.CANCELAR"
        const val EXTRA_ID = "id"

        @JvmStatic
        fun iniciar(ctx: Context) {
            try {
                ctx.startForegroundService(Intent(ctx, ServicioDescargas::class.java))
            } catch (e: Exception) {
                // Android no deja iniciar servicios en primer plano desde segundo plano:
                // queda en cola y se retoma al abrir la app.
            }
        }
    }
}

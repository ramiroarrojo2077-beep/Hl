package ar.rama.ai.nucleo

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings

/**
 * Exclusión de la optimización de batería. Sin ella, muchos fabricantes cortan el
 * servicio en primer plano al cerrar la app desde Recientes. Se pide UNA vez (al
 * enviar una pregunta con las notificaciones ya permitidas) y se puede pedir desde
 * Centro RAMA → Configuración.
 */
object SegundoPlano {
    @JvmStatic
    fun sinRestricciones(c: Context): Boolean = try {
        (c.getSystemService(Context.POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(c.packageName)
    } catch (e: Exception) { false }

    @JvmStatic
    fun pedir(a: Activity) {
        val directo = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + a.packageName))
        try { a.startActivity(directo); return } catch (e: Exception) { }
        try { a.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } catch (e: Exception) { }
    }

    @JvmStatic
    fun ofrecerUnaVez(a: Activity) {
        val p = a.getSharedPreferences("rama", 0)
        if (sinRestricciones(a) || p.getBoolean("ofrecido-sin-restricciones", false)) return
        p.edit().putBoolean("ofrecido-sin-restricciones", true).apply()
        AlertDialog.Builder(a)
            .setTitle("Que RAMA siga respondiendo con la app cerrada")
            .setMessage("RAMA ya sigue respondiendo si salís de la app o la cerrás desde Recientes, y si Android la corta la retoma sola. " +
                "Algunos fabricantes igual detienen las apps que ahorran batería. Si permitís que RAMA trabaje sin restricciones de batería, " +
                "no la cortan.\n\nSólo consume mientras está respondiendo o descargando.")
            .setPositiveButton("Permitir") { _, _ -> pedir(a) }
            .setNegativeButton("Ahora no", null)
            .show()
    }
}

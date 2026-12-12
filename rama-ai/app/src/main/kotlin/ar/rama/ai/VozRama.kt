package ar.rama.ai

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Path
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.widget.ImageView
import java.util.Locale

/**
 * Dictado: tocás el micrófono, hablás y lo que decís se va escribiendo en la caja de texto
 * (para corregirlo o mandarlo). Usa el reconocimiento de voz del teléfono: primero el que
 * corre dentro del teléfono (Android 12+, sin internet) y, si no tiene el español bajado,
 * el normal del sistema, que prefiere el modo sin conexión cuando lo tiene.
 */
object VozRama {
    const val PEDIDO_MICROFONO = 1008
    const val PEDIDO_DICTADO = 1009

    private var reconocedor: SpeechRecognizer? = null
    private var enDispositivo = false
    /** Lo que ya estaba escrito antes de empezar a dictar: lo dictado se agrega después. */
    private var base = ""
    private var ultimoParcial = ""

    @JvmStatic fun escuchando(): Boolean = reconocedor != null

    /** Ícono del micrófono (en la grilla de 24 de [Icono]). */
    @JvmStatic
    fun microfono(): Path = Path().apply {
        addRoundRect(android.graphics.RectF(9f, 3f, 15f, 14.5f), 3f, 3f, Path.Direction.CW)
        moveTo(5.5f, 11f)
        cubicTo(5.5f, 19.8f, 18.5f, 19.8f, 18.5f, 11f)
        moveTo(12f, 17.6f); lineTo(12f, 21f)
        moveTo(8.5f, 21f); lineTo(15.5f, 21f)
    }

    /** El botón del micrófono: escucha / deja de escuchar. */
    @JvmStatic
    fun alternar(a: MainActivity) {
        if (reconocedor != null) { detener(a); return }
        if (a.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            a.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), PEDIDO_MICROFONO)
            return
        }
        empezar(a, true)
    }

    /** Respuesta al pedido de permiso del micrófono. true si era nuestro. */
    @JvmStatic
    fun alPermiso(a: MainActivity, codigo: Int, resultados: IntArray): Boolean {
        if (codigo != PEDIDO_MICROFONO) return false
        if (resultados.isNotEmpty() && resultados[0] == PackageManager.PERMISSION_GRANTED) empezar(a, true)
        else a.avisar("Sin permiso para el micrófono no puedo escucharte. Lo podés dar en Ajustes → Apps → RAMA → Permisos.")
        return true
    }

    /** Resultado del dictado por pantalla del sistema (teléfonos sin servicio de reconocimiento). */
    @JvmStatic
    fun alResultado(a: MainActivity, codigo: Int, resultado: Int, datos: Intent?): Boolean {
        if (codigo != PEDIDO_DICTADO) return false
        val texto = datos?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
        if (resultado == -1 && !texto.isNullOrBlank()) {
            base = a.entrada?.text?.toString() ?: ""
            escribir(a, texto)
        }
        return true
    }

    @JvmStatic
    fun idioma(): String {
        val l = Locale.getDefault()
        return if (l.language == "es") l.toLanguageTag() else "es-AR"
    }

    private fun pedido(): Intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, idioma())
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
        putExtra(RecognizerIntent.EXTRA_PROMPT, "Hablá, te escucho")
    }

    private fun empezar(a: MainActivity, probarEnDispositivo: Boolean) {
        val local = probarEnDispositivo && Build.VERSION.SDK_INT >= 31 && try {
            SpeechRecognizer.isOnDeviceRecognitionAvailable(a)
        } catch (e: Throwable) { false }
        val normal = SpeechRecognizer.isRecognitionAvailable(a)
        if (!local && !normal) {
            // Sin servicio para usar desde la app: la pantalla de dictado del sistema, si hay.
            try {
                a.startActivityForResult(pedido(), PEDIDO_DICTADO)
            } catch (e: Exception) {
                a.avisar("Este teléfono no tiene reconocimiento de voz. Instalá o activá la app «Google» (o «Servicios de voz») y probá de nuevo.")
            }
            return
        }
        val r = try {
            if (local && Build.VERSION.SDK_INT >= 31) SpeechRecognizer.createOnDeviceSpeechRecognizer(a) else SpeechRecognizer.createSpeechRecognizer(a)
        } catch (e: Throwable) {
            a.avisar("No pude abrir el reconocimiento de voz: ${e.message ?: e.javaClass.simpleName}")
            return
        }
        enDispositivo = local
        reconocedor = r
        base = a.entrada?.text?.toString() ?: ""
        ultimoParcial = ""
        r.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                a.entrada?.hint = "Te escucho… hablá"
                pintar(a)
            }
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {
                // El botón late con la voz: se nota que está escuchando.
                val b = a.botonVoz ?: return
                val s = 1f + (rmsdB.coerceIn(0f, 10f) / 10f) * 0.18f
                b.scaleX = s; b.scaleY = s
            }
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() {}
            override fun onEvent(eventType: Int, params: Bundle?) {}
            override fun onPartialResults(partialResults: Bundle?) {
                val t = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                if (!t.isNullOrBlank()) { ultimoParcial = t; escribir(a, t) }
            }
            override fun onResults(results: Bundle?) {
                val t = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                if (!t.isNullOrBlank()) escribir(a, t) else if (ultimoParcial.isBlank()) a.avisar("No te entendí. Tocá el micrófono y probá de nuevo.")
                terminar(a)
            }
            override fun onError(error: Int) {
                val eraLocal = enDispositivo
                terminar(a)
                when (error) {
                    // El reconocedor del teléfono no tiene el español: se prueba con el normal.
                    12, 13 -> if (eraLocal && SpeechRecognizer.isRecognitionAvailable(a)) empezar(a, false)
                        else a.avisar("El reconocimiento de voz no tiene el español instalado. Bajalo en Ajustes → Sistema → Idioma → Reconocimiento de voz.")
                    SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT ->
                        if (ultimoParcial.isBlank()) a.avisar("No te escuché. Tocá el micrófono y hablá.")
                    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER ->
                        a.avisar("Para dictar sin internet bajá el español en el reconocimiento de voz del teléfono (Ajustes → Idioma → Reconocimiento de voz). Ahora no hay conexión.")
                    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ->
                        a.avisar("Sin permiso para el micrófono no puedo escucharte.")
                    SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> a.avisar("El micrófono lo está usando otra app.")
                    SpeechRecognizer.ERROR_AUDIO -> a.avisar("No pude grabar audio del micrófono.")
                    SpeechRecognizer.ERROR_CLIENT -> {}
                    else -> a.avisar("El reconocimiento de voz falló (código $error).")
                }
            }
        })
        try {
            r.startListening(pedido())
            pintar(a)
        } catch (e: Throwable) {
            terminar(a)
            a.avisar("No pude empezar a escuchar: ${e.message ?: e.javaClass.simpleName}")
        }
    }

    /** Deja de escuchar y se queda con lo que entendió hasta ahí. */
    @JvmStatic
    fun detener(a: MainActivity) {
        val r = reconocedor ?: return
        try { r.stopListening() } catch (e: Throwable) { terminar(a) }
    }

    /** Corta sin esperar el resultado (al mandar el mensaje o al salir de la pantalla). */
    @JvmStatic
    fun cancelar(a: MainActivity) {
        if (reconocedor == null) return
        terminar(a)
    }

    private fun terminar(a: MainActivity) {
        val r = reconocedor
        reconocedor = null
        if (r != null) try { r.cancel(); r.destroy() } catch (e: Throwable) { }
        a.botonVoz?.let { it.scaleX = 1f; it.scaleY = 1f }
        a.restaurarPista()
        pintar(a)
    }

    @JvmStatic
    fun juntar(antes: String, dicho: String): String {
        val d = dicho.trim()
        if (d.isEmpty()) return antes
        val conMayuscula = if (antes.isBlank()) d.replaceFirstChar { it.titlecase(Locale.getDefault()) } else d
        return if (antes.isBlank()) conMayuscula else antes.trimEnd() + " " + conMayuscula
    }

    private fun escribir(a: MainActivity, dicho: String) {
        val e = a.entrada ?: return
        val t = juntar(base, dicho)
        e.setText(t)
        e.setSelection(t.length)
    }

    @JvmStatic
    fun pintar(a: MainActivity) {
        val b: ImageView = a.botonVoz ?: return
        val activo = reconocedor != null
        b.setImageDrawable(Icono(microfono(), if (activo) Colores.TEXTO else Colores.TEXTO_2, 2f, false, null))
        b.background = if (activo) TemaKt.pulsable(Colores.PELIGRO, TemaKt.dp(a, 20f).toFloat(), 0, 0) else TemaKt.pulsable(0, TemaKt.dp(a, 20f).toFloat(), 0, 0)
        b.contentDescription = if (activo) "Dejar de escuchar" else "Hablar (dictado)"
    }
}

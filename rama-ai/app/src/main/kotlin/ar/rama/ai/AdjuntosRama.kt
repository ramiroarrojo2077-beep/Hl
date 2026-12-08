package ar.rama.ai

import android.app.AlertDialog
import android.content.ContentValues
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.widget.LinearLayout
import ar.rama.ai.motor.Mensaje
import ar.rama.ai.vision.VisionRama
import java.io.File

/**
 * Adjuntar desde la galería, con la cámara o un archivo, y mirar/leer de verdad lo que
 * se adjunta: las fotos las mira RAMA VISIÓN; los PDF escaneados (o en Android < 15) se
 * leen página por página con RAMA VISIÓN; texto y documentos ya llegan leídos.
 */
object AdjuntosRama {
    const val PEDIDO_GALERIA = 1006
    const val PEDIDO_FOTO = 1007
    private const val CLAVE_FOTO = "foto-pendiente"
    private const val PAGINAS_PDF = 3

    /** Menú al tocar el clip: galería, cámara o archivo. */
    @JvmStatic
    fun mostrarSelector(a: MainActivity) {
        val opciones = arrayOf("Foto de la galería", "Sacar una foto ahora", "Archivo (PDF, Word, Excel, código, texto…)")
        AlertDialog.Builder(a)
            .setTitle("¿Qué querés mandarle a RAMA?")
            .setItems(opciones) { _, i ->
                when (i) {
                    0 -> galeria(a)
                    1 -> camara(a)
                    else -> archivo(a)
                }
            }
            .setNegativeButton("Cancelar", null)
            .show()
    }

    private fun galeria(a: MainActivity) {
        // Android 13+: selector de fotos del sistema (no pide permisos).
        val intentos = buildList {
            if (Build.VERSION.SDK_INT >= 33) add(Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*"))
            add(Intent(Intent.ACTION_PICK, MediaStore.Images.Media.EXTERNAL_CONTENT_URI).setType("image/*"))
            add(Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"))
        }
        for (i in intentos) {
            try { a.startActivityForResult(i, PEDIDO_GALERIA); return } catch (e: Exception) { }
        }
        a.avisar("No encontré una galería en este teléfono.")
    }

    @JvmStatic
    fun archivo(a: MainActivity) {
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
        try { a.startActivityForResult(i, MainActivity.PEDIDO_ARCHIVO) } catch (e: Exception) { a.avisar("No encontré una app para elegir archivos en este teléfono.") }
    }

    private fun camara(a: MainActivity) {
        val i = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
        val uri: Uri? = if (Build.VERSION.SDK_INT >= 29) try {
            // La foto se guarda en Imágenes/RAMA (MediaStore: sin permisos de almacenamiento).
            a.contentResolver.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), ContentValues().apply {
                put(MediaStore.Images.Media.DISPLAY_NAME, "RAMA_" + System.currentTimeMillis() + ".jpg")
                put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/RAMA")
            })
        } catch (e: Exception) { null } else null
        if (uri != null) {
            i.putExtra(MediaStore.EXTRA_OUTPUT, uri)
            i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        a.getSharedPreferences("rama", 0).edit().putString(CLAVE_FOTO, uri?.toString()).apply()
        try {
            a.startActivityForResult(i, PEDIDO_FOTO)
        } catch (e: Exception) {
            if (uri != null) try { a.contentResolver.delete(uri, null, null) } catch (x: Exception) { }
            a.avisar("No encontré una app de cámara en este teléfono.")
        }
    }

    /** Resultado de la galería o la cámara. true si lo atendió. */
    @JvmStatic
    fun alResultado(a: MainActivity, codigo: Int, resultado: Int, datos: Intent?): Boolean {
        when (codigo) {
            PEDIDO_GALERIA -> {
                val u = datos?.data
                if (resultado == -1 && u != null) a.procesarAdjunto(u)
                return true
            }
            PEDIDO_FOTO -> {
                val p = a.getSharedPreferences("rama", 0)
                val guardada = p.getString(CLAVE_FOTO, null)?.let { Uri.parse(it) }
                p.edit().remove(CLAVE_FOTO).apply()
                if (resultado != -1) {
                    if (guardada != null) try { a.contentResolver.delete(guardada, null, null) } catch (e: Exception) { }
                    return true
                }
                if (guardada != null) { a.procesarAdjunto(guardada); return true }
                // Android 8/9 sin MediaStore escribible: la cámara devuelve una miniatura.
                @Suppress("DEPRECATION")
                val mini = datos?.extras?.get("data") as? Bitmap
                if (mini == null) { a.avisar("La cámara no devolvió la foto."); return true }
                val f = File(File(a.cacheDir, "fotos").apply { mkdirs() }, "RAMA_" + System.currentTimeMillis() + ".jpg")
                f.outputStream().use { mini.compress(Bitmap.CompressFormat.JPEG, 92, it) }
                a.procesarAdjunto(Uri.fromFile(f))
                return true
            }
        }
        return false
    }

    // ------------------------------------------------------------ mirar / leer

    /** Después de mostrar el adjunto: lo mira (foto) o lee sus páginas (PDF sin texto). */
    @JvmStatic
    fun completar(a: MainActivity, adj: Adjunto, uri: Uri, vista: VistaRespuesta) {
        val esImagen = adj.tipo == "imagen"
        val esPdfSinTexto = adj.tipo == "pdf" && adj.contenido == null
        if (!esImagen && !esPdfSinTexto) return
        if (VisionRama.instalada(a)) mirar(a, adj, uri, vista)
        else ofrecerVision(a, adj, uri, vista, esImagen)
    }

    private fun ofrecerVision(a: MainActivity, adj: Adjunto, uri: Uri, vista: VistaRespuesta, esImagen: Boolean) {
        val pie = vista.pie
        val estado = android.widget.TextView(a)
        val enCurso = VisionRama.estado(a)
        estado.text = enCurso ?: if (esImagen)
            "Para ver qué hay en la foto (objetos, lugares, texto) necesito RAMA VISIÓN: un modelo de ${VisionRama.MODELO.parametros} " +
                "que mira imágenes en el teléfono, sin internet. Pesa ${ar.rama.ai.descargas.GestorDescargas.legible(VisionRama.bytesTotales())}."
        else "Este PDF no trae texto que Android me deje extraer (o es escaneado). Con RAMA VISIÓN leo sus páginas como si las mirara. " +
            "Pesa ${ar.rama.ai.descargas.GestorDescargas.legible(VisionRama.bytesTotales())}."
        TemaKt.estilo(estado, 12.5f, Colores.TEXTO_2, Peso.MEDIO, 1.3f)
        pie.addView(estado, LinearLayout.LayoutParams(-1, -2).apply { topMargin = TemaKt.dp(a, 10f) })
        val accion = if (esImagen) "Mirar la foto" else "Leer las páginas"
        lateinit var boton: android.widget.TextView
        boton = VistasKt.boton(a, if (VisionRama.descargando(a)) accion else "Descargar RAMA VISIÓN", Colores.ACENTO, null, false) {
            when {
                VisionRama.instalada(a) -> { pie.removeView(estado); pie.removeView(boton); mirar(a, adj, uri, vista) }
                VisionRama.descargando(a) -> a.avisar(VisionRama.estado(a) ?: "Bajando RAMA VISIÓN…")
                else -> {
                    val error = VisionRama.descargar(a)
                    if (error != null) a.avisar("No pude empezar la descarga: $error")
                    else {
                        estado.text = "Bajando RAMA VISIÓN… Cuando termine la miro sola. Podés seguir usando RAMA mientras tanto."
                        boton.text = accion
                        // Al terminar la descarga mira la foto sola (si la pantalla sigue abierta).
                        val vigilar = object : Runnable {
                            override fun run() {
                                if (a.isFinishing || pie.parent == null && !boton.isAttachedToWindow) return
                                if (VisionRama.instalada(a)) { pie.removeView(estado); pie.removeView(boton); mirar(a, adj, uri, vista); return }
                                if (!VisionRama.descargando(a)) {
                                    estado.text = VisionRama.estado(a) ?: "La descarga se detuvo."
                                    boton.text = "Descargar RAMA VISIÓN"
                                    return
                                }
                                VisionRama.estado(a)?.let { estado.text = it + " · cuando termine la miro sola" }
                                a.principal.postDelayed(this, 3000)
                            }
                        }
                        a.principal.postDelayed(vigilar, 3000)
                    }
                }
            }
            kotlin.Unit
        }
        pie.addView(boton, LinearLayout.LayoutParams(-1, -2).apply { topMargin = TemaKt.dp(a, 8f) })
    }

    private fun mirar(a: MainActivity, adj: Adjunto, uri: Uri, vista: VistaRespuesta) {
        val esImagen = adj.tipo == "imagen"
        val base = adj.resumen
        val titulo = if (esImagen) "**Lo que veo:**" else "**Lo que dice:**"
        vista.mostrarTexto(Markdown.INSTANCE.formatear("$base\n\n$titulo\n_Mirando con RAMA VISIÓN…_", emptyList(), null), false)
        var ultimo = 0L
        a.enSegundoPlano("mirando la imagen") {
            val texto = StringBuilder()
            var error: String? = null
            val imagenes: List<Bitmap> = if (esImagen) listOfNotNull(VisionRama.cargarImagen(a, uri)) else VisionRama.paginasPdf(a, uri, PAGINAS_PDF)
            if (imagenes.isEmpty()) error = "no pude abrir la imagen"
            for ((n, img) in imagenes.withIndex()) {
                val previo = texto.toString()
                val encabezado = if (!esImagen && imagenes.size > 1) "— Página ${n + 1} —\n" else ""
                val r = VisionRama.mirar(a, img, !esImagen, null, { parcial ->
                    val ahora = System.currentTimeMillis()
                    if (ahora - ultimo > 250) {
                        ultimo = ahora
                        val mostrar = previo + encabezado + parcial
                        a.principal.post { vista.mostrarTexto(Markdown.INSTANCE.formatear("$base\n\n$titulo\n$mostrar", emptyList(), null), false); a.alFinal() }
                    }
                }, { !a.isFinishing })
                img.recycle()
                if (r.texto != null) texto.append(encabezado).append(r.texto).append("\n\n") else { error = r.error; break }
            }
            val fin = texto.toString().trim()
            a.principal.post {
                if (fin.isNotEmpty()) {
                    adj.contenido = fin
                    vista.mostrarTexto(Markdown.INSTANCE.formatear("$base\n\n$titulo\n$fin", emptyList(), null), false)
                    a.historial.add(Mensaje("assistant", (if (esImagen) "Lo que veo en la imagen «${adj.nombre}»:\n" else "Lo que dice «${adj.nombre}»:\n") + fin))
                    a.guardarChat()
                    a.avisar(if (esImagen) "Ya miré la foto: preguntame lo que quieras." else "Ya leí el documento: preguntame lo que quieras.")
                } else {
                    vista.mostrarTexto(Markdown.INSTANCE.formatear("$base\n\n_No pude mirarla: ${error ?: "error"}._", emptyList(), null), false)
                }
                a.alFinal()
            }
            kotlin.Unit
        }
    }
}

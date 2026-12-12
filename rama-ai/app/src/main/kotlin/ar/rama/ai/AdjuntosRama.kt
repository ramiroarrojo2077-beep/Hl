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

    // ------------------------------------------------------------ adjunto en el mensaje

    /**
     * La ficha del adjunto que va a salir con el próximo mensaje (arriba de la caja de texto):
     * miniatura, nombre, tipo y una X para sacarlo. [adj] null = todavía lo estoy leyendo.
     */
    @JvmStatic
    fun chip(a: MainActivity, adj: Adjunto?, nombre: String, alQuitar: () -> Unit): android.view.View {
        val fila = LinearLayout(a)
        fila.orientation = LinearLayout.HORIZONTAL
        fila.gravity = android.view.Gravity.CENTER_VERTICAL
        fila.background = TemaKt.redondeado(Colores.SUPERFICIE, TemaKt.dp(a, 16f).toFloat(), Colores.BORDE, TemaKt.dp(a, 1f), null)
        fila.setPadding(TemaKt.dp(a, 6f), TemaKt.dp(a, 6f), TemaKt.dp(a, 4f), TemaKt.dp(a, 6f))
        val lado = TemaKt.dp(a, 48f)
        val mini = adj?.miniatura
        val icono = android.widget.ImageView(a)
        if (mini != null) {
            icono.setImageBitmap(mini)
            icono.scaleType = android.widget.ImageView.ScaleType.CENTER_CROP
            icono.clipToOutline = true
            icono.outlineProvider = object : android.view.ViewOutlineProvider() {
                override fun getOutline(v: android.view.View, o: android.graphics.Outline) {
                    o.setRoundRect(0, 0, v.width, v.height, TemaKt.dp(a, 11f).toFloat())
                }
            }
        } else {
            icono.setImageDrawable(Icono(Trazos.INSTANCE.documento(), Colores.TEXTO_2, 2f, false, null))
            val r = TemaKt.dp(a, 13f)
            icono.setPadding(r, r, r, r)
            icono.background = TemaKt.redondeado(Colores.SUPERFICIE_ALTA, TemaKt.dp(a, 11f).toFloat(), 0, 0, null)
        }
        fila.addView(icono, LinearLayout.LayoutParams(lado, lado))
        val textos = LinearLayout(a)
        textos.orientation = LinearLayout.VERTICAL
        val t1 = android.widget.TextView(a)
        t1.text = nombre
        TemaKt.estilo(t1, 13.5f, Colores.TEXTO, Peso.NEGRITA, 1.2f)
        t1.maxLines = 1
        t1.ellipsize = android.text.TextUtils.TruncateAt.MIDDLE
        textos.addView(t1)
        val t2 = android.widget.TextView(a)
        t2.text = if (adj == null) "Leyendo…" else adj.tipo + " · " + AnalizadorAdjuntos.INSTANCE.pesoLegible(adj.tamanioBytes) +
            " · escribí qué querés saber"
        TemaKt.estilo(t2, 11.5f, Colores.TEXTO_3, Peso.MEDIO, 1.0f)
        t2.maxLines = 1
        t2.ellipsize = android.text.TextUtils.TruncateAt.END
        textos.addView(t2)
        fila.addView(textos, LinearLayout.LayoutParams(0, -2, 1f).apply { leftMargin = TemaKt.dp(a, 10f); rightMargin = TemaKt.dp(a, 6f) })
        val x = VistasKt.botonIcono(a, Trazos.INSTANCE.cerrar(), "Quitar el adjunto", 34f, 16f, Colores.TEXTO_2, 0, 0, false) { alQuitar(); kotlin.Unit }
        fila.addView(x, LinearLayout.LayoutParams(TemaKt.dp(a, 34f), TemaKt.dp(a, 34f)))
        return fila
    }

    /** Lo que se pregunta si se manda el adjunto sin escribir nada. */
    @JvmStatic
    fun preguntaPorDefecto(adj: Adjunto): String = when (adj.tipo) {
        "imagen" -> "¿Qué hay en esta imagen?"
        "video" -> "¿Qué es este video?"
        else -> "Resumime este archivo."
    }

    /** Pista de la caja de texto mientras hay un adjunto esperando. */
    @JvmStatic
    fun pista(adj: Adjunto): String = if (adj.tipo == "imagen") "¿Qué querés saber de la foto?" else "¿Qué querés saber del archivo?"

    private val SOBRE_LA_FOTO = Regex("\\b(foto|fotito|fotografia|imagen|captura|pantallazo|se ve|ves|aparece|aparecen|sale|salen|hay en|hay ahi|en la foto|dibujo|cartel|color|colores|fondo|izquierda|derecha|arriba|abajo)\\b")
    private val VAGA = Regex("\\b(esto|esta|este|eso|esa|ese|estos|estas|ahi|aca|cual|cuales|cuantos|cuantas|que dice|que es|quien|donde)\\b")

    /**
     * Una pregunta de seguimiento habla de la última foto (y hay que volver a mirarla):
     * la nombra, o es vaga («¿y eso qué es?») y la foto se mandó hace poco.
     */
    @JvmStatic
    fun preguntaPorLaFoto(texto: String, mensajesDesde: Int): Boolean {
        val p = ar.rama.ai.motor.Texto.INSTANCE.normalizar(texto)
        if (ar.rama.ai.motor.Asistente.PREGUNTA_POR_DATOS.containsMatchIn(p)) return false
        if (SOBRE_LA_FOTO.containsMatchIn(p)) return true
        return mensajesDesde <= 4 && VAGA.containsMatchIn(p)
    }

    /**
     * Responde [pregunta] mirando la foto con RAMA VISIÓN, en [vista]. Lo que importa es la
     * pregunta: no se describe la foto entera ni se dan datos del archivo.
     */
    @JvmStatic
    fun responderSobreImagen(a: MainActivity, adj: Adjunto, pregunta: String, vista: VistaRespuesta) {
        val uri = adj.uri
        if (uri == null) {
            terminar(a, vista, a.chatActual, "No tengo la foto a mano para mirarla de nuevo: mandámela otra vez.")
            return
        }
        if (!VisionRama.instalada(a)) {
            ofrecerVision(a, vista, true) { responderSobreImagen(a, adj, pregunta, vista) }
            return
        }
        val chat = a.chatActual
        a.empezarVision()
        vista.mostrarPuntos()
        var ultimo = 0L
        a.enSegundoPlano("mirando la imagen") {
            var r: VisionRama.Resultado
            try {
                val img = VisionRama.cargarImagen(a, uri)
                r = if (img == null) VisionRama.Resultado(null, "no pude abrir la foto (puede que ya no esté o que la app que la compartió no me deje)")
                else try {
                    VisionRama.mirar(a, img, false, pregunta, { parcial ->
                        val ahora = System.currentTimeMillis()
                        if (ahora - ultimo > 250) {
                            ultimo = ahora
                            a.principal.post { vista.quitarPuntos(); vista.mostrarTexto(Markdown.INSTANCE.formatear(parcial, emptyList(), null), false); a.alFinal() }
                        }
                    }, { !a.detener && !a.isFinishing })
                } finally { img.recycle() }
            } catch (t: Throwable) {
                r = VisionRama.Resultado(null, t.message ?: t.javaClass.simpleName)
            }
            val texto = r.texto
            if (texto != null) synchronized(adj) {
                // Lo que ya se vio queda para que el modelo principal también pueda usarlo.
                adj.contenido = ((adj.contenido?.let { it + "\n\n" } ?: "") + "Pregunta: $pregunta\nRespuesta: $texto").takeLast(6000)
            }
            val fin = texto ?: if (a.detener) "(detenido)" else "No pude mirar la foto: ${r.error ?: "error"}."
            a.principal.post { terminar(a, vista, chat, fin) }
            kotlin.Unit
        }
    }

    private fun terminar(a: MainActivity, vista: VistaRespuesta, chat: String, texto: String) {
        vista.quitarPuntos()
        vista.mostrarTexto(Markdown.INSTANCE.formatear(texto, emptyList(), null), false)
        a.terminarVision(chat, texto)
        a.alFinal()
    }

    /**
     * PDF escaneado (sin texto que Android deje extraer): lee hasta [PAGINAS_PDF] páginas con
     * RAMA VISIÓN y después [listo] sigue con la respuesta normal. [vista] muestra el avance.
     */
    @JvmStatic
    fun leerPaginas(a: MainActivity, adj: Adjunto, vista: VistaRespuesta, listo: Runnable) {
        val uri = adj.uri
        if (uri == null) { listo.run(); return }
        if (!VisionRama.instalada(a)) {
            ofrecerVision(a, vista, false) { leerPaginas(a, adj, vista, listo) }
            return
        }
        a.empezarVision()
        vista.mostrarTexto(Markdown.INSTANCE.formatear("_Leyendo las páginas con RAMA VISIÓN…_", emptyList(), null), false)
        a.enSegundoPlano("leyendo el documento") {
            val texto = StringBuilder()
            try {
                val paginas = VisionRama.paginasPdf(a, uri, PAGINAS_PDF)
                for ((n, img) in paginas.withIndex()) {
                    if (a.detener) { img.recycle(); continue }
                    a.principal.post {
                        vista.mostrarTexto(Markdown.INSTANCE.formatear("_Leyendo la página ${n + 1} de ${paginas.size} con RAMA VISIÓN…_", emptyList(), null), false)
                    }
                    val r = try { VisionRama.mirar(a, img, true, null, { }, { !a.detener && !a.isFinishing }) } finally { img.recycle() }
                    r.texto?.let { texto.append("— Página ${n + 1} —\n").append(it).append("\n\n") }
                }
            } catch (t: Throwable) {
            }
            val fin = texto.toString().trim()
            if (fin.isNotEmpty()) adj.contenido = fin
            a.principal.post {
                a.salirDeVision()
                if (a.detener) vista.mostrarTexto(Markdown.INSTANCE.formatear("(detenido)", emptyList(), null), false)
                else listo.run()
            }
            kotlin.Unit
        }
    }

    private fun ofrecerVision(a: MainActivity, vista: VistaRespuesta, esImagen: Boolean, alInstalar: () -> Unit) {
        vista.quitarPuntos()
        vista.mostrarTexto(Markdown.INSTANCE.formatear(
            if (esImagen) "Para contestarte sobre la foto tengo que mirarla, y para eso necesito **RAMA VISIÓN**."
            else "Este PDF no trae texto que Android me deje extraer (es escaneado): para leerlo necesito **RAMA VISIÓN**.",
            emptyList(), null), false)
        val pie = vista.pie
        val estado = android.widget.TextView(a)
        estado.text = VisionRama.estado(a) ?: ("Es un modelo de ${VisionRama.MODELO.parametros} que mira imágenes en el teléfono, sin internet. " +
            "Pesa ${ar.rama.ai.descargas.GestorDescargas.legible(VisionRama.bytesTotales())}. Cuando termine de bajar, te contesto solo.")
        TemaKt.estilo(estado, 12.5f, Colores.TEXTO_2, Peso.MEDIO, 1.3f)
        pie.addView(estado, LinearLayout.LayoutParams(-1, -2).apply { topMargin = TemaKt.dp(a, 10f) })
        lateinit var boton: android.widget.TextView
        var vigilando = false
        fun listo() { pie.removeView(estado); pie.removeView(boton); alInstalar() }
        val vigilar = object : Runnable {
            override fun run() {
                if (a.isFinishing || !boton.isAttachedToWindow) return
                if (VisionRama.instalada(a)) { listo(); return }
                if (!VisionRama.descargando(a)) {
                    vigilando = false
                    estado.text = VisionRama.estado(a) ?: "La descarga se detuvo."
                    boton.text = "Descargar RAMA VISIÓN"
                    return
                }
                VisionRama.estado(a)?.let { estado.text = "$it · cuando termine te contesto" }
                a.principal.postDelayed(this, 3000)
            }
        }
        fun vigilar() { if (!vigilando) { vigilando = true; a.principal.postDelayed(vigilar, 3000) } }
        boton = VistasKt.boton(a, if (VisionRama.descargando(a)) "Bajando RAMA VISIÓN…" else "Descargar RAMA VISIÓN", Colores.ACENTO, null, false) {
            when {
                VisionRama.instalada(a) -> listo()
                VisionRama.descargando(a) -> { a.avisar(VisionRama.estado(a) ?: "Bajando RAMA VISIÓN…"); vigilar() }
                else -> {
                    val error = VisionRama.descargar(a)
                    if (error != null) a.avisar("No pude empezar la descarga: $error")
                    else {
                        estado.text = "Bajando RAMA VISIÓN… Cuando termine te contesto solo. Podés seguir usando RAMA mientras tanto."
                        boton.text = "Bajando RAMA VISIÓN…"
                        vigilar()
                    }
                }
            }
            kotlin.Unit
        }
        pie.addView(boton, LinearLayout.LayoutParams(-1, -2).apply { topMargin = TemaKt.dp(a, 8f) })
        if (VisionRama.descargando(a)) vigilar()
    }
}

package ar.rama.ai;

import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.pdf.PdfRenderer;
import android.media.ExifInterface;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import kotlin.KotlinVersion;
import kotlin.Pair;
import kotlin.TuplesKt;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.io.CloseableKt;
import kotlin.jvm.internal.Intrinsics;
import kotlin.jvm.internal.StringCompanionObject;
import kotlin.math.MathKt;
import kotlin.text.StringsKt;
public final class AnalizadorAdjuntos {
    public static final AnalizadorAdjuntos INSTANCE = new AnalizadorAdjuntos();
    static final int LADO_MINIATURA = 512;

    AnalizadorAdjuntos() {
    }

    public final Adjunto analizar(Context contexto, Uri uri) {
        long tamanio;
        String mime;
        String nombre;
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(uri, "uri");
        String type = contexto.getContentResolver().getType(uri);
        if (type == null) {
            type = "application/octet-stream";
        }
        Pair<String, Long> pairNombreYTamanio = nombreYTamanio(contexto, uri);
        String nombre2 = pairNombreYTamanio.component1();
        long tamanio2 = pairNombreYTamanio.component2().longValue();
        if (Intrinsics.areEqual(type, "application/octet-stream")) {
            // El proveedor no informó el tipo (p. ej. una foto recién sacada): se deduce de la extensión.
            String porExtension = android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(ar.rama.ai.vision.LectorArchivos.extension(nombre2));
            if (porExtension != null) {
                type = porExtension;
            }
        }
        String mime2 = type;
        if (KtCompat.startsWith$default(mime2, "image/", false, 2, (Object) null)) {
            return analizarImagen(contexto, uri, nombre2, mime2, tamanio2);
        }
        if (KtCompat.startsWith$default(mime2, "video/", false, 2, (Object) null)) {
            return analizarVideo(contexto, uri, nombre2, mime2, tamanio2);
        }
        if (Intrinsics.areEqual(mime2, "application/pdf")) {
            tamanio = tamanio2;
            mime = mime2;
            nombre = nombre2;
        } else {
            String lowerCase = nombre2.toLowerCase(Locale.ROOT);
            Intrinsics.checkNotNullExpressionValue(lowerCase, "toLowerCase(...)");
            if (!KtCompat.endsWith$default(lowerCase, ".pdf", false, 2, (Object) null)) {
                String texto = ar.rama.ai.vision.LectorArchivos.leer(contexto, uri, nombre2, mime2);
                if (texto != null) {
                    return adjuntoDeTexto(nombre2, mime2, tamanio2, texto);
                }
                return new Adjunto(nombre2, "archivo", mime2, tamanio2, null, CollectionsKt.listOf(new Pair[]{TuplesKt.to("Tipo", mime2), TuplesKt.to("Tamaño", pesoLegible(tamanio2))}), "Recibí «" + nombre2 + "» (" + mime2 + ", " + pesoLegible(tamanio2) + "). Este formato no lo sé abrir: leo imágenes, PDFs, videos, Word, Excel, PowerPoint, texto y código.", CollectionsKt.listOf(new String[]{"Tipo MIME no reconocido: " + mime2, "Sin analizador específico para este formato"}));
            }
            tamanio = tamanio2;
            mime = mime2;
            nombre = nombre2;
        }
        return analizarPdf(contexto, uri, nombre, mime, tamanio);
    }

    final Adjunto analizarImagen(Context contexto, Uri uri, String nombre, String mime, long tamanio) {
        Object element$iv;
        List pasos = new ArrayList();
        BitmapFactory.Options $this$analizarImagen_u24lambda_u240 = new BitmapFactory.Options();
        $this$analizarImagen_u24lambda_u240.inJustDecodeBounds = true;
        try (InputStream it = contexto.getContentResolver().openInputStream(uri)) {
            if (it != null) {
                BitmapFactory.decodeStream(it, null, $this$analizarImagen_u24lambda_u240);
            }
        } catch (java.io.IOException e) {
            throw KtCompat.sneaky(e);
        }
        int ancho = $this$analizarImagen_u24lambda_u240.outWidth;
        int alto = $this$analizarImagen_u24lambda_u240.outHeight;
        String str = $this$analizarImagen_u24lambda_u240.outMimeType;
        if (str == null) {
            str = mime;
        }
        pasos.add("Leí el encabezado: " + ancho + "x" + alto + " px, formato " + str);
        Bitmap miniatura = decodificarEscalada(contexto, uri, ancho, alto);
        pasos.add("Decodifiqué una miniatura de " + (miniatura != null ? miniatura.getWidth() : 0) + "x" + (miniatura != null ? miniatura.getHeight() : 0) + " px");
        Pair[] pairArr = new Pair[5];
        pairArr[0] = TuplesKt.to("Dimensiones", ancho + " x " + alto + " px");
        StringCompanionObject stringCompanionObject = StringCompanionObject.INSTANCE;
        String str2 = String.format(Locale.US, "%.1f MP", Arrays.copyOf(new Object[]{Double.valueOf((ancho * alto) / 1000000.0d)}, 1));
        Intrinsics.checkNotNullExpressionValue(str2, "format(...)");
        pairArr[1] = TuplesKt.to("Megapíxeles", str2);
        pairArr[2] = TuplesKt.to("Proporción", proporcion(ancho, alto));
        String str3 = $this$analizarImagen_u24lambda_u240.outMimeType;
        if (str3 == null) {
            str3 = mime;
        }
        pairArr[3] = TuplesKt.to("Formato", str3);
        pairArr[4] = TuplesKt.to("Tamaño", pesoLegible(tamanio));
        List datos = CollectionsKt.mutableListOf(pairArr);
        Par tono = miniatura != null ? INSTANCE.colorPredominante(miniatura) : null;
        if (tono != null) {
            datos.add(TuplesKt.to("Color medio", tono.getPrimero()));
            datos.add(TuplesKt.to("Luminosidad", tono.getSegundo()));
            pasos.add("Promedié los píxeles de la miniatura: " + tono.getPrimero() + ", " + tono.getSegundo());
        }
        Iterable exif = leerExif(contexto, uri);
        if (!((Collection) exif).isEmpty()) {
            datos.addAll((Collection) exif);
            pasos.add("Encontré metadatos EXIF: " + KtCompat.joinToString$default(exif, ", ", null, null, 0, null, new AnalizadorAdjuntos$$ExternalSyntheticLambda0(), 30, null));
        } else {
            pasos.add("La imagen no trae metadatos EXIF (o fueron borrados al compartirla)");
        }
        String orientacion = ancho > alto ? "horizontal" : alto > ancho ? "vertical" : "cuadrada";
        StringBuilder $this$analizarImagen_u24lambda_u245 = new StringBuilder();
        $this$analizarImagen_u24lambda_u245.append("Es una imagen " + orientacion + " de " + ancho + " x " + alto + " px");
        if (tono != null) {
            String lowerCase = tono.getPrimero().toLowerCase(Locale.ROOT);
            Intrinsics.checkNotNullExpressionValue(lowerCase, "toLowerCase(...)");
            $this$analizarImagen_u24lambda_u245.append(", donde predomina " + lowerCase);
        }
        $this$analizarImagen_u24lambda_u245.append(". Pesa " + INSTANCE.pesoLegible(tamanio) + ".");
        Iterable $this$firstOrNull$iv = exif;
        Iterator it2 = $this$firstOrNull$iv.iterator();
        while (true) {
            if (!it2.hasNext()) {
                element$iv = null;
                break;
            }
            element$iv = it2.next();
            Pair it3 = (Pair) element$iv;
            int ancho2 = ancho;
            Iterable $this$firstOrNull$iv2 = $this$firstOrNull$iv;
            if (Intrinsics.areEqual(it3.getFirst(), "Cámara")) {
                break;
            }
            ancho = ancho2;
            $this$firstOrNull$iv = $this$firstOrNull$iv2;
        }
        Pair pair = (Pair) element$iv;
        String camara = pair != null ? (String) pair.getSecond() : null;
        if (camara != null) {
            $this$analizarImagen_u24lambda_u245.append(" Según el EXIF la sacó una " + camara + ".");
        }
        String resumen = $this$analizarImagen_u24lambda_u245.toString();
        Intrinsics.checkNotNullExpressionValue(resumen, "toString(...)");
        return new Adjunto(nombre, "imagen", mime, tamanio, miniatura, datos, resumen, pasos);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence analizarImagen$lambda$3(Pair it) {
        Intrinsics.checkNotNullParameter(it, "it");
        return (CharSequence) it.getFirst();
    }

    final Bitmap decodificarEscalada(Context contexto, Uri uri, int ancho, int alto) {
        if (ancho <= 0 || alto <= 0) {
            return null;
        }
        int escala = 1;
        while (Math.max(ancho, alto) / escala > 512) {
            escala *= 2;
        }
        BitmapFactory.Options opciones = new BitmapFactory.Options();
        opciones.inSampleSize = escala;
        try {
            InputStream inputStreamOpenInputStream = contexto.getContentResolver().openInputStream(uri);
            if (inputStreamOpenInputStream == null) {
                return null;
            }
            InputStream inputStream = inputStreamOpenInputStream;
            try {
                InputStream it = inputStream;
                Bitmap bitmapDecodeStream = BitmapFactory.decodeStream(it, null, opciones);
                CloseableKt.closeFinally(inputStream, null);
                return bitmapDecodeStream;
            } finally {
            }
        } catch (Exception e) {
            return null;
        }
    }
    static final /* data */ class Par {
        final String primero;
        final String segundo;

        public static /* synthetic */ Par copy$default(Par par, String str, String str2, int i, Object obj) {
            if ((i & 1) != 0) {
                str = par.primero;
            }
            if ((i & 2) != 0) {
                str2 = par.segundo;
            }
            return par.copy(str, str2);
        }

        public final String component1() {
            return this.primero;
        }

        public final String component2() {
            return this.segundo;
        }

        public final Par copy(String primero, String segundo) {
            Intrinsics.checkNotNullParameter(primero, "primero");
            Intrinsics.checkNotNullParameter(segundo, "segundo");
            return new Par(primero, segundo);
        }

        public boolean equals(Object other) {
            if (this == other) {
                return true;
            }
            if (!(other instanceof Par)) {
                return false;
            }
            Par par = (Par) other;
            return Intrinsics.areEqual(this.primero, par.primero) && Intrinsics.areEqual(this.segundo, par.segundo);
        }

        public int hashCode() {
            return (this.primero.hashCode() * 31) + this.segundo.hashCode();
        }

        public String toString() {
            return "Par(primero=" + this.primero + ", segundo=" + this.segundo + ")";
        }

        public Par(String primero, String segundo) {
            Intrinsics.checkNotNullParameter(primero, "primero");
            Intrinsics.checkNotNullParameter(segundo, "segundo");
            this.primero = primero;
            this.segundo = segundo;
        }

        public final String getPrimero() {
            return this.primero;
        }

        public final String getSegundo() {
            return this.segundo;
        }
    }

    final Par colorPredominante(Bitmap bitmap) {
        String brillo;
        String nombre;
        long rojo = 0;
        long verde = 0;
        long azul = 0;
        long muestras = 0;
        int salto = Math.max(1, Math.min(bitmap.getWidth(), bitmap.getHeight()) / 64);
        for (int y = 0; y < bitmap.getHeight(); y += salto) {
            for (int x = 0; x < bitmap.getWidth(); x += salto) {
                int pixel = bitmap.getPixel(x, y);
                rojo += (pixel >> 16) & KotlinVersion.MAX_COMPONENT_VALUE;
                verde += (pixel >> 8) & KotlinVersion.MAX_COMPONENT_VALUE;
                azul += pixel & KotlinVersion.MAX_COMPONENT_VALUE;
                muestras++;
            }
        }
        if (muestras == 0) {
            return new Par("indefinido", "indefinida");
        }
        int r = (int) (rojo / muestras);
        int g = (int) (verde / muestras);
        int b = (int) (azul / muestras);
        double luminancia = (((r * 0.2126d) + (g * 0.7152d)) + (b * 0.0722d)) / 255.0d;
        if (luminancia < 0.25d) {
            brillo = "oscura";
        } else if (luminancia < 0.5d) {
            brillo = "media-oscura";
        } else {
            brillo = luminancia < 0.75d ? "media-clara" : "clara";
        }
        if (r > g + 20 && r > b + 20) {
            nombre = "un rojo cálido";
        } else if (g > r + 20 && g > b + 20) {
            nombre = "un verde";
        } else if (b > r + 20 && b > g + 20) {
            nombre = "un azul frío";
        } else if (r > 200 && g > 200 && b > 200) {
            nombre = "el blanco";
        } else if (r >= 60 || g >= 60 || b >= 60) {
            nombre = (r <= g || g <= b) ? "un gris neutro" : "un tono cálido (tierra)";
        } else {
            nombre = "el negro";
        }
        String str = String.format("%02X%02X%02X", Arrays.copyOf(new Object[]{Integer.valueOf(r), Integer.valueOf(g), Integer.valueOf(b)}, 3));
        Intrinsics.checkNotNullExpressionValue(str, "format(...)");
        return new Par(nombre + " (#" + str + ")", brillo + " (" + MathKt.roundToInt(100 * luminancia) + "%)");
    }

    final List<Pair<String, String>> leerExif(Context contexto, Uri uri) {
        List<Pair<String, String>> datos = new ArrayList<>();
        try (InputStream flujo = contexto.getContentResolver().openInputStream(uri)) {
            if (flujo == null) {
                return datos;
            }
            ExifInterface exif = new ExifInterface(flujo);
            String attribute = exif.getAttribute("Make");
            String marca = attribute != null ? StringsKt.trim((CharSequence) attribute).toString() : null;
            String attribute2 = exif.getAttribute("Model");
            String modelo = attribute2 != null ? StringsKt.trim((CharSequence) attribute2).toString() : null;
            if ((marca != null && marca.length() > 0) || (modelo != null && modelo.length() > 0)) {
                datos.add(TuplesKt.to("Cámara", KtCompat.joinToString$default(CollectionsKt.listOfNotNull(new String[]{marca, modelo}), " ", null, null, 0, null, null, 62, null)));
            }
            String it = exif.getAttribute("DateTime");
            if (it != null) {
                datos.add(TuplesKt.to("Tomada", it));
            }
            String it2 = exif.getAttribute("FNumber");
            if (it2 != null) {
                datos.add(TuplesKt.to("Apertura", "f/" + it2));
            }
            String it3 = exif.getAttribute("ExposureTime");
            if (it3 != null) {
                datos.add(TuplesKt.to("Exposición", it3 + " s"));
            }
            String it4 = exif.getAttribute("ISOSpeedRatings");
            if (it4 != null) {
                datos.add(TuplesKt.to("ISO", it4));
            }
        } catch (Exception e) {
        }
        return datos;
    }

    /* JADX WARN: Not initialized variable reg: 18, insn: 0x02b3: MOVE (r3 I:??[OBJECT, ARRAY]) = (r18 I:??[OBJECT, ARRAY] A[D('descriptor' android.os.ParcelFileDescriptor)]), block:B:79:0x02b0 */
    /* JADX WARN: Not initialized variable reg: 19, insn: 0x02b5: MOVE (r4 I:??[OBJECT, ARRAY]) = (r19 I:??[OBJECT, ARRAY] A[D('renderizador' android.graphics.pdf.PdfRenderer)]), block:B:79:0x02b0 */
    /* JADX WARN: Removed duplicated region for block: B:100:0x02c0 A[EXC_TOP_SPLITTER, SYNTHETIC] */
    /* JADX WARN: Removed duplicated region for block: B:113:? A[SYNTHETIC] */
    /* JADX WARN: Removed duplicated region for block: B:94:0x02b9 A[EXC_TOP_SPLITTER, SYNTHETIC] */
    /* JADX WARN: Unreachable blocks removed: 2, instructions: 2 */
    /* JADX WARN: Unreachable blocks removed: 2, instructions: 5 */
    /*
        Code decompiled incorrectly, please refer to instructions dump.
    */
    final Adjunto analizarPdf(Context contexto, Uri uri, String nombre, String mime, long tamanio) {
        List pasos = new ArrayList();
        ParcelFileDescriptor descriptor = null;
        PdfRenderer renderizador = null;
        try {
            descriptor = contexto.getContentResolver().openFileDescriptor(uri, "r");
            if (descriptor == null) {
                throw new IllegalStateException("no pude abrir el archivo");
            }
            renderizador = new PdfRenderer(descriptor);
            int paginas = renderizador.getPageCount();
            pasos.add("Abrí el PDF con PdfRenderer: " + paginas + " páginas");
            PdfRenderer.Page primera = renderizador.openPage(0);
            int anchoPt = primera.getWidth();
            int altoPt = primera.getHeight();
            float escala = 512.0f / Math.max(anchoPt, altoPt);
            Bitmap miniatura = Bitmap.createBitmap(Math.max(1, (int) (anchoPt * escala)), Math.max(1, (int) (altoPt * escala)), Bitmap.Config.ARGB_8888);
            miniatura.eraseColor(-1);
            primera.render(miniatura, null, null, 1);
            primera.close();
            pasos.add("Rendericé la portada a " + miniatura.getWidth() + "x" + miniatura.getHeight() + " px");
            String tamanioHoja = describirHoja(anchoPt, altoPt);
            pasos.add("Medí la página: " + anchoPt + " x " + altoPt + " pt -> " + tamanioHoja);
            List datos = CollectionsKt.listOf(new Pair[]{
                    TuplesKt.to("Páginas", String.valueOf(paginas)),
                    TuplesKt.to("Página 1", anchoPt + " x " + altoPt + " pt"),
                    TuplesKt.to("Formato", tamanioHoja),
                    TuplesKt.to("Orientación", anchoPt > altoPt ? "apaisada" : "vertical"),
                    TuplesKt.to("Tamaño", pesoLegible(tamanio))});
            String texto = ar.rama.ai.vision.LectorArchivos.textoPdf(contexto, uri, 40);
            String resumen = "Es un PDF de " + paginas + " " + (paginas == 1 ? "página" : "páginas") + ", en " + tamanioHoja + " " + (anchoPt > altoPt ? "apaisado" : "vertical") + ", de " + pesoLegible(tamanio) + ".";
            if (texto != null) {
                pasos.add("Extraje el texto de las páginas: " + texto.length() + " caracteres");
                resumen = resumen + " Leí su texto (" + texto.length() + " caracteres). Empieza así:\n\n> " + vistaPrevia(texto, 280);
            }
            Adjunto adjunto = new Adjunto(nombre, "pdf", mime, tamanio, miniatura, datos, resumen, pasos);
            adjunto.contenido = texto;
            return adjunto;
        } catch (Exception e) {
            String message = e.getMessage();
            if (message == null) {
                message = "archivo ilegible";
            }
            return new Adjunto(nombre, "pdf", mime, tamanio, null, CollectionsKt.listOf(TuplesKt.to("Tamaño", pesoLegible(tamanio))),
                    "Recibí «" + nombre + "», pero no pude abrirlo como PDF (" + message + "). Puede estar protegido con contraseña o dañado.",
                    CollectionsKt.plus((Collection<? extends String>) pasos, "Falló PdfRenderer: " + e.getMessage()));
        } finally {
            if (renderizador != null) {
                try { renderizador.close(); } catch (Exception ignorada) { }
            }
            if (descriptor != null) {
                try { descriptor.close(); } catch (Exception ignorada) { }
            }
        }
    }

    final Adjunto adjuntoDeTexto(String nombre, String mime, long tamanio, String texto) {
        int lineas = texto.isEmpty() ? 0 : texto.split("\n", -1).length;
        String ext = ar.rama.ai.vision.LectorArchivos.extension(nombre);
        boolean office = ar.rama.ai.vision.LectorArchivos.esOffice(nombre);
        List datos = CollectionsKt.listOf(new Pair[]{
                TuplesKt.to("Tipo", office ? ext.toUpperCase(Locale.ROOT) : mime),
                TuplesKt.to("Líneas", String.valueOf(lineas)),
                TuplesKt.to("Caracteres", String.valueOf(texto.length())),
                TuplesKt.to("Tamaño", pesoLegible(tamanio))});
        String resumen = "Leí «" + nombre + "»: " + lineas + (lineas == 1 ? " línea" : " líneas") + " y " + texto.length() + " caracteres. Empieza así:\n\n> " + vistaPrevia(texto, 280);
        Adjunto adjunto = new Adjunto(nombre, office ? "documento" : "texto", mime, tamanio, null, datos, resumen,
                CollectionsKt.listOf("Leí el contenido completo del archivo (" + texto.length() + " caracteres)"));
        adjunto.contenido = texto;
        return adjunto;
    }

    static String vistaPrevia(String texto, int largo) {
        String t = texto.replaceAll("\\s+", " ").trim();
        return t.length() > largo ? t.substring(0, largo) + "…" : t;
    }

    final String describirHoja(int anchoPt, int altoPt) {
        int menor = Math.min(anchoPt, altoPt);
        int mayor = Math.max(anchoPt, altoPt);
        return (cerca$default(this, menor, 595, 0, 4, null) && cerca$default(this, mayor, 842, 0, 4, null)) ? "A4" : (cerca$default(this, menor, 612, 0, 4, null) && cerca$default(this, mayor, 792, 0, 4, null)) ? "Carta" : (cerca$default(this, menor, 842, 0, 4, null) && cerca$default(this, mayor, 1191, 0, 4, null)) ? "A3" : (cerca$default(this, menor, 420, 0, 4, null) && cerca$default(this, mayor, 595, 0, 4, null)) ? "A5" : menor + "x" + mayor + " pt";
    }

    static /* synthetic */ boolean cerca$default(AnalizadorAdjuntos analizadorAdjuntos, int i, int i2, int i3, int i4, Object obj) {
        if ((i4 & 4) != 0) {
            i3 = 6;
        }
        return analizadorAdjuntos.cerca(i, i2, i3);
    }

    final boolean cerca(int valor, int objetivo, int tolerancia) {
        return Math.abs(valor - objetivo) <= tolerancia;
    }

    /* JADX WARN: Removed duplicated region for block: B:13:0x003e  */
    /*
        Code decompiled incorrectly, please refer to instructions dump.
    */
    final Adjunto analizarVideo(Context contexto, Uri uri, String nombre, String mime, long tamanio) {
        List pasos = new ArrayList();
        MediaMetadataRetriever lector = new MediaMetadataRetriever();
        try {
            lector.setDataSource(contexto, uri);
            long duracionMs = numero(lector.extractMetadata(9));
            int ancho = (int) numero(lector.extractMetadata(18));
            int alto = (int) numero(lector.extractMetadata(19));
            int rotacion = (int) numero(lector.extractMetadata(24));
            String bitrateTxt = lector.extractMetadata(20);
            Long bitrate = bitrateTxt != null ? StringsKt.toLongOrNull(bitrateTxt) : null;
            String cuadrosTxt = lector.extractMetadata(32);
            Integer cuadros = cuadrosTxt != null ? StringsKt.toIntOrNull(cuadrosTxt) : null;
            pasos.add("Leí los metadatos con MediaMetadataRetriever");
            pasos.add("Duración " + duracionMs + " ms, resolución " + ancho + "x" + alto + ", rotación " + rotacion + "°");
            Bitmap miniatura = lector.getFrameAtTime(100 * duracionMs, 2);
            pasos.add(miniatura != null ? "Extraje un fotograma del 10% de la duración" : "No pude extraer un fotograma (códec no soportado)");
            Double fps = (cuadros == null || duracionMs <= 0) ? null : Double.valueOf((cuadros.intValue() * 1000.0d) / duracionMs);
            boolean girado = rotacion == 90 || rotacion == 270;
            int visibleAncho = girado ? alto : ancho;
            int visibleAlto = girado ? ancho : alto;
            List datos = CollectionsKt.mutableListOf(new Pair[]{
                    TuplesKt.to("Duración", duracionLegible(duracionMs)),
                    TuplesKt.to("Resolución", visibleAncho + " x " + visibleAlto + " px"),
                    TuplesKt.to("Calidad", etiquetaResolucion(visibleAncho, visibleAlto)),
                    TuplesKt.to("Orientación", visibleAncho >= visibleAlto ? "horizontal" : "vertical"),
                    TuplesKt.to("Formato", mime),
                    TuplesKt.to("Tamaño", pesoLegible(tamanio))});
            if (bitrate != null) {
                datos.add(TuplesKt.to("Bitrate", (bitrate.longValue() / 1000) + " kbps"));
            }
            String extraFps = "";
            if (fps != null) {
                datos.add(TuplesKt.to("Cuadros por segundo", String.format(Locale.US, "%.1f fps", fps)));
                extraFps = " Va a " + String.format(Locale.US, "%.0f", fps) + " cuadros por segundo.";
            }
            String resumen = "Es un video de " + duracionLegible(duracionMs) + " en " + visibleAncho + " x " + visibleAlto + " (" + etiquetaResolucion(visibleAncho, visibleAlto) + "), " + (visibleAncho >= visibleAlto ? "horizontal" : "vertical") + ", de " + pesoLegible(tamanio) + "." + extraFps + "\n\nTe saqué un fotograma de muestra. Los metadatos los leo enteros; el contenido, no.";
            return new Adjunto(nombre, "video", mime, tamanio, miniatura, datos, resumen, pasos);
        } catch (Exception e) {
            String message = e.getMessage();
            if (message == null) {
                message = "formato no soportado";
            }
            return new Adjunto(nombre, "video", mime, tamanio, null, CollectionsKt.listOf(TuplesKt.to("Tamaño", pesoLegible(tamanio))),
                    "Recibí «" + nombre + "» pero no pude leer sus metadatos (" + message + ").",
                    CollectionsKt.plus((Collection<? extends String>) pasos, "Falló MediaMetadataRetriever: " + e.getMessage()));
        } finally {
            try { lector.release(); } catch (Exception ignorada) { }
        }
    }

    static long numero(String texto) {
        Long valor = texto != null ? StringsKt.toLongOrNull(texto) : null;
        return valor != null ? valor.longValue() : 0L;
    }

    final String etiquetaResolucion(int ancho, int alto) {
        int menor = Math.min(ancho, alto);
        return menor >= 2160 ? "4K" : menor >= 1440 ? "2K / QHD" : menor >= 1080 ? "Full HD" : menor >= 720 ? "HD" : menor >= 480 ? "SD" : "baja";
    }

    final Pair<String, Long> nombreYTamanio(Context contexto, Uri uri) {
        String objSubstringAfterLast$default;
        String lastPathSegment = uri.getLastPathSegment();
        if (lastPathSegment == null || (objSubstringAfterLast$default = KtCompat.substringAfterLast$default(lastPathSegment, '/', (String) null, 2, (Object) null)) == null) {
            objSubstringAfterLast$default = "archivo";
        }
        String nombre = objSubstringAfterLast$default;
        long tamanio = 0;
        try {
            Cursor cursorQuery = contexto.getContentResolver().query(uri, null, null, null, null);
            if (cursorQuery != null) {
                Cursor cursor = cursorQuery;
                try {
                    Cursor cursor2 = cursor;
                    if (cursor2.moveToFirst()) {
                        int iNombre = cursor2.getColumnIndex("_display_name");
                        int iTamanio = cursor2.getColumnIndex("_size");
                        if (iNombre >= 0 && !cursor2.isNull(iNombre)) {
                            nombre = cursor2.getString(iNombre);
                        }
                        if (iTamanio >= 0 && !cursor2.isNull(iTamanio)) {
                            tamanio = cursor2.getLong(iTamanio);
                        }
                    }
                    Unit unit = Unit.INSTANCE;
                    CloseableKt.closeFinally(cursor, null);
                } finally {
                }
            }
        } catch (Exception e) {
        }
        if (tamanio <= 0 && "file".equals(uri.getScheme()) && uri.getPath() != null) {
            tamanio = new java.io.File(uri.getPath()).length();
        }
        if (tamanio <= 0) {
            try (android.content.res.AssetFileDescriptor afd = contexto.getContentResolver().openAssetFileDescriptor(uri, "r")) {
                if (afd != null && afd.getLength() > 0) tamanio = afd.getLength();
            } catch (Exception e2) {
            }
        }
        return TuplesKt.to(nombre, Long.valueOf(tamanio));
    }

    public final String pesoLegible(long bytes) {
        if (bytes <= 0) {
            return "tamaño desconocido";
        }
        if (bytes < 1024) {
            return bytes + " B";
        }
        if (bytes < 1048576) {
            StringCompanionObject stringCompanionObject = StringCompanionObject.INSTANCE;
            String str = String.format(Locale.US, "%.1f KB", Arrays.copyOf(new Object[]{Double.valueOf(bytes / 1024.0d)}, 1));
            Intrinsics.checkNotNullExpressionValue(str, "format(...)");
            return str;
        }
        if (bytes >= 1073741824) {
            StringCompanionObject stringCompanionObject2 = StringCompanionObject.INSTANCE;
            String str2 = String.format(Locale.US, "%.2f GB", Arrays.copyOf(new Object[]{Double.valueOf(bytes / 1.073741824E9d)}, 1));
            Intrinsics.checkNotNullExpressionValue(str2, "format(...)");
            return str2;
        }
        StringCompanionObject stringCompanionObject3 = StringCompanionObject.INSTANCE;
        String str3 = String.format(Locale.US, "%.1f MB", Arrays.copyOf(new Object[]{Double.valueOf(bytes / 1048576.0d)}, 1));
        Intrinsics.checkNotNullExpressionValue(str3, "format(...)");
        return str3;
    }

    final String duracionLegible(long ms) {
        if (ms <= 0) {
            return "duración desconocida";
        }
        long totalSegundos = ms / 1000;
        long j = 60;
        long minutos = totalSegundos / j;
        long segundos = totalSegundos % j;
        return (minutos > 0 ? new StringBuilder().append(minutos).append("m ") : new StringBuilder()).append(segundos).append("s").toString();
    }

    final String proporcion(int ancho, int alto) {
        if (ancho <= 0 || alto <= 0) {
            return "desconocida";
        }
        int divisor = mcd(ancho, alto);
        int a = ancho / divisor;
        int b = alto / divisor;
        if (a <= 40 && b <= 40) {
            return a + ":" + b;
        }
        StringCompanionObject stringCompanionObject = StringCompanionObject.INSTANCE;
        String str = String.format(Locale.US, "%.2f:1", Arrays.copyOf(new Object[]{Double.valueOf(ancho / alto)}, 1));
        Intrinsics.checkNotNullExpressionValue(str, "format(...)");
        return str;
    }

    final int mcd(int a, int b) {
        return b == 0 ? a : mcd(b, a % b);
    }
}

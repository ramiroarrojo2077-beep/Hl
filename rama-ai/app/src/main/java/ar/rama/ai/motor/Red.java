package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UnsupportedEncodingException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLConnection;
import java.net.URLEncoder;
import java.nio.charset.Charset;
import java.util.List;
import java.util.Map;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.collections.MapsKt;
import kotlin.io.CloseableKt;
import kotlin.io.ConstantsKt;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.Charsets;
import kotlin.text.MatchResult;
import kotlin.text.Regex;
import kotlin.text.RegexOption;
import kotlin.text.StringsKt;
public final class Red {
    public static final String AGENTE = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Mobile Safari/537.36";
    public static final Red INSTANCE = new Red();
    static final Regex CHARSET_META = new Regex("<meta[^>]+charset=[\"']?([A-Za-z0-9_\\-]+)", RegexOption.IGNORE_CASE);

    Red() {
    }

    public final String codificar(String texto) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        try {
            return URLEncoder.encode(texto, "UTF-8");
        } catch (UnsupportedEncodingException e) {
            throw KtCompat.sneaky(e);
        }
    }

    /* JADX WARN: Multi-variable type inference failed */
    public static /* synthetic */ String get$default(Red red, String str, int i, int i2, Map map, int i3, Object obj) {
        if ((i3 & 2) != 0) {
            i = 900000;
        }
        if ((i3 & 4) != 0) {
            i2 = 10000;
        }
        if ((i3 & 8) != 0) {
            map = MapsKt.emptyMap();
        }
        return red.get(str, i, i2, map);
    }

    public final String get(String url, int maxBytes, int tiempo, Map<String, String> cabeceras) {
        Intrinsics.checkNotNullParameter(url, "url");
        Intrinsics.checkNotNullParameter(cabeceras, "cabeceras");
        return pedir(url, "GET", null, maxBytes, tiempo, cabeceras);
    }

    public static /* synthetic */ String post$default(Red red, String str, Map map, int i, int i2, Map map2, int i3, Object obj) {
        if ((i3 & 4) != 0) {
            i = 900000;
        }
        int i4 = i;
        if ((i3 & 8) != 0) {
            i2 = 10000;
        }
        int i5 = i2;
        if ((i3 & 16) != 0) {
            map2 = MapsKt.emptyMap();
        }
        return red.post(str, map, i4, i5, map2);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence post$lambda$0(Map.Entry it) {
        Intrinsics.checkNotNullParameter(it, "it");
        StringBuilder sb = new StringBuilder();
        Red red = INSTANCE;
        sb.append(red.codificar((String) it.getKey()));
        sb.append('=');
        sb.append(red.codificar((String) it.getValue()));
        return sb.toString();
    }

    public final String post(String url, Map<String, String> formulario, int maxBytes, int tiempo, Map<String, String> cabeceras) {
        Intrinsics.checkNotNullParameter(url, "url");
        Intrinsics.checkNotNullParameter(formulario, "formulario");
        Intrinsics.checkNotNullParameter(cabeceras, "cabeceras");
        return pedir(url, "POST", KtCompat.joinToString$default(formulario.entrySet(), "&", null, null, 0, null, new Red$$ExternalSyntheticLambda0(), 30, null), maxBytes, tiempo, cabeceras);
    }

    final String pedir(String url, String metodo, String cuerpo, int maxBytes, int tiempo, Map<String, String> cabeceras) {
        HttpURLConnection conexion = null;
        try {
            conexion = (HttpURLConnection) new URL(url).openConnection();
            conexion.setRequestMethod(metodo);
            conexion.setConnectTimeout(tiempo);
            conexion.setReadTimeout(tiempo);
            conexion.setInstanceFollowRedirects(true);
            conexion.setRequestProperty("User-Agent", AGENTE);
            conexion.setRequestProperty("Accept-Language", "es-AR,es;q=0.9,en;q=0.6");
            conexion.setRequestProperty("Accept", "text/html,application/xhtml+xml,application/json,application/xml;q=0.9,*/*;q=0.8");
            for (Map.Entry<String, String> entry : cabeceras.entrySet()) {
                conexion.setRequestProperty(entry.getKey(), entry.getValue());
            }
            if (cuerpo != null) {
                conexion.setDoOutput(true);
                conexion.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                try (OutputStream salida = conexion.getOutputStream()) {
                    salida.write(cuerpo.getBytes(Charsets.UTF_8));
                }
            }
            int codigo = conexion.getResponseCode();
            if (codigo < 200 || codigo >= 300) {
                return null;
            }
            String contentType = conexion.getContentType();
            if (contentType == null) {
                contentType = "";
            }
            if (contentType.startsWith("image/") || contentType.startsWith("video/") || contentType.startsWith("audio/")) {
                return null;
            }
            return decodificar(leerHasta(conexion.getInputStream(), maxBytes), contentType);
        } catch (Exception e) {
            return null;
        } finally {
            if (conexion != null) {
                try {
                    conexion.disconnect();
                } catch (Exception ignorada) {
                }
            }
        }
    }

    final byte[] leerHasta(InputStream entrada, int maxBytes) {
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        byte[] bArr = new byte[16384];
        try (InputStream in = entrada) {
            int i;
            while (salida.size() < maxBytes && (i = in.read(bArr)) >= 0) {
                salida.write(bArr, 0, i);
            }
        } catch (IOException e) {
            throw KtCompat.sneaky(e);
        }
        return salida.toByteArray();
    }

    final String decodificar(byte[] bytes, String tipo) {
        Charset charsetForName;
        List<String> groupValues;
        List<String> groupValues2;
        String str = null;
        MatchResult matchResultFind$default = KtCompat.find$default(new Regex("charset=([A-Za-z0-9_\\-]+)", RegexOption.IGNORE_CASE), tipo, 0, 2, null);
        String str2 = (matchResultFind$default == null || (groupValues2 = matchResultFind$default.getGroupValues()) == null) ? null : groupValues2.get(1);
        if (str2 == null) {
            MatchResult matchResultFind$default2 = KtCompat.find$default(CHARSET_META, new String(bytes, 0, Math.min(bytes.length, ConstantsKt.DEFAULT_BLOCK_SIZE), Charsets.ISO_8859_1), 0, 2, null);
            if (matchResultFind$default2 != null && (groupValues = matchResultFind$default2.getGroupValues()) != null) {
                str = groupValues.get(1);
            }
            str2 = str;
        }
        try {
            charsetForName = str2 != null ? Charset.forName(str2) : Charsets.UTF_8;
        } catch (Exception unused) {
            charsetForName = Charsets.UTF_8;
        }
        Intrinsics.checkNotNull(charsetForName);
        return new String(bytes, charsetForName);
    }
}

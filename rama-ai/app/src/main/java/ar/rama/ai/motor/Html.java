package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import kotlin.TuplesKt;
import kotlin.collections.MapsKt;
import kotlin.collections.SetsKt;
import kotlin.jvm.internal.Intrinsics;
import kotlin.ranges.IntRange;
import kotlin.text.MatchResult;
import kotlin.text.Regex;
import kotlin.text.RegexOption;
import kotlin.text.StringsKt;
public final class Html {
    public static final Html INSTANCE = new Html();
    static final Regex ETIQUETA = new Regex("<[^>]+>");
    static final Regex ESPACIOS = new Regex("\\s+");
    static final Regex ENTIDAD_NUMERICA = new Regex("&#(x?)([0-9a-fA-F]+);");
    static final Regex ENTIDAD_NOMBRADA = new Regex("&([a-zA-Z]+);");
    static final Regex BLOQUES_RUIDO = new Regex("<(script|style|noscript|svg|nav|header|footer|aside|form|iframe|template|button|select)\\b[^>]*>.*?</\\1\\s*>", (Set<? extends RegexOption>) SetsKt.setOf(new RegexOption[]{RegexOption.DOT_MATCHES_ALL, RegexOption.IGNORE_CASE}));
    static final Regex COMENTARIOS = new Regex("<!--.*?-->", RegexOption.DOT_MATCHES_ALL);
    static final HashMap<String, Regex> ATRIBUTO_CACHE = new HashMap<>();
    static final Map<String, String> ENTIDADES = MapsKt.mapOf(TuplesKt.to("amp", "&"), TuplesKt.to("lt", "<"), TuplesKt.to("gt", ">"), TuplesKt.to("quot", "\""), TuplesKt.to("apos", "'"), TuplesKt.to("nbsp", " "), TuplesKt.to("hellip", "…"), TuplesKt.to("mdash", "—"), TuplesKt.to("ndash", "–"), TuplesKt.to("laquo", "«"), TuplesKt.to("raquo", "»"), TuplesKt.to("ldquo", "“"), TuplesKt.to("rdquo", "”"), TuplesKt.to("lsquo", "‘"), TuplesKt.to("rsquo", "’"), TuplesKt.to("deg", "°"), TuplesKt.to("euro", "€"), TuplesKt.to("copy", "©"), TuplesKt.to("reg", "®"), TuplesKt.to("middot", "·"), TuplesKt.to("bull", "•"), TuplesKt.to("aacute", "á"), TuplesKt.to("eacute", "é"), TuplesKt.to("iacute", "í"), TuplesKt.to("oacute", "ó"), TuplesKt.to("uacute", "ú"), TuplesKt.to("Aacute", "Á"), TuplesKt.to("Eacute", "É"), TuplesKt.to("Iacute", "Í"), TuplesKt.to("Oacute", "Ó"), TuplesKt.to("Uacute", "Ú"), TuplesKt.to("ntilde", "ñ"), TuplesKt.to("Ntilde", "Ñ"), TuplesKt.to("uuml", "ü"), TuplesKt.to("Uuml", "Ü"), TuplesKt.to("iquest", "¿"), TuplesKt.to("iexcl", "¡"), TuplesKt.to("ccedil", "ç"), TuplesKt.to("agrave", "à"), TuplesKt.to("egrave", "è"), TuplesKt.to("ograve", "ò"), TuplesKt.to("times", "×"), TuplesKt.to("divide", "÷"), TuplesKt.to("ordm", "º"), TuplesKt.to("ordf", "ª"), TuplesKt.to("sup2", "²"), TuplesKt.to("sup3", "³"));

    Html() {
    }

    public final String texto(String html) {
        Intrinsics.checkNotNullParameter(html, "html");
        return StringsKt.trim((CharSequence) ESPACIOS.replace(entidades(ETIQUETA.replace(html, " ")), " ")).toString();
    }

    public final String entidades(String texto) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        return ENTIDAD_NOMBRADA.replace(ENTIDAD_NUMERICA.replace(texto, new Html$$ExternalSyntheticLambda0()), new Html$$ExternalSyntheticLambda1());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence entidades$lambda$0(MatchResult m) {
        Intrinsics.checkNotNullParameter(m, "m");
        Integer intOrNull = StringsKt.toIntOrNull(m.getGroupValues().get(2), m.getGroupValues().get(1).length() == 0 ? 10 : 16);
        if (intOrNull == null || !new IntRange(1, 1114111).contains(intOrNull.intValue())) {
            return m.getValue();
        }
        char[] chars = Character.toChars(intOrNull.intValue());
        Intrinsics.checkNotNullExpressionValue(chars, "toChars(...)");
        return new String(chars);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence entidades$lambda$1(MatchResult m) {
        Intrinsics.checkNotNullParameter(m, "m");
        String str = ENTIDADES.get(m.getGroupValues().get(1));
        return str != null ? str : m.getValue();
    }

    public final String sinRuido(String html) {
        Intrinsics.checkNotNullParameter(html, "html");
        return BLOQUES_RUIDO.replace(COMENTARIOS.replace(html, " "), " ");
    }

    public final String atributo(String etiqueta, String nombre) {
        Regex regex;
        Intrinsics.checkNotNullParameter(etiqueta, "etiqueta");
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        HashMap<String, Regex> map = ATRIBUTO_CACHE;
        synchronized (map) {
            HashMap<String, Regex> map2 = map;
            Regex regex2 = map2.get(nombre);
            if (regex2 == null) {
                regex2 = new Regex("\\b" + nombre + "\\s*=\\s*(\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", RegexOption.IGNORE_CASE);
                map2.put(nombre, regex2);
            }
            regex = regex2;
        }
        MatchResult matchResultFind$default = KtCompat.find$default(regex, etiqueta, 0, 2, null);
        if (matchResultFind$default == null) {
            return null;
        }
        String str = matchResultFind$default.getGroupValues().get(2);
        if (str.length() == 0) {
            str = matchResultFind$default.getGroupValues().get(3);
        }
        String str2 = str;
        if (str2.length() == 0) {
            str2 = matchResultFind$default.getGroupValues().get(4);
        }
        return str2;
    }

    public final String dominio(String url) {
        Intrinsics.checkNotNullParameter(url, "url");
        return StringsKt.removePrefix(KtCompat.substringBefore$default(KtCompat.substringBefore$default(StringsKt.substringAfter(url, "://", url), '/', (String) null, 2, (Object) null), '?', (String) null, 2, (Object) null), (CharSequence) "www.");
    }
}

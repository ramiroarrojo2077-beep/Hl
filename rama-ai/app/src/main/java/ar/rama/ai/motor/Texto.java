package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import kotlin.collections.CollectionsKt;
import kotlin.collections.SetsKt;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.Regex;
import kotlin.text.StringsKt;
public final class Texto {
    static final char VIRGULILLA = 771;
    public static final Texto INSTANCE = new Texto();
    static final Set<String> STOPWORDS = SetsKt.setOf(new String[]{"a", "al", "algo", "algun", "alguna", "algunas", "alguno", "algunos", "ante", "aqui", "asi", "aunque", "cada", "como", "con", "contra", "cual", "cuales", "cuando", "de", "del", "desde", "donde", "dos", "el", "ella", "ellas", "ello", "ellos", "en", "entre", "era", "eran", "eres", "es", "esa", "esas", "ese", "eso", "esos", "esta", "estan", "estas", "este", "esto", "estos", "estoy", "fue", "fueron", "ha", "han", "has", "hasta", "hay", "he", "la", "las", "le", "les", "lo", "los", "mas", "me", "mi", "mis", "mucho", "muy", "nada", "ni", "no", "nos", "nosotros", "o", "os", "otra", "otro", "para", "pero", "poco", "por", "porque", "que", "quien", "se", "segun", "ser", "si", "sin", "sobre", "solo", "son", "soy", "su", "sus", "tambien", "te", "tener", "tengo", "ti", "tiene", "tienen", "todo", "todos", "tu", "tus", "un", "una", "uno", "unos", "vos", "y", "ya", "yo"});
    static final String[] SUFIJOS = {"amientos", "imientos", "amiento", "imiento", "aciones", "adoras", "adores", "ancias", "logias", "ucions", "encias", "amente", "aciona", "adora", "ador", "ancia", "logia", "ucion", "encia", "mente", "anza", "icos", "icas", "ismo", "able", "ible", "ista", "osos", "osas", "ico", "ica", "oso", "osa", "iva", "ivo", "ando", "iendo", "ados", "idos", "ada", "ido", "ar", "er", "ir", "es", "as", "os", "s"};
    static final Regex NO_ALFANUMERICO = new Regex("[^a-z0-9ñ\\s]+");
    static final Regex ESPACIOS = new Regex("\\s+");

    Texto() {
    }

    public final Set<String> getSTOPWORDS() {
        return STOPWORDS;
    }

    public final String quitarAcentos(String texto) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        String descompuesto = Normalizer.normalize(texto, Normalizer.Form.NFD);
        StringBuilder salida = new StringBuilder(descompuesto.length());
        Intrinsics.checkNotNull(descompuesto);
        int length = descompuesto.length();
        for (int i = 0; i < length; i++) {
            char c = descompuesto.charAt(i);
            Character anterior = StringsKt.lastOrNull(salida);
            if (c == 771 && ((anterior != null && anterior.charValue() == 'n') || (anterior != null && anterior.charValue() == 'N'))) {
                salida.append(c);
            } else if (Character.getType(c) != 6) {
                salida.append(c);
            }
        }
        String strNormalize = Normalizer.normalize(salida, Normalizer.Form.NFC);
        Intrinsics.checkNotNullExpressionValue(strNormalize, "normalize(...)");
        return strNormalize;
    }

    public final String normalizar(String texto) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        String lowerCase = texto.toLowerCase(Locale.ROOT);
        Intrinsics.checkNotNullExpressionValue(lowerCase, "toLowerCase(...)");
        String plano = quitarAcentos(lowerCase);
        return StringsKt.trim((CharSequence) ESPACIOS.replace(NO_ALFANUMERICO.replace(plano, " "), " ")).toString();
    }

    public final String raiz(String palabra) {
        Intrinsics.checkNotNullParameter(palabra, "palabra");
        if (palabra.length() <= 4) {
            return palabra;
        }
        for (String sufijo : SUFIJOS) {
            if (KtCompat.endsWith$default(palabra, sufijo, false, 2, (Object) null) && palabra.length() - sufijo.length() >= 3) {
                String strSubstring = palabra.substring(0, palabra.length() - sufijo.length());
                Intrinsics.checkNotNullExpressionValue(strSubstring, "substring(...)");
                return strSubstring;
            }
        }
        return palabra;
    }

    public static /* synthetic */ List tokenizar$default(Texto texto, String str, boolean z, boolean z2, int i, Object obj) {
        if ((i & 2) != 0) {
            z = true;
        }
        if ((i & 4) != 0) {
            z2 = true;
        }
        return texto.tokenizar(str, z, z2);
    }

    public final List<String> tokenizar(String texto, boolean conRaiz, boolean quitarVacias) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Iterable $this$filter$iv = KtCompat.split$default((CharSequence) normalizar(texto), new String[]{" "}, false, 0, 6, (Object) null);
        Collection destination$iv$iv = new ArrayList();
        for (Object element$iv$iv : $this$filter$iv) {
            String it = (String) element$iv$iv;
            if (it.length() > 0) {
                destination$iv$iv.add(element$iv$iv);
            }
        }
        List palabras = (List) destination$iv$iv;
        if (quitarVacias) {
            List $this$filter$iv2 = palabras;
            Collection destination$iv$iv2 = new ArrayList();
            for (Object element$iv$iv2 : $this$filter$iv2) {
                String it2 = (String) element$iv$iv2;
                if (!STOPWORDS.contains(it2)) {
                    destination$iv$iv2.add(element$iv$iv2);
                }
            }
            List filtradas = (List) destination$iv$iv2;
            if (true ^ filtradas.isEmpty()) {
                palabras = filtradas;
            }
        }
        if (!conRaiz) {
            return palabras;
        }
        Iterable $this$map$iv = palabras;
        Collection destination$iv$iv3 = new ArrayList(CollectionsKt.collectionSizeOrDefault($this$map$iv, 10));
        for (Object item$iv$iv : $this$map$iv) {
            String it3 = (String) item$iv$iv;
            destination$iv$iv3.add(INSTANCE.raiz(it3));
        }
        return (List) destination$iv$iv3;
    }
}

package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.MatchResult;
import kotlin.text.Regex;
import kotlin.text.StringsKt;
import org.json.JSONObject;
public final class Enciclopedia {
    final HashMap<String, String> entradas;
    final HashMap<String, List<String>> porPalabra;

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    static final List<Regex> PREGUNTAS = CollectionsKt.listOf(new Regex[]{new Regex("^(?:me podes decir |decime |sabes )?(?:que|qué) (?:es|son|significa[n]?|quiere decir) (?:el |la |los |las |un |una |unos |unas )?(.+)$"), new Regex("^(?:quien|quién) (?:es|fue|era|son|fueron) (?:el |la |los |las )?(.+)$"), new Regex("^(?:cuando|cuándo) (?:fue|paso|pasó|ocurrio|ocurrió|sucedio|sucedió|se invento|se inventó|nacio|nació|murio|murió) (?:el |la |los |las )?(.+)$"), new Regex("^(?:donde|dónde) (?:esta|está|queda|se encuentra|nacio|nació) (?:el |la |los |las )?(.+)$"), new Regex("^para (?:que|qué) (?:sirve|sirven|se usa|se usan) (?:el |la |los |las )?(.+)$"), new Regex("^(?:como|cómo) (?:funciona|funcionan|se hace|se forma|se produce) (?:el |la |los |las )?(.+)$"), new Regex("^(?:hablame|contame|explicame|explícame|contame algo) (?:de|sobre|del|acerca de) (?:el |la |los |las )?(.+)$"), new Regex("^(?:definicion|definición|significado|concepto) de (?:el |la |los |las )?(.+)$"), new Regex("^(?:informacion|información|datos) (?:de|sobre) (?:el |la |los |las )?(.+)$"), new Regex("^(?:en que|en qué) (?:consiste|continente esta|continente está|pais esta|país está) (?:el |la |los |las )?(.+)$")});
    static final Regex BORDES = new Regex("^[\\s¿¡]+|[\\s?!.]+$");

    public Enciclopedia(String json) {
        List<String> arrayList;
        Intrinsics.checkNotNullParameter(json, "json");
        this.entradas = new HashMap<>();
        this.porPalabra = new HashMap<>();
        try {
            JSONObject raiz = new JSONObject(json).optJSONObject("entradas");
            if (raiz != null) {
                Iterator<String> itKeys = raiz.keys();
                Intrinsics.checkNotNullExpressionValue(itKeys, "keys(...)");
                while (itKeys.hasNext()) {
                    String clave = itKeys.next();
                    String texto = raiz.optString(clave);
                    Intrinsics.checkNotNull(texto);
                    if (texto.length() > 0) {
                        HashMap<String, String> map = this.entradas;
                        Texto texto2 = Texto.INSTANCE;
                        Intrinsics.checkNotNull(clave);
                        map.put(texto2.normalizar(clave), texto);
                    }
                }
            }
        } catch (Exception e) {
            this.entradas.clear();
        }
        for (String str : this.entradas.keySet()) {
            Intrinsics.checkNotNullExpressionValue(str, "next(...)");
            String clave2 = str;
            for (String palabra : KtCompat.split$default((CharSequence) clave2, new String[]{" "}, false, 0, 6, (Object) null)) {
                if (palabra.length() >= 4) {
                    Map<String, List<String>> $this$getOrPut$iv = this.porPalabra;
                    List<String> list = $this$getOrPut$iv.get(palabra);
                    if (list == null) {
                        arrayList = new ArrayList();
                        $this$getOrPut$iv.put(palabra, arrayList);
                    } else {
                        arrayList = list;
                    }
                    arrayList.add(clave2);
                }
            }
        }
    }

    public final int getCantidad() {
        return this.entradas.size();
    }

    public final String buscar(String pregunta) {
        Intrinsics.checkNotNullParameter(pregunta, "pregunta");
        String sujeto = INSTANCE.sujetoDe(pregunta);
        if (sujeto == null) {
            return null;
        }
        return porClave(sujeto);
    }

    final String porClave(String sujeto) {
        String it;
        String it2 = this.entradas.get(sujeto);
        if (it2 != null) {
            return it2;
        }
        String strDropLast = null;
        if (KtCompat.endsWith$default(sujeto, "ces", false, 2, (Object) null)) {
            strDropLast = StringsKt.dropLast(sujeto, 3) + "z";
        } else if (KtCompat.endsWith$default(sujeto, "es", false, 2, (Object) null) && sujeto.length() > 4) {
            strDropLast = StringsKt.dropLast(sujeto, 2);
        } else if (KtCompat.endsWith$default(sujeto, "s", false, 2, (Object) null) && sujeto.length() > 3) {
            strDropLast = StringsKt.dropLast(sujeto, 1);
        }
        String singular = strDropLast;
        if (singular != null && (it = this.entradas.get(singular)) != null) {
            return it;
        }
        String it3 = this.entradas.get(sujeto + "s");
        if (it3 != null) {
            return it3;
        }
        String it4 = this.entradas.get(sujeto + "es");
        return it4 != null ? it4 : porPalabras(sujeto);
    }

    final String porPalabras(String sujeto) {
        List<String> list;
        Set candidatas;
        Object minElem$iv;
        Iterable $this$filter$iv = KtCompat.split$default((CharSequence) sujeto, new String[]{" "}, false, 0, 6, (Object) null);
        Collection destination$iv$iv = new ArrayList();
        for (Object element$iv$iv : $this$filter$iv) {
            String it = (String) element$iv$iv;
            if (it.length() >= 4) {
                destination$iv$iv.add(element$iv$iv);
            }
        }
        List palabras = (List) destination$iv$iv;
        if (palabras.isEmpty() || (list = this.porPalabra.get(palabras.get(0))) == null || (candidatas = CollectionsKt.toMutableSet(list)) == null) {
            return null;
        }
        for (Object palabraO : CollectionsKt.drop(palabras, 1)) {
            String palabra = (String) palabraO;
            List otras = this.porPalabra.get(palabra);
            if (otras == null) {
                return null;
            }
            candidatas.retainAll(CollectionsKt.toSet(otras));
            if (candidatas.isEmpty()) {
                return null;
            }
        }
        Set $this$minByOrNull$iv = candidatas;
        Iterator iterator$iv = $this$minByOrNull$iv.iterator();
        if (iterator$iv.hasNext()) {
            minElem$iv = iterator$iv.next();
            if (iterator$iv.hasNext()) {
                String it3 = (String) minElem$iv;
                int minValue$iv = it3.length();
                do {
                    Object e$iv = iterator$iv.next();
                    String it4 = (String) e$iv;
                    int v$iv = it4.length();
                    if (minValue$iv > v$iv) {
                        minElem$iv = e$iv;
                        minValue$iv = v$iv;
                    }
                } while (iterator$iv.hasNext());
            }
        } else {
            minElem$iv = null;
        }
        String elegida = (String) minElem$iv;
        if (elegida == null) {
            return null;
        }
        return this.entradas.get(elegida);
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        Companion() {
        }

        public final String sujetoDe(String pregunta) {
            Intrinsics.checkNotNullParameter(pregunta, "pregunta");
            String limpia = Texto.INSTANCE.normalizar(Enciclopedia.BORDES.replace(pregunta, ""));
            if (limpia.length() == 0) {
                return null;
            }
            for (Regex forma : Enciclopedia.PREGUNTAS) {
                MatchResult encontrado = KtCompat.find$default(forma, limpia, 0, 2, null);
                if (encontrado != null) {
                    String sujeto = StringsKt.trim((CharSequence) encontrado.getGroupValues().get(1)).toString();
                    if (sujeto.length() > 0) {
                        return sujeto;
                    }
                }
            }
            if (KtCompat.split$default((CharSequence) limpia, new String[]{" "}, false, 0, 6, (Object) null).size() <= 4) {
                return limpia;
            }
            return null;
        }
    }
}

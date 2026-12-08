package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import kotlin.Pair;
import kotlin.Triple;
import kotlin.TuplesKt;
import kotlin.collections.CollectionsKt;
import kotlin.collections.IntIterator;
import kotlin.collections.MapsKt;
import kotlin.jvm.functions.Function2;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.random.Random;
import kotlin.random.RandomKt;
import kotlin.ranges.RangesKt;
import kotlin.text.StringsKt;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
public final class Rama {

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    static final String[] SIN_IDEA = {"No sé responder eso todavía.", "Eso se me escapa.", "No tengo nada parecido en mi base."};
    public static final double UMBRAL_ALTO = 0.42d;
    public static final double UMBRAL_BAJO = 0.2d;
    public static final double UMBRAL_PISTA = 0.09d;
    public static final double UMBRAL_SUGERENCIA = 0.16d;
    Map<String, String> alias;
    final Random azar;
    Map<String, Pair<String, String>> capitales;
    final String conocimientoJson;
    final Enciclopedia enciclopedia;
    final List<Entrada> entradas;
    final LinkedHashMap<String, List<String>> intenciones;
    final Memoria memoria;
    final HashMap<String, Integer> ultimaRespuesta;
    final Vectorizador vectorizador;

    public Rama(String conocimientoJson, Memoria memoria, Long semilla, String enciclopediaJson) {
        Intrinsics.checkNotNullParameter(conocimientoJson, "conocimientoJson");
        Intrinsics.checkNotNullParameter(memoria, "memoria");
        this.conocimientoJson = conocimientoJson;
        this.memoria = memoria;
        this.enciclopedia = enciclopediaJson != null ? new Enciclopedia(enciclopediaJson) : null;
        this.azar = semilla == null ? Random.Default : RandomKt.Random(semilla.longValue());
        this.vectorizador = new Vectorizador();
        this.intenciones = new LinkedHashMap<>();
        this.entradas = new ArrayList();
        this.ultimaRespuesta = new HashMap<>();
        this.capitales = MapsKt.emptyMap();
        this.alias = MapsKt.emptyMap();
        reindexar();
    }

    public /* synthetic */ Rama(String str, Memoria memoria, Long l, String str2, int i, DefaultConstructorMarker defaultConstructorMarker) {
        this(str, (i & 2) != 0 ? new Memoria(null, 1, null) : memoria, (i & 4) != 0 ? null : l, (i & 8) != 0 ? null : str2);
    }

    public final Memoria getMemoria() {
        return this.memoria;
    }

    public final Enciclopedia getEnciclopedia() {
        return this.enciclopedia;
    }

    public final Random getAzar() {
        return this.azar;
    }

    public final Map<String, Pair<String, String>> getCapitales() {
        return this.capitales;
    }

    public final Map<String, String> getAlias() {
        return this.alias;
    }

    public final int getTotalIntenciones() {
        return this.intenciones.size();
    }

    public final int getTotalPatrones() {
        return this.entradas.size();
    }

    public final int getTamanioVocabulario() {
        return this.vectorizador.getTamanioVocabulario();
    }

    public final void reindexar() {
        this.intenciones.clear();
        this.entradas.clear();
        try {
            JSONObject raiz = new JSONObject(this.conocimientoJson);
            indexarPaises(raiz.optJSONObject("paises"));
            JSONArray lista = raiz.optJSONArray("intenciones");
            int i = 10;
            int i2 = 0;
            if (lista != null) {
                int i3 = 0;
                int length = lista.length();
                while (i3 < length) {
                    JSONObject intencion = lista.getJSONObject(i3);
                    String id = intencion.getString("id");
                    JSONArray respuestas = intencion.optJSONArray("respuestas");
                    LinkedHashMap<String, List<String>> linkedHashMap = this.intenciones;
                    Iterable $this$map$iv = RangesKt.until(i2, respuestas != null ? respuestas.length() : i2);
                    Collection destination$iv$iv = new ArrayList(CollectionsKt.collectionSizeOrDefault($this$map$iv, i));
                    Iterator<Integer> it = $this$map$iv.iterator();
                    while (it.hasNext()) {
                        int item$iv$iv = ((IntIterator) it).nextInt();
                        Intrinsics.checkNotNull(respuestas);
                        destination$iv$iv.add(respuestas.getString(item$iv$iv));
                    }
                    linkedHashMap.put(id, (List) destination$iv$iv);
                    JSONArray patrones = intencion.optJSONArray("patrones");
                    int length2 = patrones != null ? patrones.length() : 0;
                    for (int p = 0; p < length2; p++) {
                        List<Entrada> list = this.entradas;
                        Intrinsics.checkNotNull(patrones);
                        String string = patrones.getString(p);
                        Intrinsics.checkNotNullExpressionValue(string, "getString(...)");
                        Intrinsics.checkNotNull(id);
                        list.add(new Entrada(string, id, "conocimiento"));
                    }
                    i3++;
                    i = 10;
                    i2 = 0;
                }
            }
            Iterable $this$forEachIndexed$iv = this.memoria.getAprendido();
            int i4 = 0;
            for (Object item$iv : $this$forEachIndexed$iv) {
                int index$iv = i4 + 1;
                if (i4 < 0) {
                    CollectionsKt.throwIndexOverflow();
                }
                Hecho hecho = (Hecho) item$iv;
                String id2 = "aprendido:" + i4;
                this.intenciones.put(id2, CollectionsKt.listOf(hecho.getRespuesta()));
                this.entradas.add(new Entrada(hecho.getPregunta(), id2, "aprendido"));
                i4 = index$iv;
            }
            Vectorizador vectorizador = this.vectorizador;
            Iterable $this$map$iv2 = this.entradas;
            Collection destination$iv$iv2 = new ArrayList(CollectionsKt.collectionSizeOrDefault($this$map$iv2, 10));
            for (Object item$iv$iv2 : $this$map$iv2) {
                Entrada it2 = (Entrada) item$iv$iv2;
                destination$iv$iv2.add(it2.getPatron());
            }
            vectorizador.entrenar((List) destination$iv$iv2);
            for (Entrada entrada : this.entradas) {
                entrada.setVector(Vectorizador.vectorizar$default(this.vectorizador, entrada.getPatron(), false, 2, null));
            }
        } catch (Exception e) {
            throw new IllegalArgumentException("El conocimiento no es JSON válido: " + e.getMessage(), e);
        }
    }

    final void indexarPaises(JSONObject paises) {
        if (paises == null) {
            this.capitales = MapsKt.emptyMap();
            this.alias = MapsKt.emptyMap();
            return;
        }
        HashMap tabla = new HashMap();
        JSONObject capitalesJson = paises.optJSONObject("capitales");
        if (capitalesJson != null) {
            Iterator<String> itKeys = capitalesJson.keys();
            Intrinsics.checkNotNullExpressionValue(itKeys, "keys(...)");
            while (itKeys.hasNext()) {
                String pais = itKeys.next();
                Intrinsics.checkNotNull(pais);
                String mostrar = KtCompat.joinToString$default(KtCompat.split$default((CharSequence) pais, new String[]{" "}, false, 0, 6, (Object) null), " ", null, null, 0, null, new Rama$$ExternalSyntheticLambda1(), 30, null);
                tabla.put(Texto.INSTANCE.normalizar(pais), TuplesKt.to(mostrar, capitalesJson.optString(pais)));
            }
        }
        HashMap equivalencias = new HashMap();
        JSONObject aliasJson = paises.optJSONObject("alias");
        if (aliasJson != null) {
            Iterator<String> itKeys2 = aliasJson.keys();
            Intrinsics.checkNotNullExpressionValue(itKeys2, "keys(...)");
            while (itKeys2.hasNext()) {
                String clave = itKeys2.next();
                Texto texto = Texto.INSTANCE;
                Intrinsics.checkNotNull(clave);
                String strNormalizar = texto.normalizar(clave);
                Texto texto2 = Texto.INSTANCE;
                String string = aliasJson.optString(clave);
                Intrinsics.checkNotNullExpressionValue(string, "getString(...)");
                equivalencias.put(strNormalizar, texto2.normalizar(string));
            }
        }
        this.capitales = tabla;
        this.alias = equivalencias;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence indexarPaises$lambda$6$lambda$5(String parte) {
        String string;
        Intrinsics.checkNotNullParameter(parte, "parte");
        if (parte.length() > 0) {
            StringBuilder sb = new StringBuilder();
            char it = parte.charAt(0);
            String strValueOf = String.valueOf(it);
            Intrinsics.checkNotNull(strValueOf, "null cannot be cast to non-null type java.lang.String");
            String upperCase = strValueOf.toUpperCase(Locale.ROOT);
            Intrinsics.checkNotNullExpressionValue(upperCase, "toUpperCase(...)");
            StringBuilder sbAppend = sb.append((Object) upperCase);
            String strSubstring = parte.substring(1);
            Intrinsics.checkNotNullExpressionValue(strSubstring, "substring(...)");
            string = sbAppend.append(strSubstring).toString();
        } else {
            string = parte;
        }
        return string;
    }

    final Pair<String, Double> mejorAprendido(String texto) {
        Object maxElem$iv;
        Iterable $this$filter$iv = this.entradas;
        Collection destination$iv$iv = new ArrayList();
        for (Object element$iv$iv : $this$filter$iv) {
            Entrada it = (Entrada) element$iv$iv;
            if (Intrinsics.areEqual(it.getFuente(), "aprendido")) {
                destination$iv$iv.add(element$iv$iv);
            }
        }
        List aprendidas = (List) destination$iv$iv;
        if (aprendidas.isEmpty()) {
            return null;
        }
        Map consulta = this.vectorizador.vectorizar(texto, true);
        if (consulta.isEmpty()) {
            return null;
        }
        List $this$maxByOrNull$iv = aprendidas;
        Iterator iterator$iv = $this$maxByOrNull$iv.iterator();
        if (iterator$iv.hasNext()) {
            maxElem$iv = iterator$iv.next();
            if (iterator$iv.hasNext()) {
                Entrada it2 = (Entrada) maxElem$iv;
                double maxValue$iv = Vectorizador.INSTANCE.similitud(consulta, it2.getVector());
                do {
                    Object e$iv = iterator$iv.next();
                    Entrada it3 = (Entrada) e$iv;
                    double v$iv = Vectorizador.INSTANCE.similitud(consulta, it3.getVector());
                    if (Double.compare(maxValue$iv, v$iv) < 0) {
                        maxElem$iv = e$iv;
                        maxValue$iv = v$iv;
                    }
                } while (iterator$iv.hasNext());
            }
        } else {
            maxElem$iv = null;
        }
        Entrada mejor = (Entrada) maxElem$iv;
        if (mejor == null) {
            return null;
        }
        return TuplesKt.to(mejor.getIntencion(), Double.valueOf(Vectorizador.INSTANCE.similitud(consulta, mejor.getVector())));
    }

    public final List<Triple<String, Double, String>> clasificar(String texto) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Map consulta = this.vectorizador.vectorizar(texto, true);
        if (consulta.isEmpty()) {
            return CollectionsKt.emptyList();
        }
        HashMap mejor = new HashMap();
        for (Entrada entrada : this.entradas) {
            double puntaje = Vectorizador.INSTANCE.similitud(consulta, entrada.getVector());
            Pair previo = (Pair) mejor.get(entrada.getIntencion());
            if (previo == null || puntaje > ((Number) previo.getFirst()).doubleValue()) {
                mejor.put(entrada.getIntencion(), TuplesKt.to(Double.valueOf(puntaje), entrada.getFuente()));
            }
        }
        Iterable iterableEntrySet = mejor.entrySet();
        Intrinsics.checkNotNullExpressionValue(iterableEntrySet, "<get-entries>(...)");
        Iterable $this$filter$iv = iterableEntrySet;
        Collection destination$iv$iv = new ArrayList();
        for (Object element$iv$iv : $this$filter$iv) {
            if (((Number) ((Pair) ((Map.Entry) element$iv$iv).getValue()).getFirst()).doubleValue() > 0.0d) {
                destination$iv$iv.add(element$iv$iv);
            }
        }
        Iterable $this$map$iv = (List) destination$iv$iv;
        Collection destination$iv$iv2 = new ArrayList(CollectionsKt.collectionSizeOrDefault($this$map$iv, 10));
        for (Object item$iv$iv : $this$map$iv) {
            Map.Entry it = (Map.Entry) item$iv$iv;
            destination$iv$iv2.add(new Triple(it.getKey(), ((Pair) it.getValue()).getFirst(), ((Pair) it.getValue()).getSecond()));
        }
        Iterable $this$sortedByDescending$iv = (List) destination$iv$iv2;
        return CollectionsKt.sortedWith($this$sortedByDescending$iv, new Rama$clasificar$$inlined$sortedByDescending$1());
    }

    public static /* synthetic */ List recuperar$default(Rama rama, String str, int i, double d, int i2, Object obj) {
        if ((i2 & 2) != 0) {
            i = 3;
        }
        if ((i2 & 4) != 0) {
            d = 0.42d;
        }
        return rama.recuperar(str, i, d);
    }

    public final List<String> recuperar(String texto, int maximo, double umbral) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Iterable $this$filter$iv = clasificar(texto);
        Collection destination$iv$iv = new ArrayList();
        for (Object element$iv$iv : $this$filter$iv) {
            Triple it = (Triple) element$iv$iv;
            if (((Number) it.getSecond()).doubleValue() >= umbral) {
                destination$iv$iv.add(element$iv$iv);
            }
        }
        Iterable $this$mapNotNull$iv = CollectionsKt.take((List) destination$iv$iv, maximo);
        Collection destination$iv$iv2 = new ArrayList();
        for (Object element$iv$iv$iv : $this$mapNotNull$iv) {
            Triple it2 = (Triple) element$iv$iv$iv;
            List<String> list = this.intenciones.get(it2.getFirst());
            String str = list != null ? (String) CollectionsKt.firstOrNull((List) list) : null;
            if (str != null) {
                destination$iv$iv2.add(str);
            }
        }
        return (List) destination$iv$iv2;
    }

    final String elegirRespuesta(String intencion) {
        List<String> opciones = this.intenciones.get(intencion);
        if (opciones == null) {
            opciones = CollectionsKt.emptyList();
        }
        if (opciones.isEmpty()) {
            return "...";
        }
        if (opciones.size() == 1) {
            return opciones.get(0);
        }
        Integer anterior = this.ultimaRespuesta.get(intencion);
        Iterable $this$filter$iv = CollectionsKt.getIndices(opciones);
        Collection destination$iv$iv = new ArrayList();
        for (Object numO : $this$filter$iv) {
            Integer num = (Integer) numO;
            int it = num.intValue();
            int it2 = (anterior != null && it == anterior.intValue()) ? 0 : 1;
            if (it2 != 0) {
                destination$iv$iv.add(num);
            }
        }
        List indices = (List) destination$iv$iv;
        int elegido = ((Number) indices.get(this.azar.nextInt(indices.size()))).intValue();
        this.ultimaRespuesta.put(intencion, Integer.valueOf(elegido));
        return opciones.get(elegido);
    }

    public final Respuesta responder(String entrada) {
        int count$iv;
        int count$iv2;
        int $i$f$count;
        String str;
        Intrinsics.checkNotNullParameter(entrada, "entrada");
        String texto = StringsKt.trim((CharSequence) entrada).toString();
        if (texto.length() == 0) {
            return new Respuesta("Decime algo y te contesto.", "vacio", 0.0d, "guardia", null, null, 48, null);
        }
        this.memoria.registrarTurno("usuario", texto);
        List pasos = new ArrayList();
        String normalizado = Texto.INSTANCE.normalizar(texto);
        List tokens = Texto.tokenizar$default(Texto.INSTANCE, texto, false, false, 6, null);
        pasos.add(new Paso("Normalización", "«" + texto + "»\n→ «" + normalizado + "»\ntokens: " + KtCompat.joinToString$default(tokens, ", ", null, null, 0, null, null, 62, null)));
        String corregido = this.vectorizador.getCorrector().corregir(texto);
        pasos.add(new Paso("Corrección de erratas", Intrinsics.areEqual(corregido, normalizado) ? "sin cambios: todas las palabras me suenan conocidas" : "«" + normalizado + "»\n→ «" + corregido + "»  (Damerau-Levenshtein contra mi vocabulario)"));
        for (Pair<String, Function2<String, Rama, String>> pair : Skills.INSTANCE.getCOMANDOS()) {
            String nombre = pair.component1();
            Function2<String, Rama, String> comando = pair.component2();
            String salida = comando.invoke(texto, this);
            if (salida != null) {
                pasos.add(new Paso("Comando", "reconocí una orden directa (aprender, olvidar o corregir)"));
                this.memoria.registrarTurno("rama", salida);
                return new Respuesta(salida, nombre, 1.0d, "comando", CollectionsKt.emptyList(), pasos);
            }
        }
        Pair<String, Double> ensenado = mejorAprendido(texto);
        if (ensenado != null && ensenado.getSecond().doubleValue() >= 0.42d) {
            String respuesta = elegirRespuesta(ensenado.getFirst());
            String str2 = String.format("%.3f", Arrays.copyOf(new Object[]{ensenado.getSecond()}, 1));
            Intrinsics.checkNotNullExpressionValue(str2, "format(...)");
            pasos.add(new Paso("Memoria", "esto me lo enseñaste vos (parecido " + str2 + "), así que va antes que mis habilidades"));
            this.memoria.setUltimaPreguntaSinRespuesta(null);
            this.memoria.registrarTurno("rama", respuesta);
            return new Respuesta(respuesta, ensenado.getFirst(), Companion.redondear$default(INSTANCE, ensenado.getSecond().doubleValue(), 0, 2, null), "aprendido", CollectionsKt.emptyList(), pasos);
        }
        for (Pair<String, Function2<String, Rama, String>> pair2 : Skills.INSTANCE.getTODAS()) {
            String nombre2 = pair2.component1();
            Function2<String, Rama, String> skill = pair2.component2();
            String salida2 = skill.invoke(texto, this);
            if (salida2 != null) {
                pasos.add(new Paso("Habilidades", "coincidió la habilidad «" + nombre2 + "»: respuesta exacta, sin buscar por similitud"));
                pasos.add(new Paso("Decisión", "una habilidad determinista resuelve la consulta, así que no hay incertidumbre"));
                this.memoria.registrarTurno("rama", salida2);
                return new Respuesta(salida2, nombre2, 1.0d, "skill", CollectionsKt.emptyList(), pasos);
            }
        }
        pasos.add(new Paso("Habilidades", "ninguna de las " + Skills.INSTANCE.getTODAS().size() + " habilidades aplicó (" + KtCompat.joinToString$default(Skills.INSTANCE.getTODAS(), ", ", null, null, 0, null, new Rama$$ExternalSyntheticLambda2(), 30, null) + ")"));
        Map vector = this.vectorizador.vectorizar(texto, true);
        Iterable $this$count$iv = vector.keySet();
        if (($this$count$iv instanceof Collection) && ((Collection) $this$count$iv).isEmpty()) {
            count$iv = 0;
        } else {
            count$iv = 0;
            for (Object element$iv : $this$count$iv) {
                String it = (String) element$iv;
                List tokens2 = tokens;
                String corregido2 = corregido;
                Pair ensenado2 = ensenado;
                if (KtCompat.startsWith$default(it, "p:", false, 2, (Object) null)) {
                    count$iv++;
                    if (count$iv < 0) {
                        CollectionsKt.throwCountOverflow();
                    }
                    tokens = tokens2;
                    corregido = corregido2;
                    ensenado = ensenado2;
                } else {
                    tokens = tokens2;
                    corregido = corregido2;
                    ensenado = ensenado2;
                }
            }
        }
        int palabras = count$iv;
        Iterable $this$count$iv2 = vector.keySet();
        int $i$f$count2 = 0;
        if (($this$count$iv2 instanceof Collection) && ((Collection) $this$count$iv2).isEmpty()) {
            count$iv2 = 0;
        } else {
            count$iv2 = 0;
            Iterator it2 = $this$count$iv2.iterator();
            while (it2.hasNext()) {
                Object element$iv2 = it2.next();
                String it3 = (String) element$iv2;
                Iterable $this$count$iv3 = $this$count$iv2;
                int $i$f$count3 = $i$f$count2;
                Iterator it4 = it2;
                if (KtCompat.startsWith$default(it3, "b:", false, 2, (Object) null)) {
                    count$iv2++;
                    if (count$iv2 < 0) {
                        CollectionsKt.throwCountOverflow();
                    }
                    $this$count$iv2 = $this$count$iv3;
                    $i$f$count2 = $i$f$count3;
                    it2 = it4;
                } else {
                    $this$count$iv2 = $this$count$iv3;
                    $i$f$count2 = $i$f$count3;
                    it2 = it4;
                }
            }
        }
        int bigramas = count$iv2;
        Iterable $this$count$iv4 = vector.keySet();
        int $i$f$count4 = 0;
        if (($this$count$iv4 instanceof Collection) && ((Collection) $this$count$iv4).isEmpty()) {
            $i$f$count = 0;
        } else {
            int count$iv3 = 0;
            Iterator it5 = $this$count$iv4.iterator();
            while (it5.hasNext()) {
                Object element$iv3 = it5.next();
                String it6 = (String) element$iv3;
                Iterable $this$count$iv5 = $this$count$iv4;
                int $i$f$count5 = $i$f$count4;
                Iterator it7 = it5;
                if (KtCompat.startsWith$default(it6, "n:", false, 2, (Object) null)) {
                    count$iv3++;
                    if (count$iv3 < 0) {
                        CollectionsKt.throwCountOverflow();
                    }
                    $this$count$iv4 = $this$count$iv5;
                    it5 = it7;
                    $i$f$count4 = $i$f$count5;
                } else {
                    $this$count$iv4 = $this$count$iv5;
                    it5 = it7;
                    $i$f$count4 = $i$f$count5;
                }
            }
            $i$f$count = count$iv3;
        }
        int trigramas = $i$f$count;
        pasos.add(new Paso("Vectorización TF-IDF", vector.size() + " rasgos: " + palabras + " raíces, " + bigramas + " bigramas, " + trigramas + " trigramas de letra\ncomparo contra " + getTotalPatrones() + " patrones (vocabulario de " + getTamanioVocabulario() + " rasgos)"));
        List ranking = clasificar(texto);
        Iterable $this$map$iv = CollectionsKt.take(ranking, 3);
        Collection destination$iv$iv = new ArrayList(CollectionsKt.collectionSizeOrDefault($this$map$iv, 10));
        for (Object item$iv$iv : $this$map$iv) {
            Triple it8 = (Triple) item$iv$iv;
            destination$iv$iv.add(new Candidato((String) it8.getFirst(), Companion.redondear$default(INSTANCE, ((Number) it8.getSecond()).doubleValue(), 0, 2, null)));
            palabras = palabras;
            vector = vector;
            bigramas = bigramas;
            $this$map$iv = $this$map$iv;
        }
        List candidatos = (List) destination$iv$iv;
        pasos.add(new Paso("Similitud coseno", ranking.isEmpty() ? "ningún patrón comparte rasgos con tu frase" : KtCompat.joinToString$default(CollectionsKt.take(ranking, 4), "\n", null, null, 0, null, new Rama$$ExternalSyntheticLambda3(), 30, null)));
        Triple mejor = (Triple) CollectionsKt.firstOrNull(ranking);
        if (mejor != null && ((Number) mejor.getSecond()).doubleValue() >= 0.2d) {
            String respuesta2 = elegirRespuesta((String) mejor.getFirst());
            boolean segura = ((Number) mejor.getSecond()).doubleValue() >= 0.42d;
            if (!segura) {
                respuesta2 = "No estoy del todo segura, pero creo que va por acá: " + respuesta2;
            }
            if (segura) {
                String str3 = String.format("%.3f", Arrays.copyOf(new Object[]{mejor.getSecond()}, 1));
                Intrinsics.checkNotNullExpressionValue(str3, "format(...)");
                str = "confianza " + str3 + " ≥ 0.42 → respondo directo";
            } else {
                String str4 = String.format("%.3f", Arrays.copyOf(new Object[]{mejor.getSecond()}, 1));
                Intrinsics.checkNotNullExpressionValue(str4, "format(...)");
                str = "confianza " + str4 + " entre 0.2 y 0.42 → respondo, pero aviso que dudo";
            }
            pasos.add(new Paso("Decisión", str));
            this.memoria.setUltimaPreguntaSinRespuesta(null);
            this.memoria.registrarTurno("rama", respuesta2);
            return new Respuesta(respuesta2, (String) mejor.getFirst(), Companion.redondear$default(INSTANCE, ((Number) mejor.getSecond()).doubleValue(), 0, 2, null), (String) mejor.getThird(), candidatos, pasos);
        }
        double confianza = mejor != null ? ((Number) mejor.getSecond()).doubleValue() : 0.0d;
        String str5 = String.format("%.3f", Arrays.copyOf(new Object[]{Double.valueOf(confianza)}, 1));
        Intrinsics.checkNotNullExpressionValue(str5, "format(...)");
        pasos.add(new Paso("Decisión", "confianza " + str5 + " < 0.2 → prefiero decir que no sé antes que inventar"));
        String salida3 = sinRespuesta(texto, ranking);
        this.memoria.registrarTurno("rama", salida3);
        return new Respuesta(salida3, "desconocida", Companion.redondear$default(INSTANCE, confianza, 0, 2, null), "fallback", candidatos, pasos);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence responder$lambda$16(Pair it) {
        Intrinsics.checkNotNullParameter(it, "it");
        return (CharSequence) it.getFirst();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence responder$lambda$21(Triple it) {
        Intrinsics.checkNotNullParameter(it, "it");
        String str = String.format("%.3f", Arrays.copyOf(new Object[]{it.getSecond()}, 1));
        Intrinsics.checkNotNullExpressionValue(str, "format(...)");
        return str + "  " + KtCompat.replace$default((String) it.getFirst(), "_", " ", false, 4, (Object) null);
    }

    final String sinRespuesta(String texto, List<Triple<String, Double, String>> ranking) {
        this.memoria.setUltimaPreguntaSinRespuesta(texto);
        String base = SIN_IDEA[this.azar.nextInt(SIN_IDEA.length)];
        Iterable $this$filter$iv = CollectionsKt.take(ranking, 2);
        Collection destination$iv$iv = new ArrayList();
        for (Object element$iv$iv : $this$filter$iv) {
            Triple it = (Triple) element$iv$iv;
            if (((Number) it.getSecond()).doubleValue() >= 0.16d && !KtCompat.startsWith$default((String) it.getFirst(), "aprendido:", false, 2, (Object) null)) {
                destination$iv$iv.add(element$iv$iv);
            }
        }
        String cercanos = KtCompat.joinToString$default((List) destination$iv$iv, ", ", null, null, 0, null, new Rama$$ExternalSyntheticLambda0(), 30, null);
        if (cercanos.length() > 0) {
            return base + " De lo parecido que sí manejo: " + cercanos + ". Si no era por ahí, enseñame la respuesta con «responde: ...» y queda guardada.";
        }
        return base + " Enseñame escribiendo «responde: la respuesta que esperabas» y no vuelvo a fallar en esto. También sé de tecnología, ciencia, capitales, cuentas, conversiones y fechas: probá preguntarme por ahí.";
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence sinRespuesta$lambda$23(Triple it) {
        Intrinsics.checkNotNullParameter(it, "it");
        return KtCompat.replace$default((String) it.getFirst(), "_", " ", false, 4, (Object) null);
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        Companion() {
        }

        public static /* synthetic */ double redondear$default(Companion companion, double d, int i, int i2, Object obj) {
            if ((i2 & 2) != 0) {
                i = 4;
            }
            return companion.redondear(d, i);
        }

        public final double redondear(double valor, int decimales) {
            double factor = 1.0d;
            for (int i = 0; i < decimales; i++) {
                factor *= 10;
            }
            return Math.rint(valor * factor) / factor;
        }
    }
}

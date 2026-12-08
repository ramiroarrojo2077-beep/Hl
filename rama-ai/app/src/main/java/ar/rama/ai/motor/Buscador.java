package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.net.URLDecoder;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.Collection;
import java.util.Date;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorCompletionService;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import kotlin.Pair;
import kotlin.Triple;
import kotlin.TuplesKt;
import kotlin.collections.CollectionsKt;
import kotlin.collections.MapsKt;
import kotlin.collections.SetsKt;
import kotlin.jvm.functions.Function0;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.jvm.internal.StringCompanionObject;
import kotlin.sequences.SequencesKt;
import kotlin.text.Charsets;
import kotlin.text.MatchResult;
import kotlin.text.Regex;
import kotlin.text.RegexOption;
import kotlin.text.StringsKt;
import kotlin.text.Typography;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
public final class Buscador {
    static final Regex CDATA;

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    static final Regex ENLACE;
    static final ExecutorService HILOS;
    static final Regex ITEM_RSS;
    static final Set<RegexOption> OPCIONES;
    static final Regex PALABRA;
    static final Regex PARRAFO;
    public static final int TIEMPO = 6000;
    static final Set<String> VACIAS;

    public static /* synthetic */ List web$default(Buscador buscador, String str, int i, long j, int i2, Object obj) {
        if ((i2 & 4) != 0) {
            j = 8;
        }
        return buscador.web(str, i, j);
    }

    public final List<Resultado> web(String consulta, int maximo, long segundos) {
        List<Resultado> listEmptyList;
        Intrinsics.checkNotNullParameter(consulta, "consulta");
        List listListOf = CollectionsKt.listOf(new Callable[]{new Buscador$$ExternalSyntheticLambda1(this, consulta), new Buscador$$ExternalSyntheticLambda2(this, consulta), new Buscador$$ExternalSyntheticLambda3(this, consulta), new Buscador$$ExternalSyntheticLambda4(this, consulta)});
        ExecutorCompletionService executorCompletionService = new ExecutorCompletionService(HILOS);
        List list = listListOf;
        ArrayList arrayList = new ArrayList(CollectionsKt.collectionSizeOrDefault(list, 10));
        Iterator it = list.iterator();
        while (it.hasNext()) {
            arrayList.add(executorCompletionService.submit((Callable) it.next()));
        }
        ArrayList arrayList2 = arrayList;
        long jNanoTime = System.nanoTime() + TimeUnit.SECONDS.toNanos(segundos);
        try {
            int size = listListOf.size();
            for (int i = 0; i < size; i++) {
                long jNanoTime2 = jNanoTime - System.nanoTime();
                if (jNanoTime2 <= 0) {
                    return CollectionsKt.emptyList();
                }
                Future futurePoll;
                try {
                    futurePoll = executorCompletionService.poll(jNanoTime2, TimeUnit.NANOSECONDS);
                } catch (InterruptedException e) {
                    throw KtCompat.sneaky(e);
                }
                if (futurePoll == null) {
                    List<Resultado> listEmptyList2 = CollectionsKt.emptyList();
                    Iterator it2 = arrayList2.iterator();
                    while (it2.hasNext()) {
                        ((Future) it2.next()).cancel(true);
                    }
                    return listEmptyList2;
                }
                Companion companion = INSTANCE;
                try {
                    listEmptyList = (List) futurePoll.get();
                } catch (Exception unused) {
                    listEmptyList = CollectionsKt.emptyList();
                }
                List<Resultado> listDepurar = companion.depurar(listEmptyList);
                if (!listDepurar.isEmpty()) {
                    List<Resultado> listTake = CollectionsKt.take(listDepurar, maximo);
                    Iterator it3 = arrayList2.iterator();
                    while (it3.hasNext()) {
                        ((Future) it3.next()).cancel(true);
                    }
                    return listTake;
                }
            }
            List<Resultado> listEmptyList3 = CollectionsKt.emptyList();
            Iterator it4 = arrayList2.iterator();
            while (it4.hasNext()) {
                ((Future) it4.next()).cancel(true);
            }
            return listEmptyList3;
        } finally {
            Iterator it5 = arrayList2.iterator();
            while (it5.hasNext()) {
                ((Future) it5.next()).cancel(true);
            }
        }
    }

    public final <T> Future<T> lanzar(Function0<? extends T> tarea) {
        Intrinsics.checkNotNullParameter(tarea, "tarea");
        Future<T> futureSubmit = HILOS.submit(new Buscador$$ExternalSyntheticLambda5(tarea));
        Intrinsics.checkNotNullExpressionValue(futureSubmit, "submit(...)");
        return futureSubmit;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final List<Resultado> duckDuckGo(String consulta) {
        String strPost$default = Red.post$default(Red.INSTANCE, "https://html.duckduckgo.com/html/", MapsKt.mapOf(TuplesKt.to("q", consulta), TuplesKt.to("kl", "ar-es")), 0, TIEMPO, null, 20, null);
        if (strPost$default == null) {
            strPost$default = Red.get$default(Red.INSTANCE, "https://html.duckduckgo.com/html/?q=" + Red.INSTANCE.codificar(consulta) + "&kl=ar-es", 0, TIEMPO, null, 10, null);
            if (strPost$default == null) {
                return CollectionsKt.emptyList();
            }
        }
        return INSTANCE.parsearDuckDuckGo(strPost$default);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final List<Resultado> duckDuckGoLite(String consulta) {
        String str = Red.get$default(Red.INSTANCE, "https://lite.duckduckgo.com/lite/?q=" + Red.INSTANCE.codificar(consulta) + "&kl=ar-es", 0, TIEMPO, null, 10, null);
        if (str == null) {
            return CollectionsKt.emptyList();
        }
        return INSTANCE.parsearDuckDuckGoLite(str);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final List<Resultado> bing(String consulta) {
        String str = Red.get$default(Red.INSTANCE, "https://www.bing.com/search?q=" + Red.INSTANCE.codificar(consulta) + "&setlang=es&cc=AR", 0, TIEMPO, null, 10, null);
        if (str == null) {
            return CollectionsKt.emptyList();
        }
        return INSTANCE.parsearBing(str);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public final List<Resultado> mojeek(String consulta) {
        String str = Red.get$default(Red.INSTANCE, "https://www.mojeek.com/search?q=" + Red.INSTANCE.codificar(consulta) + "&lb=es", 0, TIEMPO, null, 10, null);
        if (str == null) {
            return CollectionsKt.emptyList();
        }
        return INSTANCE.parsearMojeek(str);
    }

    public static /* synthetic */ Resultado wikipedia$default(Buscador buscador, String str, int i, int i2, Object obj) {
        if ((i2 & 2) != 0) {
            i = 6;
        }
        return buscador.wikipedia(str, i);
    }

    public final Resultado wikipedia(String consulta, int oraciones) {
        JSONObject jSONObjectOptJSONObject;
        Intrinsics.checkNotNullParameter(consulta, "consulta");
        String str = Red.get$default(Red.INSTANCE, "https://es.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=" + Red.INSTANCE.codificar(consulta) + "&gsrlimit=1&prop=extracts%7Cinfo&exintro=1&explaintext=1&exsentences=" + oraciones + "&inprop=url&redirects=1&utf8=1", 0, TIEMPO, MapsKt.mapOf(TuplesKt.to("User-Agent", "RamaAI/4.1 (app Android; busqueda)")), 2, null);
        if (str == null) {
            return null;
        }
        try {
            JSONObject jSONObjectOptJSONObject2 = new JSONObject(str).optJSONObject("query");
            if (jSONObjectOptJSONObject2 != null && (jSONObjectOptJSONObject = jSONObjectOptJSONObject2.optJSONObject("pages")) != null) {
                Iterator<String> itKeys = jSONObjectOptJSONObject.keys();
                if (!itKeys.hasNext()) {
                    return null;
                }
                JSONObject jSONObject = jSONObjectOptJSONObject.getJSONObject(itKeys.next());
                String strOptString = jSONObject.optString("extract");
                Intrinsics.checkNotNullExpressionValue(strOptString, "optString(...)");
                String string = StringsKt.trim((CharSequence) strOptString).toString();
                if (string.length() < 40) {
                    return null;
                }
                String str2 = jSONObject.optString("title", "Wikipedia") + " — Wikipedia";
                String strOptString2 = jSONObject.optString("fullurl", "https://es.wikipedia.org");
                Intrinsics.checkNotNullExpressionValue(strOptString2, "optString(...)");
                return new Resultado(str2, strOptString2, string);
            }
            return null;
        } catch (Exception unused) {
            return null;
        }
    }

    public final List<Resultado> noticias(String consulta, int maximo) {
        Intrinsics.checkNotNullParameter(consulta, "consulta");
        String str = Red.get$default(Red.INSTANCE, "https://news.google.com/rss/search?q=" + Red.INSTANCE.codificar(consulta) + "&hl=es-419&gl=AR&ceid=AR:es-419", 0, TIEMPO, null, 10, null);
        return str == null ? CollectionsKt.emptyList() : CollectionsKt.take(INSTANCE.parsearNoticias(str), maximo);
    }

    public final Resultado dolar() {
        String str = Red.get$default(Red.INSTANCE, "https://dolarapi.com/v1/dolares", 0, 8000, null, 10, null);
        if (str == null) {
            return null;
        }
        try {
            JSONArray jSONArray = new JSONArray(str);
            StringBuilder sb = new StringBuilder();
            String strOptString = "";
            int length = jSONArray.length();
            for (int i = 0; i < length; i++) {
                JSONObject jSONObject = jSONArray.getJSONObject(i);
                String strOptString2 = jSONObject.optString("nombre", jSONObject.optString("casa"));
                double dOptDouble = jSONObject.optDouble("compra", Double.NaN);
                double dOptDouble2 = jSONObject.optDouble("venta", Double.NaN);
                if (!Double.isNaN(dOptDouble2)) {
                    sb.append("Dólar ");
                    sb.append(strOptString2);
                    sb.append(": ");
                    if (!Double.isNaN(dOptDouble)) {
                        sb.append("compra $");
                        sb.append(INSTANCE.pesos(dOptDouble));
                        sb.append(" / ");
                    }
                    sb.append("venta $");
                    sb.append(INSTANCE.pesos(dOptDouble2));
                    sb.append(". ");
                    if (strOptString.length() == 0) {
                        strOptString = jSONObject.optString("fechaActualizacion");
                    }
                }
            }
            if (sb.length() == 0) {
                return null;
            }
            if (strOptString.length() > 0) {
                sb.append("Actualizado: ");
                sb.append(INSTANCE.fechaLegible(strOptString));
                sb.append('.');
            }
            String string = sb.toString();
            Intrinsics.checkNotNullExpressionValue(string, "toString(...)");
            return new Resultado("Cotizaciones del dólar hoy — DolarApi", "https://dolarapi.com", StringsKt.trim((CharSequence) string).toString());
        } catch (Exception unused) {
            return null;
        }
    }

    public final Resultado clima(String lugar) {
        JSONArray jSONArrayOptJSONArray;
        Intrinsics.checkNotNullParameter(lugar, "lugar");
        try {
            String str = Red.get$default(Red.INSTANCE, "https://geocoding-api.open-meteo.com/v1/search?name=" + Red.INSTANCE.codificar(lugar) + "&count=1&language=es&format=json", 0, 8000, null, 10, null);
            if (str == null || (jSONArrayOptJSONArray = new JSONObject(str).optJSONArray("results")) == null) {
                return null;
            }
            JSONObject jSONObjectOptJSONObject = jSONArrayOptJSONArray.optJSONObject(0);
            if (jSONObjectOptJSONObject == null) {
                return null;
            }
            double d = jSONObjectOptJSONObject.getDouble("latitude");
            double d2 = jSONObjectOptJSONObject.getDouble("longitude");
            List listListOf = CollectionsKt.listOf(new String[]{jSONObjectOptJSONObject.optString("name"), jSONObjectOptJSONObject.optString("admin1"), jSONObjectOptJSONObject.optString("country")});
            ArrayList arrayList = new ArrayList();
            for (Object obj : listListOf) {
                Intrinsics.checkNotNull((String) obj);
                if (!StringsKt.isBlank((String) obj)) {
                    arrayList.add(obj);
                }
            }
            String strJoinToString$default = KtCompat.joinToString$default(CollectionsKt.distinct(arrayList), ", ", null, null, 0, null, null, 62, null);
            String str2 = Red.get$default(Red.INSTANCE, "https://api.open-meteo.com/v1/forecast?latitude=" + d + "&longitude=" + d2 + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3", 0, 8000, null, 10, null);
            if (str2 == null) {
                return null;
            }
            JSONObject jSONObject = new JSONObject(str2);
            JSONObject jSONObject2 = jSONObject.getJSONObject("current");
            StringBuilder sb = new StringBuilder();
            sb.append("Ahora en ");
            sb.append(strJoinToString$default);
            sb.append(": ");
            sb.append(Math.round(jSONObject2.getDouble("temperature_2m")));
            sb.append(" °C");
            sb.append(" (sensación ");
            sb.append(Math.round(jSONObject2.optDouble("apparent_temperature", jSONObject2.getDouble("temperature_2m"))));
            sb.append(" °C), ");
            sb.append(INSTANCE.describirClima(jSONObject2.optInt("weather_code")));
            sb.append(", humedad ");
            sb.append(jSONObject2.optInt("relative_humidity_2m"));
            sb.append("%, viento ");
            sb.append(Math.round(jSONObject2.optDouble("wind_speed_10m", 0.0d)));
            sb.append(" km/h. ");
            JSONObject jSONObjectOptJSONObject2 = jSONObject.optJSONObject("daily");
            if (jSONObjectOptJSONObject2 != null) {
                JSONArray jSONArray = jSONObjectOptJSONObject2.getJSONArray("time");
                List listListOf2 = CollectionsKt.listOf(new String[]{"Hoy", "Mañana", "Pasado mañana"});
                int iMin = Math.min(3, jSONArray.length());
                for (int i = 0; i < iMin; i++) {
                    sb.append((String) listListOf2.get(i));
                    sb.append(": ");
                    sb.append(INSTANCE.describirClima(jSONObjectOptJSONObject2.getJSONArray("weather_code").optInt(i)));
                    sb.append(", entre ");
                    sb.append(Math.round(jSONObjectOptJSONObject2.getJSONArray("temperature_2m_min").optDouble(i)));
                    sb.append(" y ");
                    sb.append(Math.round(jSONObjectOptJSONObject2.getJSONArray("temperature_2m_max").optDouble(i)));
                    sb.append(" °C");
                    JSONArray jSONArrayOptJSONArray2 = jSONObjectOptJSONObject2.optJSONArray("precipitation_probability_max");
                    int iOptInt = jSONArrayOptJSONArray2 != null ? jSONArrayOptJSONArray2.optInt(i, -1) : -1;
                    if (iOptInt >= 0) {
                        sb.append(", ");
                        sb.append(iOptInt);
                        sb.append("% de probabilidad de lluvia");
                    }
                    sb.append(". ");
                }
            }
            String str3 = "Clima en " + strJoinToString$default + " — Open-Meteo";
            String string = sb.toString();
            Intrinsics.checkNotNullExpressionValue(string, "toString(...)");
            return new Resultado(str3, "https://open-meteo.com", StringsKt.trim((CharSequence) string).toString());
        } catch (Exception unused) {
            return null;
        }
    }

    public final Map<String, String> leer(List<Resultado> resultados, String consulta, int caracteres) {
        Map linkedHashMapEmptyMap;
        Intrinsics.checkNotNullParameter(resultados, "resultados");
        Intrinsics.checkNotNullParameter(consulta, "consulta");
        if (resultados.isEmpty() || caracteres <= 0) {
            return MapsKt.emptyMap();
        }
        ExecutorService executorServiceNewFixedThreadPool = Executors.newFixedThreadPool(Math.min(3, resultados.size()));
        try {
            try {
                List<Resultado> list = resultados;
                ArrayList arrayList = new ArrayList(CollectionsKt.collectionSizeOrDefault(list, 10));
                Iterator it = list.iterator();
                while (it.hasNext()) {
                    arrayList.add(new Buscador$$ExternalSyntheticLambda6((Resultado) it.next(), this, consulta, caracteres));
                }
                List<Future> listInvokeAll = executorServiceNewFixedThreadPool.invokeAll(arrayList, 9L, TimeUnit.SECONDS);
                LinkedHashMap linkedHashMap = new LinkedHashMap();
                for (Future future : listInvokeAll) {
                    if (!future.isCancelled()) {
                        try {
                            Pair pair = (Pair) future.get();
                            String str = (String) pair.component1();
                            String str2 = (String) pair.component2();
                            if (!StringsKt.isBlank(str2)) {
                                linkedHashMap.put(str, str2);
                            }
                        } catch (Exception unused) {
                        }
                    }
                }
                linkedHashMapEmptyMap = linkedHashMap;
            } catch (Exception unused2) {
                linkedHashMapEmptyMap = MapsKt.emptyMap();
            }
            return linkedHashMapEmptyMap;
        } finally {
            executorServiceNewFixedThreadPool.shutdownNow();
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Pair leer$lambda$10$lambda$9(Resultado resultado, Buscador buscador, String str, int i) {
        String url = resultado.getUrl();
        String strLeerPagina = buscador.leerPagina(resultado.getUrl(), str, i);
        if (strLeerPagina == null) {
            strLeerPagina = "";
        }
        return TuplesKt.to(url, strLeerPagina);
    }

    public final String leerPagina(String url, String consulta, int caracteres) {
        String str;
        Intrinsics.checkNotNullParameter(url, "url");
        Intrinsics.checkNotNullParameter(consulta, "consulta");
        if (!KtCompat.startsWith$default(url, "http", false, 2, (Object) null) || StringsKt.endsWith(url, ".pdf", true) || (str = Red.get$default(Red.INSTANCE, url, 600000, 7000, null, 8, null)) == null) {
            return null;
        }
        return INSTANCE.extraerRelevante(str, consulta, caracteres);
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        Companion() {
        }

        public final ExecutorService getHILOS() {
            return Buscador.HILOS;
        }

        public final List<Resultado> parsearDuckDuckGo(String html) {
            int i;
            MatchResult matchResultFind$default;
            Intrinsics.checkNotNullParameter(html, "html");
            ArrayList arrayList = new ArrayList();
            int i2 = 1;
            for (String str : CollectionsKt.drop(new Regex("class=\"result results_links|class=\"result result--|<div class=\"result ").split(html, 0), 1)) {
                if (!KtCompat.contains$default((CharSequence) str, (CharSequence) "result--ad", false, 2, (Object) null) && !KtCompat.contains$default((CharSequence) str, (CharSequence) "badge--ad", false, 2, (Object) null)) {
                    String strTexto = null;
                    String strDesenvolver = null;
                    String strTexto2 = "";
                    for (MatchResult matchResult : kotlin.sequences.SequencesKt.asIterable(KtCompat.findAll$default(Buscador.ENLACE, str, 0, 2, null))) {
                        String str2 = matchResult.getGroupValues().get(i2);
                        String strAtributo = Html.INSTANCE.atributo(str2, "class");
                        if (strAtributo == null) {
                            strAtributo = "";
                        }
                        if (strTexto == null && KtCompat.contains$default((CharSequence) strAtributo, (CharSequence) "result__a", false, 2, (Object) null)) {
                            strTexto = Html.INSTANCE.texto(matchResult.getGroupValues().get(2));
                            String strAtributo2 = Html.INSTANCE.atributo(str2, "href");
                            strDesenvolver = strAtributo2 != null ? Buscador.INSTANCE.desenvolver(strAtributo2) : null;
                        } else if (KtCompat.contains$default((CharSequence) strAtributo, (CharSequence) "result__snippet", false, 2, (Object) null)) {
                            strTexto2 = Html.INSTANCE.texto(matchResult.getGroupValues().get(2));
                        }
                        i2 = 1;
                    }
                    if (strTexto2.length() != 0 || (matchResultFind$default = KtCompat.find$default(new Regex("class=\"result__snippet\"[^>]*>(.*?)</(div|td|span)>", (Set<? extends RegexOption>) Buscador.OPCIONES), str, 0, 2, null)) == null) {
                        i = 1;
                    } else {
                        i = 1;
                        strTexto2 = Html.INSTANCE.texto(matchResultFind$default.getGroupValues().get(1));
                    }
                    String str3 = strTexto;
                    if (str3 != null && !StringsKt.isBlank(str3) && strDesenvolver != null) {
                        arrayList.add(new Resultado(strTexto, strDesenvolver, strTexto2));
                    }
                    i2 = i;
                }
            }
            return arrayList;
        }

        public final List<Resultado> parsearDuckDuckGoLite(String html) {
            String strTexto;
            Intrinsics.checkNotNullParameter(html, "html");
            ArrayList arrayList = new ArrayList();
            List<String> listSplit = new Regex("class=['\"]result-link['\"]").split(html, 0);
            int size = listSplit.size();
            for (int i = 1; i < size; i++) {
                String str = listSplit.get(i - 1);
                int iLastIndexOf$default = KtCompat.lastIndexOf$default((CharSequence) str, "<a", 0, false, 6, (Object) null);
                if (iLastIndexOf$default >= 0) {
                    String strSubstring = str.substring(iLastIndexOf$default);
                    Intrinsics.checkNotNullExpressionValue(strSubstring, "substring(...)");
                    String strAtributo = Html.INSTANCE.atributo(strSubstring, "href");
                    if (strAtributo != null) {
                        String str2 = listSplit.get(i);
                        String strTexto2 = Html.INSTANCE.texto(KtCompat.substringBefore$default(KtCompat.substringAfter$default(str2, Typography.greater, (String) null, 2, (Object) null), "</a>", (String) null, 2, (Object) null));
                        MatchResult matchResultFind$default = KtCompat.find$default(new Regex("class=['\"]result-snippet['\"][^>]*>(.*?)</td>", (Set<? extends RegexOption>) Buscador.OPCIONES), str2, 0, 2, null);
                        if (matchResultFind$default == null || (strTexto = Html.INSTANCE.texto(matchResultFind$default.getGroupValues().get(1))) == null) {
                            strTexto = "";
                        }
                        if (!StringsKt.isBlank(strTexto2)) {
                            arrayList.add(new Resultado(strTexto2, desenvolver(strAtributo), strTexto));
                        }
                    }
                }
            }
            return arrayList;
        }

        public final List<Resultado> parsearBing(String html) {
            MatchResult matchResultFind$default;
            String strAtributo;
            String strTexto;
            Intrinsics.checkNotNullParameter(html, "html");
            ArrayList arrayList = new ArrayList();
            for (String str : CollectionsKt.drop(KtCompat.split$default((CharSequence) html, new String[]{"class=\"b_algo\""}, false, 0, 6, (Object) null), 1)) {
                MatchResult matchResultFind$default2 = KtCompat.find$default(new Regex("<h2[^>]*>(.*?)</h2>", (Set<? extends RegexOption>) Buscador.OPCIONES), str, 0, 2, null);
                if (matchResultFind$default2 != null && (matchResultFind$default = KtCompat.find$default(Buscador.ENLACE, matchResultFind$default2.getGroupValues().get(1), 0, 2, null)) != null && (strAtributo = Html.INSTANCE.atributo(matchResultFind$default.getGroupValues().get(1), "href")) != null) {
                    String strTexto2 = Html.INSTANCE.texto(matchResultFind$default.getGroupValues().get(2));
                    MatchResult matchResultFind$default3 = KtCompat.find$default(new Regex("<p\\b[^>]*>(.*?)</p>", (Set<? extends RegexOption>) Buscador.OPCIONES), str, 0, 2, null);
                    if (matchResultFind$default3 == null || (strTexto = Html.INSTANCE.texto(matchResultFind$default3.getGroupValues().get(1))) == null) {
                        strTexto = "";
                    }
                    if (!StringsKt.isBlank(strTexto2)) {
                        arrayList.add(new Resultado(strTexto2, desenvolver(strAtributo), StringsKt.removePrefix(strTexto, (CharSequence) "Web ")));
                    }
                }
            }
            return arrayList;
        }

        public final List<Resultado> parsearMojeek(String html) {
            String str;
            Object next;
            String strAtributo;
            String strTexto;
            Intrinsics.checkNotNullParameter(html, "html");
            ArrayList arrayList = new ArrayList();
            for (String str2 : CollectionsKt.drop(new Regex("<li\\b[^>]*>").split(html, 0), 1)) {
                Iterator it = KtCompat.findAll$default(Buscador.ENLACE, str2, 0, 2, null).iterator();
                while (true) {
                    str = "";
                    if (!it.hasNext()) {
                        next = null;
                        break;
                    }
                    next = it.next();
                    String strAtributo2 = Html.INSTANCE.atributo(((MatchResult) next).getGroupValues().get(1), "class");
                    if (strAtributo2 == null) {
                        strAtributo2 = "";
                    }
                    if (KtCompat.split$default((CharSequence) strAtributo2, new char[]{' '}, false, 0, 6, (Object) null).contains("title")) {
                        break;
                    }
                }
                MatchResult matchResult = (MatchResult) next;
                if (matchResult != null && (strAtributo = Html.INSTANCE.atributo(matchResult.getGroupValues().get(1), "href")) != null) {
                    String strTexto2 = Html.INSTANCE.texto(matchResult.getGroupValues().get(2));
                    MatchResult matchResultFind$default = KtCompat.find$default(new Regex("<p class=\"s\"[^>]*>(.*?)</p>", (Set<? extends RegexOption>) Buscador.OPCIONES), str2, 0, 2, null);
                    if (matchResultFind$default != null && (strTexto = Html.INSTANCE.texto(matchResultFind$default.getGroupValues().get(1))) != null) {
                        str = strTexto;
                    }
                    if (!StringsKt.isBlank(strTexto2)) {
                        arrayList.add(new Resultado(strTexto2, strAtributo, str));
                    }
                }
            }
            return arrayList;
        }

        public final List<Resultado> parsearNoticias(String xml) {
            Intrinsics.checkNotNullParameter(xml, "xml");
            ArrayList arrayList = new ArrayList();
            Iterator it = KtCompat.findAll$default(Buscador.ITEM_RSS, xml, 0, 2, null).iterator();
            while (it.hasNext()) {
                String str = ((MatchResult) it.next()).getGroupValues().get(1);
                String str2 = parsearNoticias$campo(str, "title");
                String str3 = parsearNoticias$campo(str, "link");
                if (!StringsKt.isBlank(str2) && !StringsKt.isBlank(str3)) {
                    List listListOf = CollectionsKt.listOf(new String[]{parsearNoticias$campo(str, "source"), fechaRss(parsearNoticias$campo(str, "pubDate"))});
                    ArrayList arrayList2 = new ArrayList();
                    for (Object obj : listListOf) {
                        if (!StringsKt.isBlank((String) obj)) {
                            arrayList2.add(obj);
                        }
                    }
                    arrayList.add(new Resultado(str2, str3, KtCompat.joinToString$default(arrayList2, " · ", null, null, 0, null, null, 62, null)));
                }
            }
            return arrayList;
        }

        static final String parsearNoticias$campo(String str, String str2) {
            List<String> groupValues;
            String str3;
            MatchResult matchResultFind$default = KtCompat.find$default(new Regex("<" + str2 + "\\b[^>]*>(.*?)</" + str2 + Typography.greater, (Set<? extends RegexOption>) Buscador.OPCIONES), str, 0, 2, null);
            if (matchResultFind$default == null || (groupValues = matchResultFind$default.getGroupValues()) == null || (str3 = groupValues.get(1)) == null) {
                return "";
            }
            return Html.INSTANCE.texto(Buscador.CDATA.replace(str3, new Buscador$Companion$$ExternalSyntheticLambda2()));
        }

        /* JADX INFO: Access modifiers changed from: private */
        public static final CharSequence parsearNoticias$campo$lambda$6(MatchResult it) {
            Intrinsics.checkNotNullParameter(it, "it");
            return it.getGroupValues().get(1);
        }

        public final String desenvolver(String crudo) {
            List<String> groupValues;
            Intrinsics.checkNotNullParameter(crudo, "crudo");
            String strEntidades = Html.INSTANCE.entidades(crudo);
            String str = null;
            if (KtCompat.startsWith$default(strEntidades, "//", false, 2, (Object) null)) {
                strEntidades = "https:" + strEntidades;
            }
            String str2 = strEntidades;
            MatchResult matchResultFind$default = KtCompat.find$default(new Regex("[?&]uddg=([^&]+)"), str2, 0, 2, null);
            if (matchResultFind$default != null) {
                try {
                    return URLDecoder.decode(matchResultFind$default.getGroupValues().get(1), "UTF-8");
                } catch (Exception unused) {
                    return strEntidades;
                }
            }
            if (KtCompat.contains$default((CharSequence) str2, (CharSequence) "bing.com/ck/", false, 2, (Object) null)) {
                MatchResult matchResultFind$default2 = KtCompat.find$default(new Regex("[?&]u=a1([^&]+)"), str2, 0, 2, null);
                if (matchResultFind$default2 != null && (groupValues = matchResultFind$default2.getGroupValues()) != null) {
                    str = groupValues.get(1);
                }
                String str3 = str;
                if (str3 != null) {
                    try {
                        String strReplace$default = KtCompat.replace$default(KtCompat.replace$default(str3, '-', '+', false, 4, (Object) null), '_', '/', false, 4, (Object) null);
                        byte[] bArrDecode = Base64.getDecoder().decode(strReplace$default + StringsKt.repeat("=", (4 - (strReplace$default.length() % 4)) % 4));
                        Intrinsics.checkNotNull(bArrDecode);
                        return new String(bArrDecode, Charsets.UTF_8);
                    } catch (Exception unused2) {
                    }
                }
            }
            return strEntidades;
        }

        public final List<Resultado> depurar(List<Resultado> resultados) {
            Intrinsics.checkNotNullParameter(resultados, "resultados");
            HashSet hashSet = new HashSet();
            ArrayList arrayList = new ArrayList();
            for (Object obj : resultados) {
                String url = ((Resultado) obj).getUrl();
                String str = url;
                if (!KtCompat.contains$default((CharSequence) str, (CharSequence) "duckduckgo.com/y.js", false, 2, (Object) null) && !KtCompat.contains$default((CharSequence) str, (CharSequence) "bing.com/aclick", false, 2, (Object) null) && !KtCompat.contains$default((CharSequence) str, (CharSequence) "duckduckgo.com/?", false, 2, (Object) null) && KtCompat.startsWith$default(url, "http", false, 2, (Object) null) && hashSet.add(StringsKt.trimEnd(KtCompat.substringBefore$default(url, '#', (String) null, 2, (Object) null), '/'))) {
                    arrayList.add(obj);
                }
            }
            return arrayList;
        }

        public final Set<String> palabrasClave(String consulta) {
            Intrinsics.checkNotNullParameter(consulta, "consulta");
            Texto texto = Texto.INSTANCE;
            Locale ROOT = Locale.ROOT;
            Intrinsics.checkNotNullExpressionValue(ROOT, "ROOT");
            String lowerCase = consulta.toLowerCase(ROOT);
            Intrinsics.checkNotNullExpressionValue(lowerCase, "toLowerCase(...)");
            return SequencesKt.toSet(SequencesKt.filter(SequencesKt.map(KtCompat.findAll$default(Buscador.PALABRA, texto.quitarAcentos(lowerCase), 0, 2, null), new Buscador$Companion$$ExternalSyntheticLambda0()), new Buscador$Companion$$ExternalSyntheticLambda1()));
        }

        /* JADX INFO: Access modifiers changed from: private */
        public static final String palabrasClave$lambda$10(MatchResult it) {
            Intrinsics.checkNotNullParameter(it, "it");
            return it.getValue();
        }

        /* JADX INFO: Access modifiers changed from: private */
        public static final boolean palabrasClave$lambda$11(String it) {
            Intrinsics.checkNotNullParameter(it, "it");
            return it.length() > 2 && !Buscador.VACIAS.contains(it);
        }

        public final String extraerRelevante(String html, String consulta, int caracteres) {
            int i;
            double d;
            Intrinsics.checkNotNullParameter(html, "html");
            Intrinsics.checkNotNullParameter(consulta, "consulta");
            String strSinRuido = Html.INSTANCE.sinRuido(html);
            int i2 = 2;
            Object obj = null;
            List list = SequencesKt.toList(SequencesKt.distinct(SequencesKt.filter(SequencesKt.map(KtCompat.findAll$default(Buscador.PARRAFO, strSinRuido, 0, 2, null), new Buscador$Companion$$ExternalSyntheticLambda3()), new Buscador$Companion$$ExternalSyntheticLambda4())));
            if (list.isEmpty()) {
                String strTexto = Html.INSTANCE.texto(strSinRuido);
                if (strTexto.length() < 80) {
                    return null;
                }
                List listChunked = CollectionsKt.chunked(new Regex("(?<=[.!?])\\s+").split(strTexto, 0), 3);
                ArrayList arrayList = new ArrayList(CollectionsKt.collectionSizeOrDefault(listChunked, 10));
                Iterator it = listChunked.iterator();
                while (it.hasNext()) {
                    arrayList.add(KtCompat.joinToString$default((List) it.next(), " ", null, null, 0, null, null, 62, null));
                }
                list = arrayList;
            }
            Set<String> setPalabrasClave = palabrasClave(consulta);
            List list2 = list;
            ArrayList arrayList2 = new ArrayList(CollectionsKt.collectionSizeOrDefault(list2, 10));
            int i3 = 0;
            for (Object obj2 : list2) {
                int i4 = i3 + 1;
                if (i3 < 0) {
                    CollectionsKt.throwIndexOverflow();
                }
                String str = (String) obj2;
                Texto texto = Texto.INSTANCE;
                Locale ROOT = Locale.ROOT;
                Intrinsics.checkNotNullExpressionValue(ROOT, "ROOT");
                String lowerCase = str.toLowerCase(ROOT);
                Intrinsics.checkNotNullExpressionValue(lowerCase, "toLowerCase(...)");
                String strQuitarAcentos = texto.quitarAcentos(lowerCase);
                Set<String> set = setPalabrasClave;
                if ((set instanceof Collection) && set.isEmpty()) {
                    i = 0;
                } else {
                    Iterator it2 = set.iterator();
                    i = 0;
                    while (it2.hasNext()) {
                        if (KtCompat.contains$default((CharSequence) strQuitarAcentos, (CharSequence) it2.next(), false, i2, obj) && (i = i + 1) < 0) {
                            CollectionsKt.throwCountOverflow();
                        }
                    }
                }
                String str2 = str;
                int i5 = 0;
                while (true) {
                    if (i5 >= str2.length()) {
                        d = 0.0d;
                        break;
                    }
                    if (Character.isDigit(str2.charAt(i5))) {
                        d = 0.3d;
                        break;
                    }
                    i5++;
                }
                arrayList2.add(new Triple(Integer.valueOf(i3), str, Double.valueOf((i + d) - (i3 * 0.002d))));
                i3 = i4;
                i2 = 2;
                obj = null;
            }
            List<Triple> listSortedWith = CollectionsKt.sortedWith(arrayList2, new Buscador$Companion$extraerRelevante$$inlined$sortedByDescending$1());
            ArrayList arrayList3 = new ArrayList();
            int length = 0;
            for (Triple triple : listSortedWith) {
                int iIntValue = ((Number) triple.component1()).intValue();
                String str3 = (String) triple.component2();
                double dDoubleValue = ((Number) triple.component3()).doubleValue();
                if (length >= caracteres || ((!setPalabrasClave.isEmpty()) && dDoubleValue < 0.9d && (!arrayList3.isEmpty()))) {
                    break;
                }
                int i6 = caracteres - length;
                if (str3.length() > i6) {
                    str3 = KtCompat.substringBeforeLast$default(StringsKt.take(str3, Math.max(0, i6)), ' ', (String) null, 2, (Object) null) + Typography.ellipsis;
                }
                if (str3.length() >= 30) {
                    arrayList3.add(TuplesKt.to(Integer.valueOf(iIntValue), str3));
                    length += str3.length();
                }
            }
            if (arrayList3.isEmpty()) {
                return null;
            }
            return KtCompat.joinToString$default(CollectionsKt.sortedWith(arrayList3, new Buscador$Companion$extraerRelevante$$inlined$sortedBy$1()), " ", null, null, 0, null, new Buscador$Companion$$ExternalSyntheticLambda5(), 30, null);
        }

        /* JADX INFO: Access modifiers changed from: private */
        public static final String extraerRelevante$lambda$12(MatchResult it) {
            Intrinsics.checkNotNullParameter(it, "it");
            return Html.INSTANCE.texto(it.getGroupValues().get(2));
        }

        /* JADX INFO: Access modifiers changed from: private */
        public static final boolean extraerRelevante$lambda$13(String it) {
            Intrinsics.checkNotNullParameter(it, "it");
            return it.length() >= 50;
        }

        /* JADX INFO: Access modifiers changed from: private */
        public static final CharSequence extraerRelevante$lambda$20(Pair it) {
            Intrinsics.checkNotNullParameter(it, "it");
            return (CharSequence) it.getSecond();
        }

        public final String describirClima(int codigo) {
            switch (codigo) {
                case 0: return "despejado";
                case 1: return "mayormente despejado";
                case 2: return "parcialmente nublado";
                case 3: return "nublado";
                case 45: case 48: return "con niebla";
                case 51: case 53: case 55: return "con llovizna";
                case 56: case 57: return "con llovizna helada";
                case 61: case 63: return "con lluvia";
                case 65: return "con lluvia fuerte";
                case 66: case 67: return "con lluvia helada";
                case 71: case 73: case 75: case 77: return "con nieve";
                case 80: case 81: return "con chaparrones";
                case 82: return "con chaparrones fuertes";
                case 85: case 86: return "con nevadas";
                case 95: return "con tormentas";
                case 96: case 99: return "con tormentas y granizo";
                default: return "variable";
            }
        }

        /* JADX INFO: Access modifiers changed from: private */
        public final String pesos(double valor) {
            if (valor == Math.floor(valor)) {
                StringCompanionObject stringCompanionObject = StringCompanionObject.INSTANCE;
                String str = String.format(new Locale("es", "AR"), "%,.0f", Arrays.copyOf(new Object[]{Double.valueOf(valor)}, 1));
                Intrinsics.checkNotNullExpressionValue(str, "format(...)");
                return str;
            }
            StringCompanionObject stringCompanionObject2 = StringCompanionObject.INSTANCE;
            String str2 = String.format(new Locale("es", "AR"), "%,.2f", Arrays.copyOf(new Object[]{Double.valueOf(valor)}, 1));
            Intrinsics.checkNotNullExpressionValue(str2, "format(...)");
            return str2;
        }

        /* JADX INFO: Access modifiers changed from: private */
        public final String fechaLegible(String iso) {
            try {
                SimpleDateFormat simpleDateFormat = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.ROOT);
                simpleDateFormat.setTimeZone(TimeZone.getTimeZone("UTC"));
                Date date = simpleDateFormat.parse(StringsKt.take(iso, 19));
                SimpleDateFormat simpleDateFormat2 = new SimpleDateFormat("d/M HH:mm", new Locale("es", "AR"));
                Intrinsics.checkNotNull(date);
                return simpleDateFormat2.format(date);
            } catch (Exception unused) {
                return iso;
            }
        }

        final String fechaRss(String texto) {
            try {
                Date date = new SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss zzz", Locale.ENGLISH).parse(texto);
                SimpleDateFormat simpleDateFormat = new SimpleDateFormat("d 'de' MMMM, HH:mm", new Locale("es", "AR"));
                Intrinsics.checkNotNull(date);
                return simpleDateFormat.format(date);
            } catch (Exception unused) {
                return texto;
            }
        }
    }

    static {
        ExecutorService executorServiceNewCachedThreadPool = Executors.newCachedThreadPool(new Buscador$$ExternalSyntheticLambda0());
        Intrinsics.checkNotNullExpressionValue(executorServiceNewCachedThreadPool, "newCachedThreadPool(...)");
        HILOS = executorServiceNewCachedThreadPool;
        Set<RegexOption> of = SetsKt.setOf(new RegexOption[]{RegexOption.DOT_MATCHES_ALL, RegexOption.IGNORE_CASE});
        OPCIONES = of;
        ENLACE = new Regex("<a\\b([^>]*)>(.*?)</a>", of);
        PARRAFO = new Regex("<(p|li|h[1-4]|blockquote|dd|td)\\b[^>]*>(.*?)</\\1\\s*>", of);
        ITEM_RSS = new Regex("<item>(.*?)</item>", of);
        CDATA = new Regex("<!\\[CDATA\\[(.*?)]]>", RegexOption.DOT_MATCHES_ALL);
        PALABRA = new Regex("[\\p{L}\\p{N}]+");
        VACIAS = SetsKt.setOf(new String[]{"el", "la", "los", "las", "un", "una", "unos", "unas", "de", "del", "al", "a", "en", "y", "o", "que", "es", "son", "por", "para", "con", "sin", "se", "su", "sus", "lo", "le", "les", "me", "mi", "te", "tu", "como", "cual", "cuales", "quien", "quienes", "cuando", "donde", "cuanto", "cuanta", "cuantos", "cuantas", "este", "esta", "esto", "ese", "esa", "eso", "hay", "fue", "era", "ser", "mas", "muy", "ya", "sobre", "the", "of", "and", "to", "in", "is", "what", "who", "how"});
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Thread HILOS$lambda$12(Runnable runnable) {
        Thread thread = new Thread(runnable, "rama-red");
        thread.setDaemon(true);
        return thread;
    }
}

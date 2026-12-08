package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import kotlin.collections.CollectionsKt;
import kotlin.collections.IntIterator;
import kotlin.collections.MapsKt;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.ranges.IntRange;
import kotlin.text.StringsKt;
public final class Vectorizador {

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    public static final int N_GRAMA = 3;
    public static final double PESO_NGRAMA = 0.5d;
    public static final double PESO_PALABRA = 1.0d;
    int nDocumentos;
    Map<String, Double> idf = MapsKt.emptyMap();
    double idfDefecto = 1.0d;
    final Corrector corrector = new Corrector();

    public final Corrector getCorrector() {
        return this.corrector;
    }

    public final int getNDocumentos() {
        return this.nDocumentos;
    }

    public final int getTamanioVocabulario() {
        return this.idf.size();
    }

    public final Vectorizador entrenar(List<String> documentos) {
        int i;
        Intrinsics.checkNotNullParameter(documentos, "documentos");
        this.nDocumentos = documentos.size();
        this.corrector.entrenar(documentos);
        HashMap frecuenciaDoc = new HashMap();
        Iterator<String> it = documentos.iterator();
        while (true) {
            i = 1;
            if (!it.hasNext()) {
                break;
            }
            String doc = it.next();
            for (String rasgo : INSTANCE.rasgos(doc).keySet()) {
                HashMap map = frecuenciaDoc;
                Integer num = (Integer) frecuenciaDoc.get(rasgo);
                map.put(rasgo, Integer.valueOf((num != null ? num.intValue() : 0) + 1));
            }
        }
        double total = Math.max(this.nDocumentos, 1);
        HashMap $this$mapValues$iv = frecuenciaDoc;
        Map destination$iv$iv = new LinkedHashMap(MapsKt.mapCapacity($this$mapValues$iv.size()));
        Iterable $this$associateByTo$iv$iv$iv = $this$mapValues$iv.entrySet();
        for (Object element$iv$iv$iv : $this$associateByTo$iv$iv$iv) {
            Map.Entry it$iv$iv = (Map.Entry) element$iv$iv$iv;
            Object key = it$iv$iv.getKey();
            int df = ((Number) ((Map.Entry) element$iv$iv$iv).getValue()).intValue();
            destination$iv$iv.put(key, Double.valueOf(Math.log((i + total) / (df + 1)) + 1.0d));
            frecuenciaDoc = frecuenciaDoc;
            $this$mapValues$iv = $this$mapValues$iv;
            i = 1;
        }
        this.idf = destination$iv$iv;
        this.idfDefecto = Math.log(1 + total) + 1.0d;
        return this;
    }

    public static /* synthetic */ Map vectorizar$default(Vectorizador vectorizador, String str, boolean z, int i, Object obj) {
        if ((i & 2) != 0) {
            z = false;
        }
        return vectorizador.vectorizar(str, z);
    }

    public final Map<String, Double> vectorizar(String texto, boolean corregir) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        String entrada = corregir ? this.corrector.corregir(texto) : texto;
        Map<String, Integer> bolsa = INSTANCE.rasgos(entrada);
        if (bolsa.isEmpty()) {
            return MapsKt.emptyMap();
        }
        HashMap<String, Double> vector = new HashMap<>(bolsa.size() * 2);
        for (Map.Entry<String, Integer> entry : bolsa.entrySet()) {
            String rasgo = entry.getKey();
            int tf = entry.getValue().intValue();
            HashMap map = vector;
            double dLog = Math.log(tf) + 1.0d;
            Double d = this.idf.get(rasgo);
            map.put(rasgo, Double.valueOf(dLog * (d != null ? d.doubleValue() : this.idfDefecto) * INSTANCE.pesoFamilia(rasgo)));
        }
        Collection<Double> collectionValues = vector.values();
        Intrinsics.checkNotNullExpressionValue(collectionValues, "<get-values>(...)");
        double dDoubleValue = 0.0d;
        for (Double it : collectionValues) {
            double dDoubleValue2 = it.doubleValue();
            Intrinsics.checkNotNull(it);
            dDoubleValue += dDoubleValue2 * it.doubleValue();
        }
        double norma = Math.sqrt(dDoubleValue);
        if (norma == 0.0d) {
            return MapsKt.emptyMap();
        }
        Set<String> setKeySet = vector.keySet();
        Intrinsics.checkNotNullExpressionValue(setKeySet, "<get-keys>(...)");
        for (String rasgo2 : CollectionsKt.toList(setKeySet)) {
            vector.put(rasgo2, Double.valueOf(((Number) MapsKt.getValue(vector, rasgo2)).doubleValue() / norma));
        }
        return vector;
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        Companion() {
        }

        static /* synthetic */ List<String> ngramas$default(Companion companion, String str, int i, int i2, Object obj) {
            if ((i2 & 2) != 0) {
                i = 3;
            }
            return companion.ngramas(str, i);
        }

        final List<String> ngramas(String texto, int n) {
            String nucleo = Texto.INSTANCE.normalizar(texto);
            if (nucleo.length() == 0) {
                return CollectionsKt.emptyList();
            }
            String plano = " " + nucleo + " ";
            if (plano.length() <= n) {
                return CollectionsKt.listOf(plano);
            }
            Iterable $this$map$iv = new IntRange(0, plano.length() - n);
            Collection destination$iv$iv = new ArrayList(CollectionsKt.collectionSizeOrDefault($this$map$iv, 10));
            Iterator<Integer> it = $this$map$iv.iterator();
            while (it.hasNext()) {
                int item$iv$iv = ((IntIterator) it).nextInt();
                String strSubstring = plano.substring(item$iv$iv, item$iv$iv + n);
                Intrinsics.checkNotNullExpressionValue(strSubstring, "substring(...)");
                destination$iv$iv.add(strSubstring);
            }
            return (List) destination$iv$iv;
        }

        public final Map<String, Integer> rasgos(String texto) {
            Intrinsics.checkNotNullParameter(texto, "texto");
            HashMap bolsa = new HashMap();
            List<String> palabras = Texto.tokenizar$default(Texto.INSTANCE, texto, false, false, 6, null);
            for (String palabra : palabras) {
                rasgos$sumar(bolsa, "p:" + palabra);
            }
            int size = palabras.size() - 1;
            for (int i = 0; i < size; i++) {
                rasgos$sumar(bolsa, "b:" + palabras.get(i) + "_" + palabras.get(i + 1));
            }
            for (String gram : ngramas$default(this, texto, 0, 2, null)) {
                rasgos$sumar(bolsa, "n:" + gram);
            }
            return bolsa;
        }

        static final void rasgos$sumar(HashMap<String, Integer> map, String rasgo) {
            HashMap<String, Integer> map2 = map;
            Integer num = map.get(rasgo);
            map2.put(rasgo, Integer.valueOf((num != null ? num.intValue() : 0) + 1));
        }

        /* JADX INFO: Access modifiers changed from: private */
        public final double pesoFamilia(String rasgo) {
            return KtCompat.startsWith$default(rasgo, "n:", false, 2, (Object) null) ? 0.5d : 1.0d;
        }

        public final double similitud(Map<String, Double> a, Map<String, Double> b) {
            Intrinsics.checkNotNullParameter(a, "a");
            Intrinsics.checkNotNullParameter(b, "b");
            if (a.isEmpty() || b.isEmpty()) {
                return 0.0d;
            }
            Map<String, Double> chico = a.size() > b.size() ? b : a;
            Map<String, Double> grande = a.size() > b.size() ? a : b;
            double total = 0.0d;
            for (Map.Entry<String, Double> entry : chico.entrySet()) {
                String rasgo = entry.getKey();
                double peso = entry.getValue().doubleValue();
                Double otro = grande.get(rasgo);
                if (otro != null) {
                    total += otro.doubleValue() * peso;
                }
            }
            return total;
        }
    }
}

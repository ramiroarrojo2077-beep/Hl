package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Set;
import kotlin.collections.CollectionsKt;
import kotlin.collections.SetsKt;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.StringsKt;
public final class Corrector {

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    public static final int LARGO_MINIMO = 4;
    Set<String> vocabulario = SetsKt.emptySet();
    final HashMap<String, String> cache = new HashMap<>();

    public final Corrector entrenar(List<String> documentos) {
        Intrinsics.checkNotNullParameter(documentos, "documentos");
        List<String> $this$flatMap$iv = documentos;
        Collection destination$iv$iv = new ArrayList();
        for (String it : $this$flatMap$iv) {
            Iterable list$iv$iv = KtCompat.split$default((CharSequence) Texto.INSTANCE.normalizar(it), new String[]{" "}, false, 0, 6, (Object) null);
            CollectionsKt.addAll(destination$iv$iv, list$iv$iv);
        }
        Iterable $this$filter$iv = (List) destination$iv$iv;
        Collection destination$iv$iv2 = new ArrayList();
        for (Object element$iv$iv : $this$filter$iv) {
            String it2 = (String) element$iv$iv;
            if (it2.length() >= 4) {
                destination$iv$iv2.add(element$iv$iv);
            }
        }
        this.vocabulario = CollectionsKt.toSet((List) destination$iv$iv2);
        this.cache.clear();
        return this;
    }

    public final String corregirPalabra(String palabra) {
        Intrinsics.checkNotNullParameter(palabra, "palabra");
        if (palabra.length() < 4 || this.vocabulario.contains(palabra)) {
            return palabra;
        }
        String it = this.cache.get(palabra);
        if (it != null) {
            return it;
        }
        int tope = palabra.length() < 7 ? 1 : 2;
        String mejor = palabra;
        int mejorDistancia = tope + 1;
        for (String candidata : this.vocabulario) {
            int distancia = INSTANCE.distanciaEdicion(palabra, candidata, tope);
            if (distancia < mejorDistancia) {
                mejor = candidata;
                mejorDistancia = distancia;
                if (distancia == 1) {
                    break;
                }
            }
        }
        this.cache.put(palabra, mejor);
        return mejor;
    }

    public final String corregir(String texto) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        return this.vocabulario.isEmpty() ? texto : KtCompat.joinToString$default(KtCompat.split$default((CharSequence) Texto.INSTANCE.normalizar(texto), new String[]{" "}, false, 0, 6, (Object) null), " ", null, null, 0, null, new Corrector$$ExternalSyntheticLambda0(this), 30, null);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence corregir$lambda$3(Corrector this$0, String it) {
        Intrinsics.checkNotNullParameter(it, "it");
        return this$0.corregirPalabra(it);
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        Companion() {
        }

        public static /* synthetic */ int distanciaEdicion$default(Companion companion, String str, String str2, int i, int i2, Object obj) {
            if ((i2 & 4) != 0) {
                i = 2;
            }
            return companion.distanciaEdicion(str, str2, i);
        }

        public final int distanciaEdicion(String a, String b, int tope) {
            Intrinsics.checkNotNullParameter(a, "a");
            Intrinsics.checkNotNullParameter(b, "b");
            if (Math.abs(a.length() - b.length()) > tope) {
                return tope + 1;
            }
            char c = 0;
            if (Intrinsics.areEqual(a, b)) {
                return 0;
            }
            int[] anterior = new int[b.length() + 1];
            int length = b.length() + 1;
            int[] iArr = new int[length];
            for (int i = 0; i < length; i++) {
                iArr[i] = i;
            }
            int[] previa = iArr;
            int[] actual = new int[b.length() + 1];
            int i2 = 1;
            int length2 = a.length();
            if (1 <= length2) {
                while (true) {
                    actual[c] = i2;
                    int minimoFila = actual[c];
                    int j = 1;
                    int length3 = b.length();
                    if (1 <= length3) {
                        while (true) {
                            int costo = Math.min(Math.min(previa[j] + 1, actual[j - 1] + 1), previa[j - 1] + (a.charAt(i2 + (-1)) == b.charAt(j + (-1)) ? 0 : 1));
                            if (i2 > 1 && j > 1 && a.charAt(i2 - 1) == b.charAt(j - 2) && a.charAt(i2 - 2) == b.charAt(j - 1)) {
                                costo = Math.min(costo, anterior[j - 2] + 1);
                            }
                            actual[j] = costo;
                            if (costo < minimoFila) {
                                minimoFila = costo;
                            }
                            if (j == length3) {
                                break;
                            }
                            j++;
                        }
                    }
                    if (minimoFila > tope) {
                        return tope + 1;
                    }
                    int[] reciclada = anterior;
                    anterior = previa;
                    previa = actual;
                    actual = reciclada;
                    if (i2 == length2) {
                        break;
                    }
                    i2++;
                    c = 0;
                }
            }
            return previa[b.length()];
        }
    }
}

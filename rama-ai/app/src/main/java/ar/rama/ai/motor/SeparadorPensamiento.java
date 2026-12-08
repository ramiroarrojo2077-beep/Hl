package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.util.Collection;
import java.util.Iterator;
import java.util.List;
import java.util.NoSuchElementException;
import kotlin.Pair;
import kotlin.TuplesKt;
import kotlin.Unit;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.StringsKt;
public final class SeparadorPensamiento {
    static final List<String> APERTURAS;
    static final List<String> CIERRES;

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    static final int LARGO_MAXIMO;
    static final List<String> MARCAS_FIN;
    static final List<String> TODAS;
    boolean pensando;
    boolean terminado;
    final StringBuilder pensamiento = new StringBuilder();
    final StringBuilder respuesta = new StringBuilder();
    final StringBuilder pendiente = new StringBuilder();

    public SeparadorPensamiento(boolean z) {
        this.pensando = z;
    }

    public final boolean getPensando() {
        return this.pensando;
    }

    public final boolean getTerminado() {
        return this.terminado;
    }

    public final StringBuilder getPensamiento() {
        return this.pensamiento;
    }

    public final StringBuilder getRespuesta() {
        return this.respuesta;
    }

    public final void procesar(String fragmento, Function1<? super String, Unit> alPensar, Function1<? super String, Unit> alResponder) {
        Pair pairPrimera;
        Intrinsics.checkNotNullParameter(fragmento, "fragmento");
        Intrinsics.checkNotNullParameter(alPensar, "alPensar");
        Intrinsics.checkNotNullParameter(alResponder, "alResponder");
        if (this.terminado) {
            return;
        }
        this.pendiente.append(fragmento);
        while (true) {
            Companion companion = INSTANCE;
            pairPrimera = companion.primera(this.pendiente, MARCAS_FIN);
            Pair pairPrimera2 = companion.primera(this.pendiente, this.pensando ? CIERRES : APERTURAS);
            if (pairPrimera != null && (pairPrimera2 == null || ((Number) pairPrimera.getFirst()).intValue() <= ((Number) pairPrimera2.getFirst()).intValue())) {
                break;
            }
            if (pairPrimera2 != null) {
                String strSubstring = this.pendiente.substring(0, ((Number) pairPrimera2.getFirst()).intValue());
                Intrinsics.checkNotNullExpressionValue(strSubstring, "substring(...)");
                emitir(strSubstring, alPensar, alResponder);
                this.pendiente.delete(0, ((Number) pairPrimera2.getFirst()).intValue() + ((String) pairPrimera2.getSecond()).length());
                this.pensando = !this.pensando;
            } else {
                int length = this.pendiente.length() - companion.colaDudosa(this.pendiente);
                if (length > 0) {
                    String strSubstring2 = this.pendiente.substring(0, length);
                    Intrinsics.checkNotNullExpressionValue(strSubstring2, "substring(...)");
                    emitir(strSubstring2, alPensar, alResponder);
                    this.pendiente.delete(0, length);
                    return;
                }
                return;
            }
        }
        String strSubstring3 = this.pendiente.substring(0, ((Number) pairPrimera.getFirst()).intValue());
        Intrinsics.checkNotNullExpressionValue(strSubstring3, "substring(...)");
        emitir(strSubstring3, alPensar, alResponder);
        this.pendiente.setLength(0);
        this.terminado = true;
    }

    public final void cerrar(Function1<? super String, Unit> alPensar, Function1<? super String, Unit> alResponder) {
        Intrinsics.checkNotNullParameter(alPensar, "alPensar");
        Intrinsics.checkNotNullParameter(alResponder, "alResponder");
        if (!this.terminado && this.pendiente.length() > 0) {
            String string = this.pendiente.toString();
            Intrinsics.checkNotNullExpressionValue(string, "toString(...)");
            emitir(string, alPensar, alResponder);
        }
        this.pendiente.setLength(0);
    }

    public final void pasarARespuesta() {
        if (this.pendiente.length() > 0 && this.pensando) {
            this.pensamiento.append((CharSequence) this.pendiente);
        }
        this.pendiente.setLength(0);
        this.pensando = false;
        this.terminado = false;
    }

    final void emitir(String texto, Function1<? super String, Unit> alPensar, Function1<? super String, Unit> alResponder) {
        String str = texto;
        if (str.length() == 0) {
            return;
        }
        if (this.pensando) {
            this.pensamiento.append(texto);
            alPensar.invoke(texto);
            return;
        }
        if (this.respuesta.length() == 0) {
            texto = StringsKt.trimStart((CharSequence) str).toString();
        }
        if (texto.length() == 0) {
            return;
        }
        this.respuesta.append(texto);
        alResponder.invoke(texto);
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        Companion() {
        }

        public final List<String> getAPERTURAS() {
            return SeparadorPensamiento.APERTURAS;
        }

        public final List<String> getCIERRES() {
            return SeparadorPensamiento.CIERRES;
        }

        public final List<String> getMARCAS_FIN() {
            return SeparadorPensamiento.MARCAS_FIN;
        }

        /* JADX INFO: Access modifiers changed from: private */
        public final Pair<Integer, String> primera(CharSequence texto, List<String> etiquetas) {
            String string = texto.toString();
            Pair<Integer, String> pair = null;
            for (String str : etiquetas) {
                int iIndexOf$default = KtCompat.indexOf$default((CharSequence) string, str, 0, false, 6, (Object) null);
                if (iIndexOf$default >= 0 && (pair == null || iIndexOf$default < pair.getFirst().intValue())) {
                    pair = TuplesKt.to(Integer.valueOf(iIndexOf$default), str);
                }
            }
            return pair;
        }

        public final int colaDudosa(CharSequence texto) {
            Intrinsics.checkNotNullParameter(texto, "texto");
            int length = texto.length();
            for (int iMax = Math.max(0, (texto.length() - SeparadorPensamiento.LARGO_MAXIMO) + 1); iMax < length; iMax++) {
                if (texto.charAt(iMax) == '<') {
                    String string = texto.subSequence(iMax, texto.length()).toString();
                    List list = SeparadorPensamiento.TODAS;
                    if (!(list instanceof Collection) || !list.isEmpty()) {
                        Iterator it = list.iterator();
                        while (it.hasNext()) {
                            if (KtCompat.startsWith$default((String) it.next(), string, false, 2, (Object) null)) {
                                return texto.length() - iMax;
                            }
                        }
                    }
                }
            }
            return 0;
        }
    }

    static {
        List<String> listListOf = CollectionsKt.listOf(new String[]{"<think>", "<thinking>", "<reasoning>"});
        APERTURAS = listListOf;
        List<String> listListOf2 = CollectionsKt.listOf(new String[]{"</think>", "</thinking>", "</reasoning>"});
        CIERRES = listListOf2;
        List<String> listListOf3 = CollectionsKt.listOf(new String[]{"<|im_end|>", "<|im_start|>", "<|endoftext|>", "<|eot_id|>", "<|end|>", "<end_of_turn>"});
        MARCAS_FIN = listListOf3;
        List<String> listPlus = CollectionsKt.plus((Collection) CollectionsKt.plus((Collection) listListOf, (Iterable) listListOf2), (Iterable) listListOf3);
        TODAS = listPlus;
        Iterator it = listPlus.iterator();
        if (!it.hasNext()) {
            throw new NoSuchElementException();
        }
        int length = ((String) it.next()).length();
        while (it.hasNext()) {
            int length2 = ((String) it.next()).length();
            if (length < length2) {
                length = length2;
            }
        }
        LARGO_MAXIMO = length;
    }
}

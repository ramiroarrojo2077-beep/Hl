package ar.rama.ai.motor;

import java.io.File;
import java.util.Comparator;
import kotlin.comparisons.ComparisonsKt;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.StringsKt;
public final class Nucleos$frecuencias$$inlined$sortedBy$1 implements Comparator<Object> {
    /* JADX WARN: Multi-variable type inference failed */
    @Override // java.util.Comparator
    public final int compare(Object t, Object t2) {
        File it = (File) t;
        String name = it.getName();
        Intrinsics.checkNotNullExpressionValue(name, "getName(...)");
        Integer intOrNull = StringsKt.toIntOrNull(StringsKt.removePrefix(name, (CharSequence) "cpu"));
        Integer numValueOf = Integer.valueOf(intOrNull != null ? intOrNull.intValue() : 0);
        File it2 = (File) t2;
        String name2 = it2.getName();
        Intrinsics.checkNotNullExpressionValue(name2, "getName(...)");
        Integer intOrNull2 = StringsKt.toIntOrNull(StringsKt.removePrefix(name2, (CharSequence) "cpu"));
        return ComparisonsKt.compareValues(numValueOf, Integer.valueOf(intOrNull2 != null ? intOrNull2.intValue() : 0));
    }
}

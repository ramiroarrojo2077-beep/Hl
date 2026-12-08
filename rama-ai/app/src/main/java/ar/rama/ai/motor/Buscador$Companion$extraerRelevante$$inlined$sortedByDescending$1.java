package ar.rama.ai.motor;

import java.util.Comparator;
import kotlin.Triple;
import kotlin.comparisons.ComparisonsKt;
public final class Buscador$Companion$extraerRelevante$$inlined$sortedByDescending$1 implements Comparator<Object> {
    /* JADX WARN: Multi-variable type inference failed */
    @Override // java.util.Comparator
    public final int compare(Object t, Object t2) {
        return ComparisonsKt.compareValues((Double) ((Triple) t2).getThird(), (Double) ((Triple) t).getThird());
    }
}

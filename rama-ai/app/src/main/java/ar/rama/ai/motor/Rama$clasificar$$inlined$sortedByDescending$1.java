package ar.rama.ai.motor;

import java.util.Comparator;
import kotlin.Triple;
import kotlin.comparisons.ComparisonsKt;
public final class Rama$clasificar$$inlined$sortedByDescending$1 implements Comparator<Object> {
    /* JADX WARN: Multi-variable type inference failed */
    @Override // java.util.Comparator
    public final int compare(Object t, Object t2) {
        Triple it = (Triple) t2;
        Double d = (Double) it.getSecond();
        Triple it2 = (Triple) t;
        return ComparisonsKt.compareValues(d, (Double) it2.getSecond());
    }
}

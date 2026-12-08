package ar.rama.ai;

import java.io.File;
import java.util.Comparator;
import kotlin.comparisons.ComparisonsKt;
public final class DescargaEnSegundoPlano$huerfanos$$inlined$sortedByDescending$1 implements Comparator<Object> {
    /* JADX WARN: Multi-variable type inference failed */
    @Override // java.util.Comparator
    public final int compare(Object t, Object t2) {
        return ComparisonsKt.compareValues(Long.valueOf(((File) t2).length()), Long.valueOf(((File) t).length()));
    }
}

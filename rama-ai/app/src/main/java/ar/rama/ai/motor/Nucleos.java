package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.io.File;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Iterator;
import java.util.List;
import kotlin.Result;
import kotlin.ResultKt;
import kotlin.collections.CollectionsKt;
import kotlin.io.FilesKt;
import kotlin.jvm.internal.Intrinsics;
import kotlin.ranges.RangesKt;
import kotlin.text.Regex;
import kotlin.text.StringsKt;
public final class Nucleos {
    public static final Nucleos INSTANCE = new Nucleos();
    static final String RUTA = "/sys/devices/system/cpu";

    Nucleos() {
    }

    public static /* synthetic */ List frecuencias$default(Nucleos nucleos, File file, int i, Object obj) {
        if ((i & 1) != 0) {
            file = new File(RUTA);
        }
        return nucleos.frecuencias(file);
    }

    public final List<Long> frecuencias(File raiz) {
        boolean z;
        Object objM99constructorimpl;
        Intrinsics.checkNotNullParameter(raiz, "raiz");
        File[] fileArrListFiles = raiz.listFiles();
        if (fileArrListFiles != null) {
            Collection destination$iv$iv = new ArrayList();
            for (File file : fileArrListFiles) {
                String name = file.getName();
                Intrinsics.checkNotNullExpressionValue(name, "getName(...)");
                if (new Regex("cpu\\d+").matches(name)) {
                    destination$iv$iv.add(file);
                }
            }
            Iterable $this$sortedBy$iv = CollectionsKt.sortedWith((List) destination$iv$iv, new Nucleos$frecuencias$$inlined$sortedBy$1());
            if ($this$sortedBy$iv != null) {
                Iterable $this$map$iv = $this$sortedBy$iv;
                Collection destination$iv$iv2 = new ArrayList(CollectionsKt.collectionSizeOrDefault($this$map$iv, 10));
                for (Object item$iv$iv : $this$map$iv) {
                    File cpu = (File) item$iv$iv;
                    File archivo = new File(cpu, "cpufreq/cpuinfo_max_freq");
                    Nucleos nucleos = INSTANCE;
                    try {
                        objM99constructorimpl = (Long.valueOf(Long.parseLong(StringsKt.trim((CharSequence) KtCompat.readText$default(archivo, null, 1, null)).toString())));
                    } catch (Throwable th) {
                        objM99constructorimpl = (ResultKt.createFailure(th));
                    }
                    if ((objM99constructorimpl instanceof kotlin.Result.Failure)) {
                        objM99constructorimpl = 0L;
                    }
                    destination$iv$iv2.add(Long.valueOf(((Number) objM99constructorimpl).longValue()));
                }
                List frecuencias = (List) destination$iv$iv2;
                List $this$any$iv = frecuencias;
                if (!($this$any$iv instanceof Collection) || !$this$any$iv.isEmpty()) {
                    Iterator it = $this$any$iv.iterator();
                    while (true) {
                        if (!it.hasNext()) {
                            z = false;
                            break;
                        }
                        Object element$iv = it.next();
                        long it2 = ((Number) element$iv).longValue();
                        if (it2 > 0) {
                            z = true;
                            break;
                        }
                    }
                } else {
                    z = false;
                }
                return z ? frecuencias : CollectionsKt.emptyList();
            }
        }
        return CollectionsKt.emptyList();
    }

    public final int rapidos(List<Long> frecuencias) {
        Intrinsics.checkNotNullParameter(frecuencias, "frecuencias");
        Long l = (Long) CollectionsKt.maxOrNull((Iterable<Long>) frecuencias);
        if (l == null) {
            return 0;
        }
        long tope = l.longValue();
        if (tope <= 0) {
            return 0;
        }
        long piso = (85 * tope) / 100;
        List<Long> $this$count$iv = frecuencias;
        if (($this$count$iv instanceof Collection) && $this$count$iv.isEmpty()) {
            return 0;
        }
        int count$iv = 0;
        for (Object element$iv : $this$count$iv) {
            long it = ((Number) element$iv).longValue();
            if ((it >= piso) && (count$iv = count$iv + 1) < 0) {
                CollectionsKt.throwCountOverflow();
            }
        }
        return count$iv;
    }

    /* JADX WARN: Multi-variable type inference failed */
    public static /* synthetic */ int recomendados$default(Nucleos nucleos, List list, int i, int i2, Object obj) {
        if ((i2 & 1) != 0) {
            list = frecuencias$default(nucleos, null, 1, null);
        }
        if ((i2 & 2) != 0) {
            i = Runtime.getRuntime().availableProcessors();
        }
        return nucleos.recomendados(list, i);
    }

    public final int recomendados(List<Long> frecuencias, int total) {
        Intrinsics.checkNotNullParameter(frecuencias, "frecuencias");
        int rapidos = rapidos(frecuencias);
        if (rapidos != 0 && rapidos != frecuencias.size()) {
            return RangesKt.coerceIn(rapidos, 2, 6);
        }
        return RangesKt.coerceIn(total - 2, 2, 6);
    }
}

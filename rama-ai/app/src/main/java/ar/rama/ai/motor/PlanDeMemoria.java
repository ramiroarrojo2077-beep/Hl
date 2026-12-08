package ar.rama.ai.motor;

import java.util.Arrays;
import java.util.Locale;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.jvm.internal.LongCompanionObject;
import kotlin.jvm.internal.StringCompanionObject;
import kotlin.ranges.RangesKt;
public final /* data */ class PlanDeMemoria {
    public static final double BYTES_POR_ELEMENTO_KV = 1.0625d;
    public static final int CONTEXTO_MINIMO = 2048;
    public static final double FRACCION_MINIMA_RESIDENTE = 0.2d;
    public static final long KV_DESCONOCIDO = 80000;
    static final long MB = 1048576;
    final boolean alcanza;
    final long bytesCache;
    final long bytesComputo;
    final long bytesPesos;
    final int contexto;
    final long libre;
    final long pesosResidentes;

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    static final long MARGEN = 471859200;

    public final int component1() {
        return this.contexto;
    }

    public final long component2() {
        return this.bytesPesos;
    }

    public final long component3() {
        return this.bytesCache;
    }

    public final long component4() {
        return this.bytesComputo;
    }

    public final long component5() {
        return this.libre;
    }

    public final boolean component6() {
        return this.alcanza;
    }

    public final long component7() {
        return this.pesosResidentes;
    }

    public final PlanDeMemoria copy(int contexto, long bytesPesos, long bytesCache, long bytesComputo, long libre, boolean alcanza, long pesosResidentes) {
        return new PlanDeMemoria(contexto, bytesPesos, bytesCache, bytesComputo, libre, alcanza, pesosResidentes);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof PlanDeMemoria)) {
            return false;
        }
        PlanDeMemoria planDeMemoria = (PlanDeMemoria) other;
        return this.contexto == planDeMemoria.contexto && this.bytesPesos == planDeMemoria.bytesPesos && this.bytesCache == planDeMemoria.bytesCache && this.bytesComputo == planDeMemoria.bytesComputo && this.libre == planDeMemoria.libre && this.alcanza == planDeMemoria.alcanza && this.pesosResidentes == planDeMemoria.pesosResidentes;
    }

    public int hashCode() {
        return (((((((((((Integer.hashCode(this.contexto) * 31) + Long.hashCode(this.bytesPesos)) * 31) + Long.hashCode(this.bytesCache)) * 31) + Long.hashCode(this.bytesComputo)) * 31) + Long.hashCode(this.libre)) * 31) + Boolean.hashCode(this.alcanza)) * 31) + Long.hashCode(this.pesosResidentes);
    }

    public String toString() {
        return "PlanDeMemoria(contexto=" + this.contexto + ", bytesPesos=" + this.bytesPesos + ", bytesCache=" + this.bytesCache + ", bytesComputo=" + this.bytesComputo + ", libre=" + this.libre + ", alcanza=" + this.alcanza + ", pesosResidentes=" + this.pesosResidentes + ')';
    }

    public PlanDeMemoria(int i, long j, long j2, long j3, long j4, boolean z, long j5) {
        this.contexto = i;
        this.bytesPesos = j;
        this.bytesCache = j2;
        this.bytesComputo = j3;
        this.libre = j4;
        this.alcanza = z;
        this.pesosResidentes = j5;
    }

    public /* synthetic */ PlanDeMemoria(int i, long j, long j2, long j3, long j4, boolean z, long j5, int i2, DefaultConstructorMarker defaultConstructorMarker) {
        this(i, j, j2, j3, j4, z, (i2 & 64) != 0 ? j : j5);
    }

    public final int getContexto() {
        return this.contexto;
    }

    public final long getBytesPesos() {
        return this.bytesPesos;
    }

    public final long getBytesCache() {
        return this.bytesCache;
    }

    public final long getBytesComputo() {
        return this.bytesComputo;
    }

    public final long getLibre() {
        return this.libre;
    }

    public final boolean getAlcanza() {
        return this.alcanza;
    }

    public final long getPesosResidentes() {
        return this.pesosResidentes;
    }

    public final long getTotal() {
        return this.bytesPesos + this.bytesCache + this.bytesComputo;
    }

    public final long getFijo() {
        return this.bytesCache + this.bytesComputo;
    }

    public final long getEnUso() {
        return this.pesosResidentes + getFijo();
    }

    public final boolean getEnAhorro() {
        long j = this.pesosResidentes;
        long j2 = this.bytesPesos;
        return j < j2 - (j2 / ((long) 32));
    }

    public final String getTotalLegible() {
        return INSTANCE.legible(getTotal());
    }

    public final String getEnUsoLegible() {
        return INSTANCE.legible(getEnUso());
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        public final long bytesCache(long elementosPorToken, int contexto) {
            return (long) (elementosPorToken * contexto * 1.0625d);
        }

        Companion() {
        }

        public final long getMARGEN() {
            return PlanDeMemoria.MARGEN;
        }

        public final long bytesComputo(long bytesPesos) {
            return ((bytesPesos * 3) / 100) + 188743680;
        }

        public final PlanDeMemoria calcular(long bytesPesos, long elementosKvPorToken, int tope, long libre, boolean permitirAhorro) {
            int i;
            int i2;
            long j = elementosKvPorToken > 0 ? elementosKvPorToken : PlanDeMemoria.KV_DESCONOCIDO;
            long jBytesComputo = bytesComputo(bytesPesos);
            long j2 = (libre - bytesPesos) - jBytesComputo;
            long margen = j2 - getMARGEN();
            double d = j * 1.0625d;
            if (margen <= 0) {
                i2 = tope;
                i = 0;
            } else {
                long j3 = (long) (margen / d);
                long j4 = 1024;
                i = (int) ((j3 / j4) * j4);
                i2 = tope;
            }
            int iCoerceAtLeast = RangesKt.coerceAtLeast(RangesKt.coerceAtMost(i, i2), PlanDeMemoria.CONTEXTO_MINIMO);
            boolean z = i >= 2048 || j2 - bytesCache(j, PlanDeMemoria.CONTEXTO_MINIMO) >= getMARGEN() / ((long) 2);
            if (z || !permitirAhorro) {
                return new PlanDeMemoria(iCoerceAtLeast, bytesPesos, bytesCache(j, iCoerceAtLeast), jBytesComputo, libre, z, 0L, 64, null);
            }
            long jBytesCache = bytesCache(j, PlanDeMemoria.CONTEXTO_MINIMO);
            long jCoerceIn = RangesKt.coerceIn(((libre - jBytesCache) - jBytesComputo) - getMARGEN(), 0L, bytesPesos);
            return new PlanDeMemoria(PlanDeMemoria.CONTEXTO_MINIMO, bytesPesos, jBytesCache, jBytesComputo, libre, jCoerceIn >= ((long) (((double) bytesPesos) * 0.2d)), jCoerceIn);
        }

        public final long minimoParaAbrir(long bytesPesos, long elementosKvPorToken, boolean ahorro) {
            long margen;
            long margen2;
            if (elementosKvPorToken <= 0) {
                elementosKvPorToken = PlanDeMemoria.KV_DESCONOCIDO;
            }
            long jBytesCache = bytesCache(elementosKvPorToken, PlanDeMemoria.CONTEXTO_MINIMO) + bytesComputo(bytesPesos);
            if (ahorro) {
                margen = jBytesCache + getMARGEN();
                margen2 = (long) (bytesPesos * 0.2d);
            } else {
                margen = jBytesCache + bytesPesos;
                margen2 = getMARGEN() / 2;
            }
            return margen + margen2;
        }

        public final PlanDeMemoria estimar(long bytesPesos, long elementosKvPorToken, int contexto) {
            return new PlanDeMemoria(contexto, bytesPesos, bytesCache(elementosKvPorToken > 0 ? elementosKvPorToken : PlanDeMemoria.KV_DESCONOCIDO, contexto), bytesComputo(bytesPesos), LongCompanionObject.MAX_VALUE, true, 0L, 64, null);
        }

        public final String legible(long bytes) {
            if (bytes >= 1000000000) {
                StringCompanionObject stringCompanionObject = StringCompanionObject.INSTANCE;
                String str = String.format(new Locale("es", "AR"), "%.1f GB", Arrays.copyOf(new Object[]{Double.valueOf(bytes / 1.0E9d)}, 1));
                Intrinsics.checkNotNullExpressionValue(str, "format(...)");
                return str;
            }
            StringCompanionObject stringCompanionObject2 = StringCompanionObject.INSTANCE;
            String str2 = String.format(new Locale("es", "AR"), "%.0f MB", Arrays.copyOf(new Object[]{Double.valueOf(bytes / 1000000.0d)}, 1));
            Intrinsics.checkNotNullExpressionValue(str2, "format(...)");
            return str2;
        }
    }
}

package ar.rama.ai.motor;

import java.util.Map;
import kotlin.collections.MapsKt;
import kotlin.jvm.internal.Intrinsics;
final class Entrada {
    final String fuente;
    final String intencion;
    final String patron;
    Map<String, Double> vector;

    public Entrada(String patron, String intencion, String fuente) {
        Intrinsics.checkNotNullParameter(patron, "patron");
        Intrinsics.checkNotNullParameter(intencion, "intencion");
        Intrinsics.checkNotNullParameter(fuente, "fuente");
        this.patron = patron;
        this.intencion = intencion;
        this.fuente = fuente;
        this.vector = MapsKt.emptyMap();
    }

    public final String getFuente() {
        return this.fuente;
    }

    public final String getIntencion() {
        return this.intencion;
    }

    public final String getPatron() {
        return this.patron;
    }

    public final Map<String, Double> getVector() {
        return this.vector;
    }

    public final void setVector(Map<String, Double> map) {
        Intrinsics.checkNotNullParameter(map, "<set-?>");
        this.vector = map;
    }
}

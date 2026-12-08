package ar.rama.ai.motor;

import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
public final class AlmacenEnMemoria implements Almacen {
    String contenido;

    public AlmacenEnMemoria() {
        this(null, 1, null);
    }

    public AlmacenEnMemoria(String contenido) {
        this.contenido = contenido;
    }

    public /* synthetic */ AlmacenEnMemoria(String str, int i, DefaultConstructorMarker defaultConstructorMarker) {
        this((i & 1) != 0 ? null : str);
    }

    @Override // ar.rama.ai.motor.Almacen
    public String leer() {
        return this.contenido;
    }

    @Override // ar.rama.ai.motor.Almacen
    public void escribir(String contenido) {
        Intrinsics.checkNotNullParameter(contenido, "contenido");
        this.contenido = contenido;
    }
}

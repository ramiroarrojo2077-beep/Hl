package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Paso {
    final String detalle;
    final String titulo;

    public static /* synthetic */ Paso copy$default(Paso paso, String str, String str2, int i, Object obj) {
        if ((i & 1) != 0) {
            str = paso.titulo;
        }
        if ((i & 2) != 0) {
            str2 = paso.detalle;
        }
        return paso.copy(str, str2);
    }

    public final String component1() {
        return this.titulo;
    }

    public final String component2() {
        return this.detalle;
    }

    public final Paso copy(String titulo, String detalle) {
        Intrinsics.checkNotNullParameter(titulo, "titulo");
        Intrinsics.checkNotNullParameter(detalle, "detalle");
        return new Paso(titulo, detalle);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Paso)) {
            return false;
        }
        Paso paso = (Paso) other;
        return Intrinsics.areEqual(this.titulo, paso.titulo) && Intrinsics.areEqual(this.detalle, paso.detalle);
    }

    public int hashCode() {
        return (this.titulo.hashCode() * 31) + this.detalle.hashCode();
    }

    public String toString() {
        return "Paso(titulo=" + this.titulo + ", detalle=" + this.detalle + ")";
    }

    public Paso(String titulo, String detalle) {
        Intrinsics.checkNotNullParameter(titulo, "titulo");
        Intrinsics.checkNotNullParameter(detalle, "detalle");
        this.titulo = titulo;
        this.detalle = detalle;
    }

    public final String getDetalle() {
        return this.detalle;
    }

    public final String getTitulo() {
        return this.titulo;
    }
}

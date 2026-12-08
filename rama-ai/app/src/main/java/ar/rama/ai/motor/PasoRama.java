package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class PasoRama {
    final String detalle;
    final TipoPaso tipo;
    final String titulo;

    public static /* synthetic */ PasoRama copy$default(PasoRama pasoRama, TipoPaso tipoPaso, String str, String str2, int i, Object obj) {
        if ((i & 1) != 0) {
            tipoPaso = pasoRama.tipo;
        }
        if ((i & 2) != 0) {
            str = pasoRama.titulo;
        }
        if ((i & 4) != 0) {
            str2 = pasoRama.detalle;
        }
        return pasoRama.copy(tipoPaso, str, str2);
    }

    public final TipoPaso component1() {
        return this.tipo;
    }

    public final String component2() {
        return this.titulo;
    }

    public final String component3() {
        return this.detalle;
    }

    public final PasoRama copy(TipoPaso tipo, String titulo, String detalle) {
        Intrinsics.checkNotNullParameter(tipo, "tipo");
        Intrinsics.checkNotNullParameter(titulo, "titulo");
        Intrinsics.checkNotNullParameter(detalle, "detalle");
        return new PasoRama(tipo, titulo, detalle);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof PasoRama)) {
            return false;
        }
        PasoRama pasoRama = (PasoRama) other;
        return this.tipo == pasoRama.tipo && Intrinsics.areEqual(this.titulo, pasoRama.titulo) && Intrinsics.areEqual(this.detalle, pasoRama.detalle);
    }

    public int hashCode() {
        return (((this.tipo.hashCode() * 31) + this.titulo.hashCode()) * 31) + this.detalle.hashCode();
    }

    public String toString() {
        return "PasoRama(tipo=" + this.tipo + ", titulo=" + this.titulo + ", detalle=" + this.detalle + ')';
    }

    public PasoRama(TipoPaso tipo, String titulo, String detalle) {
        Intrinsics.checkNotNullParameter(tipo, "tipo");
        Intrinsics.checkNotNullParameter(titulo, "titulo");
        Intrinsics.checkNotNullParameter(detalle, "detalle");
        this.tipo = tipo;
        this.titulo = titulo;
        this.detalle = detalle;
    }

    public final String getDetalle() {
        return this.detalle;
    }

    public final TipoPaso getTipo() {
        return this.tipo;
    }

    public final String getTitulo() {
        return this.titulo;
    }
}

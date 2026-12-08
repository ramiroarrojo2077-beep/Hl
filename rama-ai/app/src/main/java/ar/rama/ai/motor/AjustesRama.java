package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class AjustesRama {
    final boolean buscarWeb;
    final Estilo estilo;
    final NivelPensar nivel;

    public static /* synthetic */ AjustesRama copy$default(AjustesRama ajustesRama, NivelPensar nivelPensar, Estilo estilo, boolean z, int i, Object obj) {
        if ((i & 1) != 0) {
            nivelPensar = ajustesRama.nivel;
        }
        if ((i & 2) != 0) {
            estilo = ajustesRama.estilo;
        }
        if ((i & 4) != 0) {
            z = ajustesRama.buscarWeb;
        }
        return ajustesRama.copy(nivelPensar, estilo, z);
    }

    public final NivelPensar component1() {
        return this.nivel;
    }

    public final Estilo component2() {
        return this.estilo;
    }

    public final boolean component3() {
        return this.buscarWeb;
    }

    public final AjustesRama copy(NivelPensar nivel, Estilo estilo, boolean buscarWeb) {
        Intrinsics.checkNotNullParameter(nivel, "nivel");
        Intrinsics.checkNotNullParameter(estilo, "estilo");
        return new AjustesRama(nivel, estilo, buscarWeb);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof AjustesRama)) {
            return false;
        }
        AjustesRama ajustesRama = (AjustesRama) other;
        return this.nivel == ajustesRama.nivel && Intrinsics.areEqual(this.estilo, ajustesRama.estilo) && this.buscarWeb == ajustesRama.buscarWeb;
    }

    public int hashCode() {
        return (((this.nivel.hashCode() * 31) + this.estilo.hashCode()) * 31) + Boolean.hashCode(this.buscarWeb);
    }

    public String toString() {
        return "AjustesRama(nivel=" + this.nivel + ", estilo=" + this.estilo + ", buscarWeb=" + this.buscarWeb + ')';
    }

    public AjustesRama(NivelPensar nivel, Estilo estilo, boolean z) {
        Intrinsics.checkNotNullParameter(nivel, "nivel");
        Intrinsics.checkNotNullParameter(estilo, "estilo");
        this.nivel = nivel;
        this.estilo = estilo;
        this.buscarWeb = z;
    }

    public final boolean getBuscarWeb() {
        return this.buscarWeb;
    }

    public final Estilo getEstilo() {
        return this.estilo;
    }

    public final NivelPensar getNivel() {
        return this.nivel;
    }
}

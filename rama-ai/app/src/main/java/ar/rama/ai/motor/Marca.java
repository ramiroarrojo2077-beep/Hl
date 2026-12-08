package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Marca {
    final int desde;
    final Enfasis enfasis;
    final int hasta;

    public static /* synthetic */ Marca copy$default(Marca marca, Enfasis enfasis, int i, int i2, int i3, Object obj) {
        if ((i3 & 1) != 0) {
            enfasis = marca.enfasis;
        }
        if ((i3 & 2) != 0) {
            i = marca.desde;
        }
        if ((i3 & 4) != 0) {
            i2 = marca.hasta;
        }
        return marca.copy(enfasis, i, i2);
    }

    public final Enfasis component1() {
        return this.enfasis;
    }

    public final int component2() {
        return this.desde;
    }

    public final int component3() {
        return this.hasta;
    }

    public final Marca copy(Enfasis enfasis, int desde, int hasta) {
        Intrinsics.checkNotNullParameter(enfasis, "enfasis");
        return new Marca(enfasis, desde, hasta);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Marca)) {
            return false;
        }
        Marca marca = (Marca) other;
        return this.enfasis == marca.enfasis && this.desde == marca.desde && this.hasta == marca.hasta;
    }

    public int hashCode() {
        return (((this.enfasis.hashCode() * 31) + Integer.hashCode(this.desde)) * 31) + Integer.hashCode(this.hasta);
    }

    public String toString() {
        return "Marca(enfasis=" + this.enfasis + ", desde=" + this.desde + ", hasta=" + this.hasta + ")";
    }

    public Marca(Enfasis enfasis, int desde, int hasta) {
        Intrinsics.checkNotNullParameter(enfasis, "enfasis");
        this.enfasis = enfasis;
        this.desde = desde;
        this.hasta = hasta;
    }

    public final int getDesde() {
        return this.desde;
    }

    public final Enfasis getEnfasis() {
        return this.enfasis;
    }

    public final int getHasta() {
        return this.hasta;
    }
}

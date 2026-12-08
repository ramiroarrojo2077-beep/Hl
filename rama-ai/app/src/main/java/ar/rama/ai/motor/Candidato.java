package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Candidato {
    final String intencion;
    final double puntaje;

    public static /* synthetic */ Candidato copy$default(Candidato candidato, String str, double d, int i, Object obj) {
        if ((i & 1) != 0) {
            str = candidato.intencion;
        }
        if ((i & 2) != 0) {
            d = candidato.puntaje;
        }
        return candidato.copy(str, d);
    }

    public final String component1() {
        return this.intencion;
    }

    public final double component2() {
        return this.puntaje;
    }

    public final Candidato copy(String intencion, double puntaje) {
        Intrinsics.checkNotNullParameter(intencion, "intencion");
        return new Candidato(intencion, puntaje);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Candidato)) {
            return false;
        }
        Candidato candidato = (Candidato) other;
        return Intrinsics.areEqual(this.intencion, candidato.intencion) && Double.compare(this.puntaje, candidato.puntaje) == 0;
    }

    public int hashCode() {
        return (this.intencion.hashCode() * 31) + Double.hashCode(this.puntaje);
    }

    public String toString() {
        return "Candidato(intencion=" + this.intencion + ", puntaje=" + this.puntaje + ")";
    }

    public Candidato(String intencion, double puntaje) {
        Intrinsics.checkNotNullParameter(intencion, "intencion");
        this.intencion = intencion;
        this.puntaje = puntaje;
    }

    public final String getIntencion() {
        return this.intencion;
    }

    public final double getPuntaje() {
        return this.puntaje;
    }
}

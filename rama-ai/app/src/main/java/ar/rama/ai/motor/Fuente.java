package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Fuente {
    final String archivo;
    final String repositorio;

    public static /* synthetic */ Fuente copy$default(Fuente fuente, String str, String str2, int i, Object obj) {
        if ((i & 1) != 0) {
            str = fuente.repositorio;
        }
        if ((i & 2) != 0) {
            str2 = fuente.archivo;
        }
        return fuente.copy(str, str2);
    }

    public final String component1() {
        return this.repositorio;
    }

    public final String component2() {
        return this.archivo;
    }

    public final Fuente copy(String repositorio, String archivo) {
        Intrinsics.checkNotNullParameter(repositorio, "repositorio");
        Intrinsics.checkNotNullParameter(archivo, "archivo");
        return new Fuente(repositorio, archivo);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Fuente)) {
            return false;
        }
        Fuente fuente = (Fuente) other;
        return Intrinsics.areEqual(this.repositorio, fuente.repositorio) && Intrinsics.areEqual(this.archivo, fuente.archivo);
    }

    public int hashCode() {
        return (this.repositorio.hashCode() * 31) + this.archivo.hashCode();
    }

    public String toString() {
        return "Fuente(repositorio=" + this.repositorio + ", archivo=" + this.archivo + ')';
    }

    public Fuente(String repositorio, String archivo) {
        Intrinsics.checkNotNullParameter(repositorio, "repositorio");
        Intrinsics.checkNotNullParameter(archivo, "archivo");
        this.repositorio = repositorio;
        this.archivo = archivo;
    }

    public final String getArchivo() {
        return this.archivo;
    }

    public final String getRepositorio() {
        return this.repositorio;
    }
}

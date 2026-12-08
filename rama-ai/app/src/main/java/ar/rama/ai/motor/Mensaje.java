package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Mensaje {
    final String contenido;
    final String rol;

    public static /* synthetic */ Mensaje copy$default(Mensaje mensaje, String str, String str2, int i, Object obj) {
        if ((i & 1) != 0) {
            str = mensaje.rol;
        }
        if ((i & 2) != 0) {
            str2 = mensaje.contenido;
        }
        return mensaje.copy(str, str2);
    }

    public final String component1() {
        return this.rol;
    }

    public final String component2() {
        return this.contenido;
    }

    public final Mensaje copy(String rol, String contenido) {
        Intrinsics.checkNotNullParameter(rol, "rol");
        Intrinsics.checkNotNullParameter(contenido, "contenido");
        return new Mensaje(rol, contenido);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Mensaje)) {
            return false;
        }
        Mensaje mensaje = (Mensaje) other;
        return Intrinsics.areEqual(this.rol, mensaje.rol) && Intrinsics.areEqual(this.contenido, mensaje.contenido);
    }

    public int hashCode() {
        return (this.rol.hashCode() * 31) + this.contenido.hashCode();
    }

    public String toString() {
        return "Mensaje(rol=" + this.rol + ", contenido=" + this.contenido + ")";
    }

    public Mensaje(String rol, String contenido) {
        Intrinsics.checkNotNullParameter(rol, "rol");
        Intrinsics.checkNotNullParameter(contenido, "contenido");
        this.rol = rol;
        this.contenido = contenido;
    }

    public final String getContenido() {
        return this.contenido;
    }

    public final String getRol() {
        return this.rol;
    }
}

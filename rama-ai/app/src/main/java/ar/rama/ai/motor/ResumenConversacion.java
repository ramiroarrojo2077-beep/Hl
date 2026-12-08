package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class ResumenConversacion {
    final long actualizada;
    final int cantidadMensajes;
    final String id;
    final String titulo;

    public static /* synthetic */ ResumenConversacion copy$default(ResumenConversacion resumenConversacion, String str, String str2, long j, int i, int i2, Object obj) {
        if ((i2 & 1) != 0) {
            str = resumenConversacion.id;
        }
        if ((i2 & 2) != 0) {
            str2 = resumenConversacion.titulo;
        }
        String str3 = str2;
        if ((i2 & 4) != 0) {
            j = resumenConversacion.actualizada;
        }
        long j2 = j;
        if ((i2 & 8) != 0) {
            i = resumenConversacion.cantidadMensajes;
        }
        return resumenConversacion.copy(str, str3, j2, i);
    }

    public final String component1() {
        return this.id;
    }

    public final String component2() {
        return this.titulo;
    }

    public final long component3() {
        return this.actualizada;
    }

    public final int component4() {
        return this.cantidadMensajes;
    }

    public final ResumenConversacion copy(String id, String titulo, long actualizada, int cantidadMensajes) {
        Intrinsics.checkNotNullParameter(id, "id");
        Intrinsics.checkNotNullParameter(titulo, "titulo");
        return new ResumenConversacion(id, titulo, actualizada, cantidadMensajes);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof ResumenConversacion)) {
            return false;
        }
        ResumenConversacion resumenConversacion = (ResumenConversacion) other;
        return Intrinsics.areEqual(this.id, resumenConversacion.id) && Intrinsics.areEqual(this.titulo, resumenConversacion.titulo) && this.actualizada == resumenConversacion.actualizada && this.cantidadMensajes == resumenConversacion.cantidadMensajes;
    }

    public int hashCode() {
        return (((((this.id.hashCode() * 31) + this.titulo.hashCode()) * 31) + Long.hashCode(this.actualizada)) * 31) + Integer.hashCode(this.cantidadMensajes);
    }

    public String toString() {
        return "ResumenConversacion(id=" + this.id + ", titulo=" + this.titulo + ", actualizada=" + this.actualizada + ", cantidadMensajes=" + this.cantidadMensajes + ")";
    }

    public ResumenConversacion(String id, String titulo, long actualizada, int cantidadMensajes) {
        Intrinsics.checkNotNullParameter(id, "id");
        Intrinsics.checkNotNullParameter(titulo, "titulo");
        this.id = id;
        this.titulo = titulo;
        this.actualizada = actualizada;
        this.cantidadMensajes = cantidadMensajes;
    }

    public final String getId() {
        return this.id;
    }

    public final String getTitulo() {
        return this.titulo;
    }

    public final long getActualizada() {
        return this.actualizada;
    }

    public final int getCantidadMensajes() {
        return this.cantidadMensajes;
    }
}

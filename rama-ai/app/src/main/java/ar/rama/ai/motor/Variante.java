package ar.rama.ai.motor;

import java.util.List;
import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Variante {
    final List<String> alternativas;
    final long bytesAproximados;
    final String cuantizacion;
    final String descripcion;
    final List<Fuente> fuentes;
    final String id;
    final String nombre;

    public final String component1() {
        return this.id;
    }

    public final String component2() {
        return this.nombre;
    }

    public final String component3() {
        return this.descripcion;
    }

    public final String component4() {
        return this.cuantizacion;
    }

    public final List<String> component5() {
        return this.alternativas;
    }

    public final long component6() {
        return this.bytesAproximados;
    }

    public final List<Fuente> component7() {
        return this.fuentes;
    }

    public final Variante copy(String id, String nombre, String descripcion, String cuantizacion, List<String> alternativas, long bytesAproximados, List<Fuente> fuentes) {
        Intrinsics.checkNotNullParameter(id, "id");
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        Intrinsics.checkNotNullParameter(descripcion, "descripcion");
        Intrinsics.checkNotNullParameter(cuantizacion, "cuantizacion");
        Intrinsics.checkNotNullParameter(alternativas, "alternativas");
        Intrinsics.checkNotNullParameter(fuentes, "fuentes");
        return new Variante(id, nombre, descripcion, cuantizacion, alternativas, bytesAproximados, fuentes);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Variante)) {
            return false;
        }
        Variante variante = (Variante) other;
        return Intrinsics.areEqual(this.id, variante.id) && Intrinsics.areEqual(this.nombre, variante.nombre) && Intrinsics.areEqual(this.descripcion, variante.descripcion) && Intrinsics.areEqual(this.cuantizacion, variante.cuantizacion) && Intrinsics.areEqual(this.alternativas, variante.alternativas) && this.bytesAproximados == variante.bytesAproximados && Intrinsics.areEqual(this.fuentes, variante.fuentes);
    }

    public int hashCode() {
        return (((((((((((this.id.hashCode() * 31) + this.nombre.hashCode()) * 31) + this.descripcion.hashCode()) * 31) + this.cuantizacion.hashCode()) * 31) + this.alternativas.hashCode()) * 31) + Long.hashCode(this.bytesAproximados)) * 31) + this.fuentes.hashCode();
    }

    public String toString() {
        return "Variante(id=" + this.id + ", nombre=" + this.nombre + ", descripcion=" + this.descripcion + ", cuantizacion=" + this.cuantizacion + ", alternativas=" + this.alternativas + ", bytesAproximados=" + this.bytesAproximados + ", fuentes=" + this.fuentes + ')';
    }

    public Variante(String id, String nombre, String descripcion, String cuantizacion, List<String> alternativas, long j, List<Fuente> fuentes) {
        Intrinsics.checkNotNullParameter(id, "id");
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        Intrinsics.checkNotNullParameter(descripcion, "descripcion");
        Intrinsics.checkNotNullParameter(cuantizacion, "cuantizacion");
        Intrinsics.checkNotNullParameter(alternativas, "alternativas");
        Intrinsics.checkNotNullParameter(fuentes, "fuentes");
        this.id = id;
        this.nombre = nombre;
        this.descripcion = descripcion;
        this.cuantizacion = cuantizacion;
        this.alternativas = alternativas;
        this.bytesAproximados = j;
        this.fuentes = fuentes;
    }

    public final String getId() {
        return this.id;
    }

    public final String getNombre() {
        return this.nombre;
    }

    public final String getDescripcion() {
        return this.descripcion;
    }

    public final String getCuantizacion() {
        return this.cuantizacion;
    }

    public final List<String> getAlternativas() {
        return this.alternativas;
    }

    public final long getBytesAproximados() {
        return this.bytesAproximados;
    }

    public final List<Fuente> getFuentes() {
        return this.fuentes;
    }
}

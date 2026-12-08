package ar.rama.ai.motor;

import java.util.Collection;
import java.util.List;
import kotlin.collections.CollectionsKt;
import kotlin.io.ConstantsKt;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.uuid.Uuid;
public final /* data */ class Edicion {
    final List<String> alternativas;
    final long bytesAproximados;
    final String cuantizacion;
    final String descripcion;
    final long elementosKvPorToken;
    final List<Fuente> fuentes;
    final String id;
    final String nombre;
    final String parametros;
    final int ramRecomendadaGb;
    final List<Variante> variantes;

    public static /* synthetic */ Edicion copy$default(Edicion edicion, String str, String str2, String str3, long j, int i, String str4, List list, String str5, long j2, List list2, List list3, int i2, Object obj) {
        return edicion.copy((i2 & 1) != 0 ? edicion.id : str, (i2 & 2) != 0 ? edicion.nombre : str2, (i2 & 4) != 0 ? edicion.parametros : str3, (i2 & 8) != 0 ? edicion.bytesAproximados : j, (i2 & 16) != 0 ? edicion.ramRecomendadaGb : i, (i2 & 32) != 0 ? edicion.descripcion : str4, (i2 & 64) != 0 ? edicion.fuentes : list, (i2 & Uuid.SIZE_BITS) != 0 ? edicion.cuantizacion : str5, (i2 & Asistente.PRESUPUESTO_AHORRO) != 0 ? edicion.elementosKvPorToken : j2, (i2 & ConstantsKt.MINIMUM_BLOCK_SIZE) != 0 ? edicion.alternativas : list2, (i2 & 1024) != 0 ? edicion.variantes : list3);
    }

    public final String component1() {
        return this.id;
    }

    public final List<String> component10() {
        return this.alternativas;
    }

    public final List<Variante> component11() {
        return this.variantes;
    }

    public final String component2() {
        return this.nombre;
    }

    public final String component3() {
        return this.parametros;
    }

    public final long component4() {
        return this.bytesAproximados;
    }

    public final int component5() {
        return this.ramRecomendadaGb;
    }

    public final String component6() {
        return this.descripcion;
    }

    public final List<Fuente> component7() {
        return this.fuentes;
    }

    public final String component8() {
        return this.cuantizacion;
    }

    public final long component9() {
        return this.elementosKvPorToken;
    }

    public final Edicion copy(String id, String nombre, String parametros, long bytesAproximados, int ramRecomendadaGb, String descripcion, List<Fuente> fuentes, String cuantizacion, long elementosKvPorToken, List<String> alternativas, List<Variante> variantes) {
        Intrinsics.checkNotNullParameter(id, "id");
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        Intrinsics.checkNotNullParameter(parametros, "parametros");
        Intrinsics.checkNotNullParameter(descripcion, "descripcion");
        Intrinsics.checkNotNullParameter(fuentes, "fuentes");
        Intrinsics.checkNotNullParameter(cuantizacion, "cuantizacion");
        Intrinsics.checkNotNullParameter(alternativas, "alternativas");
        Intrinsics.checkNotNullParameter(variantes, "variantes");
        return new Edicion(id, nombre, parametros, bytesAproximados, ramRecomendadaGb, descripcion, fuentes, cuantizacion, elementosKvPorToken, alternativas, variantes);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Edicion)) {
            return false;
        }
        Edicion edicion = (Edicion) other;
        return Intrinsics.areEqual(this.id, edicion.id) && Intrinsics.areEqual(this.nombre, edicion.nombre) && Intrinsics.areEqual(this.parametros, edicion.parametros) && this.bytesAproximados == edicion.bytesAproximados && this.ramRecomendadaGb == edicion.ramRecomendadaGb && Intrinsics.areEqual(this.descripcion, edicion.descripcion) && Intrinsics.areEqual(this.fuentes, edicion.fuentes) && Intrinsics.areEqual(this.cuantizacion, edicion.cuantizacion) && this.elementosKvPorToken == edicion.elementosKvPorToken && Intrinsics.areEqual(this.alternativas, edicion.alternativas) && Intrinsics.areEqual(this.variantes, edicion.variantes);
    }

    public int hashCode() {
        return (((((((((((((((((((this.id.hashCode() * 31) + this.nombre.hashCode()) * 31) + this.parametros.hashCode()) * 31) + Long.hashCode(this.bytesAproximados)) * 31) + Integer.hashCode(this.ramRecomendadaGb)) * 31) + this.descripcion.hashCode()) * 31) + this.fuentes.hashCode()) * 31) + this.cuantizacion.hashCode()) * 31) + Long.hashCode(this.elementosKvPorToken)) * 31) + this.alternativas.hashCode()) * 31) + this.variantes.hashCode();
    }

    public String toString() {
        return "Edicion(id=" + this.id + ", nombre=" + this.nombre + ", parametros=" + this.parametros + ", bytesAproximados=" + this.bytesAproximados + ", ramRecomendadaGb=" + this.ramRecomendadaGb + ", descripcion=" + this.descripcion + ", fuentes=" + this.fuentes + ", cuantizacion=" + this.cuantizacion + ", elementosKvPorToken=" + this.elementosKvPorToken + ", alternativas=" + this.alternativas + ", variantes=" + this.variantes + ')';
    }

    public Edicion(String id, String nombre, String parametros, long j, int i, String descripcion, List<Fuente> fuentes, String cuantizacion, long j2, List<String> alternativas, List<Variante> variantes) {
        Intrinsics.checkNotNullParameter(id, "id");
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        Intrinsics.checkNotNullParameter(parametros, "parametros");
        Intrinsics.checkNotNullParameter(descripcion, "descripcion");
        Intrinsics.checkNotNullParameter(fuentes, "fuentes");
        Intrinsics.checkNotNullParameter(cuantizacion, "cuantizacion");
        Intrinsics.checkNotNullParameter(alternativas, "alternativas");
        Intrinsics.checkNotNullParameter(variantes, "variantes");
        this.id = id;
        this.nombre = nombre;
        this.parametros = parametros;
        this.bytesAproximados = j;
        this.ramRecomendadaGb = i;
        this.descripcion = descripcion;
        this.fuentes = fuentes;
        this.cuantizacion = cuantizacion;
        this.elementosKvPorToken = j2;
        this.alternativas = alternativas;
        this.variantes = variantes;
    }

    public final String getId() {
        return this.id;
    }

    public final String getNombre() {
        return this.nombre;
    }

    public final String getParametros() {
        return this.parametros;
    }

    public final long getBytesAproximados() {
        return this.bytesAproximados;
    }

    public final int getRamRecomendadaGb() {
        return this.ramRecomendadaGb;
    }

    public final String getDescripcion() {
        return this.descripcion;
    }

    public final List<Fuente> getFuentes() {
        return this.fuentes;
    }

    public final String getCuantizacion() {
        return this.cuantizacion;
    }

    public final long getElementosKvPorToken() {
        return this.elementosKvPorToken;
    }

    public /* synthetic */ Edicion(String str, String str2, String str3, long j, int i, String str4, List list, String str5, long j2, List list2, List list3, int i2, DefaultConstructorMarker defaultConstructorMarker) {
        this(str, str2, str3, j, i, str4, list, str5, j2, (i2 & ConstantsKt.MINIMUM_BLOCK_SIZE) != 0 ? CollectionsKt.listOf("Q4_K_M") : list2, (i2 & 1024) != 0 ? CollectionsKt.emptyList() : list3);
    }

    public final List<String> getAlternativas() {
        return this.alternativas;
    }

    public final List<Variante> getVariantes() {
        return this.variantes;
    }

    public final Edicion con(Variante variante) {
        Intrinsics.checkNotNullParameter(variante, "variante");
        return copy$default(this, null, null, null, variante.getBytesAproximados(), 0, null, variante.getFuentes(), variante.getCuantizacion(), 0L, variante.getAlternativas(), null, 1335, null);
    }

    public final List<String> getCuantizaciones() {
        return CollectionsKt.distinct(CollectionsKt.plus((Collection) CollectionsKt.listOf(this.cuantizacion), (Iterable) this.alternativas));
    }

    public final PlanDeMemoria getMemoriaTipica() {
        return PlanDeMemoria.INSTANCE.estimar(this.bytesAproximados, this.elementosKvPorToken, ConstantsKt.DEFAULT_BLOCK_SIZE);
    }

    public final String getArchivoLocal() {
        return this.id + ".gguf";
    }
}

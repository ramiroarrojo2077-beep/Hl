package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Estilo {
    final boolean buscaEnWeb;
    final String descripcion;
    final String id;
    final String instruccion;
    final int maxTokens;
    final String nombre;
    final float temperatura;
    final int topK;
    final float topP;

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
        return this.instruccion;
    }

    public final float component5() {
        return this.temperatura;
    }

    public final float component6() {
        return this.topP;
    }

    public final int component7() {
        return this.topK;
    }

    public final int component8() {
        return this.maxTokens;
    }

    public final boolean component9() {
        return this.buscaEnWeb;
    }

    public final Estilo copy(String id, String nombre, String descripcion, String instruccion, float temperatura, float topP, int topK, int maxTokens, boolean buscaEnWeb) {
        Intrinsics.checkNotNullParameter(id, "id");
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        Intrinsics.checkNotNullParameter(descripcion, "descripcion");
        Intrinsics.checkNotNullParameter(instruccion, "instruccion");
        return new Estilo(id, nombre, descripcion, instruccion, temperatura, topP, topK, maxTokens, buscaEnWeb);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Estilo)) {
            return false;
        }
        Estilo estilo = (Estilo) other;
        return Intrinsics.areEqual(this.id, estilo.id) && Intrinsics.areEqual(this.nombre, estilo.nombre) && Intrinsics.areEqual(this.descripcion, estilo.descripcion) && Intrinsics.areEqual(this.instruccion, estilo.instruccion) && Float.compare(this.temperatura, estilo.temperatura) == 0 && Float.compare(this.topP, estilo.topP) == 0 && this.topK == estilo.topK && this.maxTokens == estilo.maxTokens && this.buscaEnWeb == estilo.buscaEnWeb;
    }

    public int hashCode() {
        return (((((((((((((((this.id.hashCode() * 31) + this.nombre.hashCode()) * 31) + this.descripcion.hashCode()) * 31) + this.instruccion.hashCode()) * 31) + Float.hashCode(this.temperatura)) * 31) + Float.hashCode(this.topP)) * 31) + Integer.hashCode(this.topK)) * 31) + Integer.hashCode(this.maxTokens)) * 31) + Boolean.hashCode(this.buscaEnWeb);
    }

    public String toString() {
        return "Estilo(id=" + this.id + ", nombre=" + this.nombre + ", descripcion=" + this.descripcion + ", instruccion=" + this.instruccion + ", temperatura=" + this.temperatura + ", topP=" + this.topP + ", topK=" + this.topK + ", maxTokens=" + this.maxTokens + ", buscaEnWeb=" + this.buscaEnWeb + ')';
    }

    public Estilo(String id, String nombre, String descripcion, String instruccion, float f, float f2, int i, int i2, boolean z) {
        Intrinsics.checkNotNullParameter(id, "id");
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        Intrinsics.checkNotNullParameter(descripcion, "descripcion");
        Intrinsics.checkNotNullParameter(instruccion, "instruccion");
        this.id = id;
        this.nombre = nombre;
        this.descripcion = descripcion;
        this.instruccion = instruccion;
        this.temperatura = f;
        this.topP = f2;
        this.topK = i;
        this.maxTokens = i2;
        this.buscaEnWeb = z;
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

    public final String getInstruccion() {
        return this.instruccion;
    }

    public final float getTemperatura() {
        return this.temperatura;
    }

    public final float getTopP() {
        return this.topP;
    }

    public final int getTopK() {
        return this.topK;
    }

    public final int getMaxTokens() {
        return this.maxTokens;
    }

    public final boolean getBuscaEnWeb() {
        return this.buscaEnWeb;
    }
}

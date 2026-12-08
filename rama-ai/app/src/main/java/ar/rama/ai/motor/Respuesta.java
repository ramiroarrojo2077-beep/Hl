package ar.rama.ai.motor;

import java.util.List;
import kotlin.collections.CollectionsKt;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Respuesta {
    final List<Candidato> candidatos;
    final double confianza;
    final String fuente;
    final String intencion;
    final List<Paso> pasos;
    final String texto;

    public static /* synthetic */ Respuesta copy$default(Respuesta respuesta, String str, String str2, double d, String str3, List list, List list2, int i, Object obj) {
        if ((i & 1) != 0) {
            str = respuesta.texto;
        }
        if ((i & 2) != 0) {
            str2 = respuesta.intencion;
        }
        String str4 = str2;
        if ((i & 4) != 0) {
            d = respuesta.confianza;
        }
        double d2 = d;
        if ((i & 8) != 0) {
            str3 = respuesta.fuente;
        }
        String str5 = str3;
        if ((i & 16) != 0) {
            list = respuesta.candidatos;
        }
        List list3 = list;
        if ((i & 32) != 0) {
            list2 = respuesta.pasos;
        }
        return respuesta.copy(str, str4, d2, str5, list3, list2);
    }

    public final String component1() {
        return this.texto;
    }

    public final String component2() {
        return this.intencion;
    }

    public final double component3() {
        return this.confianza;
    }

    public final String component4() {
        return this.fuente;
    }

    public final List<Candidato> component5() {
        return this.candidatos;
    }

    public final List<Paso> component6() {
        return this.pasos;
    }

    public final Respuesta copy(String texto, String intencion, double confianza, String fuente, List<Candidato> candidatos, List<Paso> pasos) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(intencion, "intencion");
        Intrinsics.checkNotNullParameter(fuente, "fuente");
        Intrinsics.checkNotNullParameter(candidatos, "candidatos");
        Intrinsics.checkNotNullParameter(pasos, "pasos");
        return new Respuesta(texto, intencion, confianza, fuente, candidatos, pasos);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Respuesta)) {
            return false;
        }
        Respuesta respuesta = (Respuesta) other;
        return Intrinsics.areEqual(this.texto, respuesta.texto) && Intrinsics.areEqual(this.intencion, respuesta.intencion) && Double.compare(this.confianza, respuesta.confianza) == 0 && Intrinsics.areEqual(this.fuente, respuesta.fuente) && Intrinsics.areEqual(this.candidatos, respuesta.candidatos) && Intrinsics.areEqual(this.pasos, respuesta.pasos);
    }

    public int hashCode() {
        return (((((((((this.texto.hashCode() * 31) + this.intencion.hashCode()) * 31) + Double.hashCode(this.confianza)) * 31) + this.fuente.hashCode()) * 31) + this.candidatos.hashCode()) * 31) + this.pasos.hashCode();
    }

    public String toString() {
        return "Respuesta(texto=" + this.texto + ", intencion=" + this.intencion + ", confianza=" + this.confianza + ", fuente=" + this.fuente + ", candidatos=" + this.candidatos + ", pasos=" + this.pasos + ")";
    }

    public Respuesta(String texto, String intencion, double confianza, String fuente, List<Candidato> candidatos, List<Paso> pasos) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(intencion, "intencion");
        Intrinsics.checkNotNullParameter(fuente, "fuente");
        Intrinsics.checkNotNullParameter(candidatos, "candidatos");
        Intrinsics.checkNotNullParameter(pasos, "pasos");
        this.texto = texto;
        this.intencion = intencion;
        this.confianza = confianza;
        this.fuente = fuente;
        this.candidatos = candidatos;
        this.pasos = pasos;
    }

    public /* synthetic */ Respuesta(String str, String str2, double d, String str3, List list, List list2, int i, DefaultConstructorMarker defaultConstructorMarker) {
        this(str, (i & 2) != 0 ? "desconocida" : str2, (i & 4) != 0 ? 0.0d : d, (i & 8) != 0 ? "fallback" : str3, (i & 16) != 0 ? CollectionsKt.emptyList() : list, (i & 32) != 0 ? CollectionsKt.emptyList() : list2);
    }

    public final String getTexto() {
        return this.texto;
    }

    public final String getIntencion() {
        return this.intencion;
    }

    public final double getConfianza() {
        return this.confianza;
    }

    public final String getFuente() {
        return this.fuente;
    }

    public final List<Candidato> getCandidatos() {
        return this.candidatos;
    }

    public final List<Paso> getPasos() {
        return this.pasos;
    }
}

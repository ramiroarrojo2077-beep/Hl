package ar.rama.ai.motor;

import java.util.List;
import kotlin.jvm.internal.Intrinsics;
public final /* data */ class RespuestaRama {
    final boolean detenida;
    final List<Resultado> fuentes;
    final long milisPensando;
    final List<PasoRama> pasos;
    final String pensamiento;
    final Respaldo respaldo;
    final String texto;
    final int tokensPensados;
    final boolean usoModelo;

    public final String component1() {
        return this.texto;
    }

    public final String component2() {
        return this.pensamiento;
    }

    public final List<Resultado> component3() {
        return this.fuentes;
    }

    public final Respaldo component4() {
        return this.respaldo;
    }

    public final List<PasoRama> component5() {
        return this.pasos;
    }

    public final long component6() {
        return this.milisPensando;
    }

    public final int component7() {
        return this.tokensPensados;
    }

    public final boolean component8() {
        return this.detenida;
    }

    public final boolean component9() {
        return this.usoModelo;
    }

    public final RespuestaRama copy(String texto, String pensamiento, List<Resultado> fuentes, Respaldo respaldo, List<PasoRama> pasos, long milisPensando, int tokensPensados, boolean detenida, boolean usoModelo) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(pensamiento, "pensamiento");
        Intrinsics.checkNotNullParameter(fuentes, "fuentes");
        Intrinsics.checkNotNullParameter(respaldo, "respaldo");
        Intrinsics.checkNotNullParameter(pasos, "pasos");
        return new RespuestaRama(texto, pensamiento, fuentes, respaldo, pasos, milisPensando, tokensPensados, detenida, usoModelo);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof RespuestaRama)) {
            return false;
        }
        RespuestaRama respuestaRama = (RespuestaRama) other;
        return Intrinsics.areEqual(this.texto, respuestaRama.texto) && Intrinsics.areEqual(this.pensamiento, respuestaRama.pensamiento) && Intrinsics.areEqual(this.fuentes, respuestaRama.fuentes) && this.respaldo == respuestaRama.respaldo && Intrinsics.areEqual(this.pasos, respuestaRama.pasos) && this.milisPensando == respuestaRama.milisPensando && this.tokensPensados == respuestaRama.tokensPensados && this.detenida == respuestaRama.detenida && this.usoModelo == respuestaRama.usoModelo;
    }

    public int hashCode() {
        return (((((((((((((((this.texto.hashCode() * 31) + this.pensamiento.hashCode()) * 31) + this.fuentes.hashCode()) * 31) + this.respaldo.hashCode()) * 31) + this.pasos.hashCode()) * 31) + Long.hashCode(this.milisPensando)) * 31) + Integer.hashCode(this.tokensPensados)) * 31) + Boolean.hashCode(this.detenida)) * 31) + Boolean.hashCode(this.usoModelo);
    }

    public String toString() {
        return "RespuestaRama(texto=" + this.texto + ", pensamiento=" + this.pensamiento + ", fuentes=" + this.fuentes + ", respaldo=" + this.respaldo + ", pasos=" + this.pasos + ", milisPensando=" + this.milisPensando + ", tokensPensados=" + this.tokensPensados + ", detenida=" + this.detenida + ", usoModelo=" + this.usoModelo + ')';
    }

    public RespuestaRama(String texto, String pensamiento, List<Resultado> fuentes, Respaldo respaldo, List<PasoRama> pasos, long j, int i, boolean z, boolean z2) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(pensamiento, "pensamiento");
        Intrinsics.checkNotNullParameter(fuentes, "fuentes");
        Intrinsics.checkNotNullParameter(respaldo, "respaldo");
        Intrinsics.checkNotNullParameter(pasos, "pasos");
        this.texto = texto;
        this.pensamiento = pensamiento;
        this.fuentes = fuentes;
        this.respaldo = respaldo;
        this.pasos = pasos;
        this.milisPensando = j;
        this.tokensPensados = i;
        this.detenida = z;
        this.usoModelo = z2;
    }

    public final String getTexto() {
        return this.texto;
    }

    public final String getPensamiento() {
        return this.pensamiento;
    }

    public final List<Resultado> getFuentes() {
        return this.fuentes;
    }

    public final Respaldo getRespaldo() {
        return this.respaldo;
    }

    public final List<PasoRama> getPasos() {
        return this.pasos;
    }

    public final long getMilisPensando() {
        return this.milisPensando;
    }

    public final int getTokensPensados() {
        return this.tokensPensados;
    }

    public final boolean getDetenida() {
        return this.detenida;
    }

    public final boolean getUsoModelo() {
        return this.usoModelo;
    }
}

package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Resultado {
    final String resumen;
    final String titulo;
    final String url;

    public static /* synthetic */ Resultado copy$default(Resultado resultado, String str, String str2, String str3, int i, Object obj) {
        if ((i & 1) != 0) {
            str = resultado.titulo;
        }
        if ((i & 2) != 0) {
            str2 = resultado.url;
        }
        if ((i & 4) != 0) {
            str3 = resultado.resumen;
        }
        return resultado.copy(str, str2, str3);
    }

    public final String component1() {
        return this.titulo;
    }

    public final String component2() {
        return this.url;
    }

    public final String component3() {
        return this.resumen;
    }

    public final Resultado copy(String titulo, String url, String resumen) {
        Intrinsics.checkNotNullParameter(titulo, "titulo");
        Intrinsics.checkNotNullParameter(url, "url");
        Intrinsics.checkNotNullParameter(resumen, "resumen");
        return new Resultado(titulo, url, resumen);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Resultado)) {
            return false;
        }
        Resultado resultado = (Resultado) other;
        return Intrinsics.areEqual(this.titulo, resultado.titulo) && Intrinsics.areEqual(this.url, resultado.url) && Intrinsics.areEqual(this.resumen, resultado.resumen);
    }

    public int hashCode() {
        return (((this.titulo.hashCode() * 31) + this.url.hashCode()) * 31) + this.resumen.hashCode();
    }

    public String toString() {
        return "Resultado(titulo=" + this.titulo + ", url=" + this.url + ", resumen=" + this.resumen + ")";
    }

    public Resultado(String titulo, String url, String resumen) {
        Intrinsics.checkNotNullParameter(titulo, "titulo");
        Intrinsics.checkNotNullParameter(url, "url");
        Intrinsics.checkNotNullParameter(resumen, "resumen");
        this.titulo = titulo;
        this.url = url;
        this.resumen = resumen;
    }

    public final String getResumen() {
        return this.resumen;
    }

    public final String getTitulo() {
        return this.titulo;
    }

    public final String getUrl() {
        return this.url;
    }
}

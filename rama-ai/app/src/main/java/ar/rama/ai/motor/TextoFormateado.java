package ar.rama.ai.motor;

import java.util.List;
import kotlin.jvm.internal.Intrinsics;
public final /* data */ class TextoFormateado {
    final List<Marca> marcas;
    final String texto;

    /* JADX WARN: Multi-variable type inference failed */
    public static /* synthetic */ TextoFormateado copy$default(TextoFormateado textoFormateado, String str, List list, int i, Object obj) {
        if ((i & 1) != 0) {
            str = textoFormateado.texto;
        }
        if ((i & 2) != 0) {
            list = textoFormateado.marcas;
        }
        return textoFormateado.copy(str, list);
    }

    public final String component1() {
        return this.texto;
    }

    public final List<Marca> component2() {
        return this.marcas;
    }

    public final TextoFormateado copy(String texto, List<Marca> marcas) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(marcas, "marcas");
        return new TextoFormateado(texto, marcas);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof TextoFormateado)) {
            return false;
        }
        TextoFormateado textoFormateado = (TextoFormateado) other;
        return Intrinsics.areEqual(this.texto, textoFormateado.texto) && Intrinsics.areEqual(this.marcas, textoFormateado.marcas);
    }

    public int hashCode() {
        return (this.texto.hashCode() * 31) + this.marcas.hashCode();
    }

    public String toString() {
        return "TextoFormateado(texto=" + this.texto + ", marcas=" + this.marcas + ")";
    }

    public TextoFormateado(String texto, List<Marca> marcas) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(marcas, "marcas");
        this.texto = texto;
        this.marcas = marcas;
    }

    public final List<Marca> getMarcas() {
        return this.marcas;
    }

    public final String getTexto() {
        return this.texto;
    }
}

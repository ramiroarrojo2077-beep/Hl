package ar.rama.ai.motor;

import kotlin.jvm.internal.Intrinsics;
public final /* data */ class Hecho {
    final String pregunta;
    final String respuesta;

    public static /* synthetic */ Hecho copy$default(Hecho hecho, String str, String str2, int i, Object obj) {
        if ((i & 1) != 0) {
            str = hecho.pregunta;
        }
        if ((i & 2) != 0) {
            str2 = hecho.respuesta;
        }
        return hecho.copy(str, str2);
    }

    public final String component1() {
        return this.pregunta;
    }

    public final String component2() {
        return this.respuesta;
    }

    public final Hecho copy(String pregunta, String respuesta) {
        Intrinsics.checkNotNullParameter(pregunta, "pregunta");
        Intrinsics.checkNotNullParameter(respuesta, "respuesta");
        return new Hecho(pregunta, respuesta);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof Hecho)) {
            return false;
        }
        Hecho hecho = (Hecho) other;
        return Intrinsics.areEqual(this.pregunta, hecho.pregunta) && Intrinsics.areEqual(this.respuesta, hecho.respuesta);
    }

    public int hashCode() {
        return (this.pregunta.hashCode() * 31) + this.respuesta.hashCode();
    }

    public String toString() {
        return "Hecho(pregunta=" + this.pregunta + ", respuesta=" + this.respuesta + ")";
    }

    public Hecho(String pregunta, String respuesta) {
        Intrinsics.checkNotNullParameter(pregunta, "pregunta");
        Intrinsics.checkNotNullParameter(respuesta, "respuesta");
        this.pregunta = pregunta;
        this.respuesta = respuesta;
    }

    public final String getPregunta() {
        return this.pregunta;
    }

    public final String getRespuesta() {
        return this.respuesta;
    }
}

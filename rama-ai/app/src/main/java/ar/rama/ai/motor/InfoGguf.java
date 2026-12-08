package ar.rama.ai.motor;

import java.util.Map;
import kotlin.TuplesKt;
import kotlin.collections.MapsKt;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
public final /* data */ class InfoGguf {

    /* renamed from: Companion, reason: from kotlin metadata */
    public static final Companion INSTANCE = new Companion(null);
    static final Map<Integer, String> TIPOS = MapsKt.mapOf(TuplesKt.to(0, "F32"), TuplesKt.to(1, "F16"), TuplesKt.to(2, "Q4_0"), TuplesKt.to(3, "Q4_1"), TuplesKt.to(7, "Q8_0"), TuplesKt.to(8, "Q5_0"), TuplesKt.to(9, "Q5_1"), TuplesKt.to(10, "Q2_K"), TuplesKt.to(11, "Q3_K_S"), TuplesKt.to(12, "Q3_K_M"), TuplesKt.to(13, "Q3_K_L"), TuplesKt.to(14, "Q4_K_S"), TuplesKt.to(15, "Q4_K_M"), TuplesKt.to(16, "Q5_K_S"), TuplesKt.to(17, "Q5_K_M"), TuplesKt.to(18, "Q6_K"), TuplesKt.to(19, "IQ2_XXS"), TuplesKt.to(20, "IQ2_XS"), TuplesKt.to(21, "Q2_K_S"), TuplesKt.to(22, "IQ3_XS"), TuplesKt.to(23, "IQ3_XXS"), TuplesKt.to(24, "IQ1_S"), TuplesKt.to(25, "IQ4_NL"), TuplesKt.to(26, "IQ3_S"), TuplesKt.to(27, "IQ3_M"), TuplesKt.to(28, "IQ2_S"), TuplesKt.to(29, "IQ2_M"), TuplesKt.to(30, "IQ4_XS"), TuplesKt.to(31, "IQ1_M"), TuplesKt.to(32, "BF16"));
    final String arquitectura;
    final int cabezas;
    final int cabezasKv;
    final int capas;
    final int contextoEntrenado;
    final int dimension;
    final int dimensionClave;
    final int dimensionValor;
    final String nombre;
    final int tipoArchivo;

    public final String component1() {
        return this.arquitectura;
    }

    public final int component10() {
        return this.tipoArchivo;
    }

    public final String component2() {
        return this.nombre;
    }

    public final int component3() {
        return this.capas;
    }

    public final int component4() {
        return this.cabezas;
    }

    public final int component5() {
        return this.cabezasKv;
    }

    public final int component6() {
        return this.dimension;
    }

    public final int component7() {
        return this.dimensionClave;
    }

    public final int component8() {
        return this.dimensionValor;
    }

    public final int component9() {
        return this.contextoEntrenado;
    }

    public final InfoGguf copy(String arquitectura, String nombre, int capas, int cabezas, int cabezasKv, int dimension, int dimensionClave, int dimensionValor, int contextoEntrenado, int tipoArchivo) {
        Intrinsics.checkNotNullParameter(arquitectura, "arquitectura");
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        return new InfoGguf(arquitectura, nombre, capas, cabezas, cabezasKv, dimension, dimensionClave, dimensionValor, contextoEntrenado, tipoArchivo);
    }

    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof InfoGguf)) {
            return false;
        }
        InfoGguf infoGguf = (InfoGguf) other;
        return Intrinsics.areEqual(this.arquitectura, infoGguf.arquitectura) && Intrinsics.areEqual(this.nombre, infoGguf.nombre) && this.capas == infoGguf.capas && this.cabezas == infoGguf.cabezas && this.cabezasKv == infoGguf.cabezasKv && this.dimension == infoGguf.dimension && this.dimensionClave == infoGguf.dimensionClave && this.dimensionValor == infoGguf.dimensionValor && this.contextoEntrenado == infoGguf.contextoEntrenado && this.tipoArchivo == infoGguf.tipoArchivo;
    }

    public int hashCode() {
        return (((((((((((((((((this.arquitectura.hashCode() * 31) + this.nombre.hashCode()) * 31) + Integer.hashCode(this.capas)) * 31) + Integer.hashCode(this.cabezas)) * 31) + Integer.hashCode(this.cabezasKv)) * 31) + Integer.hashCode(this.dimension)) * 31) + Integer.hashCode(this.dimensionClave)) * 31) + Integer.hashCode(this.dimensionValor)) * 31) + Integer.hashCode(this.contextoEntrenado)) * 31) + Integer.hashCode(this.tipoArchivo);
    }

    public String toString() {
        return "InfoGguf(arquitectura=" + this.arquitectura + ", nombre=" + this.nombre + ", capas=" + this.capas + ", cabezas=" + this.cabezas + ", cabezasKv=" + this.cabezasKv + ", dimension=" + this.dimension + ", dimensionClave=" + this.dimensionClave + ", dimensionValor=" + this.dimensionValor + ", contextoEntrenado=" + this.contextoEntrenado + ", tipoArchivo=" + this.tipoArchivo + ')';
    }

    public InfoGguf(String arquitectura, String nombre, int i, int i2, int i3, int i4, int i5, int i6, int i7, int i8) {
        Intrinsics.checkNotNullParameter(arquitectura, "arquitectura");
        Intrinsics.checkNotNullParameter(nombre, "nombre");
        this.arquitectura = arquitectura;
        this.nombre = nombre;
        this.capas = i;
        this.cabezas = i2;
        this.cabezasKv = i3;
        this.dimension = i4;
        this.dimensionClave = i5;
        this.dimensionValor = i6;
        this.contextoEntrenado = i7;
        this.tipoArchivo = i8;
    }

    public final String getArquitectura() {
        return this.arquitectura;
    }

    public final String getNombre() {
        return this.nombre;
    }

    public final int getCapas() {
        return this.capas;
    }

    public final int getCabezas() {
        return this.cabezas;
    }

    public final int getCabezasKv() {
        return this.cabezasKv;
    }

    public final int getDimension() {
        return this.dimension;
    }

    public final int getDimensionClave() {
        return this.dimensionClave;
    }

    public final int getDimensionValor() {
        return this.dimensionValor;
    }

    public final int getContextoEntrenado() {
        return this.contextoEntrenado;
    }

    public final int getTipoArchivo() {
        return this.tipoArchivo;
    }

    public final long getElementosKvPorToken() {
        return this.capas * this.cabezasKv * (this.dimensionClave + this.dimensionValor);
    }

    public final String getCuantizacion() {
        String str = TIPOS.get(Integer.valueOf(this.tipoArchivo));
        if (str != null) {
            return str;
        }
        return "tipo " + this.tipoArchivo;
    }
    public static final class Companion {
        public /* synthetic */ Companion(DefaultConstructorMarker defaultConstructorMarker) {
            this();
        }

        Companion() {
        }

        public final Map<Integer, String> getTIPOS() {
            return InfoGguf.TIPOS;
        }
    }
}

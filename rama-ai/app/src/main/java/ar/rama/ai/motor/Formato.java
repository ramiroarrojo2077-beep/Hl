package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.util.ArrayList;
import java.util.List;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.MatchResult;
import kotlin.text.Regex;
import kotlin.text.StringsKt;
public final class Formato {
    public static final Formato INSTANCE = new Formato();
    static final Regex ENCABEZADO = new Regex("^\\s{0,3}#{1,6}\\s+");
    static final Regex VINETA = new Regex("^(\\s*)[-*+]\\s+");

    Formato() {
    }

    public final TextoFormateado analizar(String markdown) {
        String strReplace;
        Intrinsics.checkNotNullParameter(markdown, "markdown");
        StringBuilder salida = new StringBuilder();
        List marcas = new ArrayList();
        int i = 1;
        int i2 = 0;
        List<String> lineas = KtCompat.split$default((CharSequence) markdown, new String[]{"\n"}, false, 0, 6, (Object) null);
        int i3 = 0;
        for (String cruda : lineas) {
            int i4 = i3;
            i3 += i;
            MatchResult encabezado = KtCompat.find$default(ENCABEZADO, cruda, i2, 2, null);
            int i5 = encabezado != null ? i : i2;
            if (i5 == 0) {
                strReplace = VINETA.replace(cruda, new Formato$$ExternalSyntheticLambda0());
            } else {
                Intrinsics.checkNotNull(encabezado);
                strReplace = cruda.substring(encabezado.getValue().length());
                Intrinsics.checkNotNullExpressionValue(strReplace, "substring(...)");
            }
            String linea = strReplace;
            int inicio = salida.length();
            enLinea(linea, salida, marcas);
            if (i5 != 0 && salida.length() > inicio) {
                marcas.add(new Marca(Enfasis.TITULO, inicio, salida.length()));
            }
            if (i4 < lineas.size() - 1) {
                salida.append('\n');
            }
            i = 1;
            i2 = 0;
        }
        String string = salida.toString();
        Intrinsics.checkNotNullExpressionValue(string, "toString(...)");
        return new TextoFormateado(string, marcas);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence analizar$lambda$0(MatchResult coincidencia) {
        Intrinsics.checkNotNullParameter(coincidencia, "coincidencia");
        return ((Object) coincidencia.getGroupValues().get(1)) + "•  ";
    }

    final void enLinea(String linea, StringBuilder salida, List<Marca> marcas) {
        int i = 0;
        while (i < linea.length()) {
            String resto = linea.substring(i);
            Intrinsics.checkNotNullExpressionValue(resto, "substring(...)");
            Tramo encontrado = tramo(resto, "**", Enfasis.NEGRITA);
            if (encontrado == null && (encontrado = tramo(resto, "__", Enfasis.NEGRITA)) == null && (encontrado = tramo(resto, "`", Enfasis.CODIGO)) == null) {
                encontrado = tramo(resto, "*", Enfasis.CURSIVA);
            }
            if (encontrado == null) {
                salida.append(linea.charAt(i));
                i++;
            } else {
                int desde = salida.length();
                salida.append(encontrado.getContenido());
                marcas.add(new Marca(encontrado.getEnfasis(), desde, salida.length()));
                i += encontrado.getConsumido();
            }
        }
    }
    static final class Tramo {
        final int consumido;
        final String contenido;
        final Enfasis enfasis;

        public Tramo(String contenido, int consumido, Enfasis enfasis) {
            Intrinsics.checkNotNullParameter(contenido, "contenido");
            Intrinsics.checkNotNullParameter(enfasis, "enfasis");
            this.contenido = contenido;
            this.consumido = consumido;
            this.enfasis = enfasis;
        }

        public final int getConsumido() {
            return this.consumido;
        }

        public final String getContenido() {
            return this.contenido;
        }

        public final Enfasis getEnfasis() {
            return this.enfasis;
        }
    }

    final Tramo tramo(String resto, String marca, Enfasis enfasis) {
        int cierre;
        if (!KtCompat.startsWith$default(resto, marca, false, 2, (Object) null) || (cierre = KtCompat.indexOf$default((CharSequence) resto, marca, marca.length(), false, 4, (Object) null)) <= marca.length()) {
            return null;
        }
        String contenido = resto.substring(marca.length(), cierre);
        Intrinsics.checkNotNullExpressionValue(contenido, "substring(...)");
        if (StringsKt.isBlank(contenido)) {
            return null;
        }
        return new Tramo(contenido, marca.length() + cierre, enfasis);
    }
}

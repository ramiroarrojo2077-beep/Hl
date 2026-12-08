package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.Collection;
import java.util.Iterator;
import java.util.Map;
import java.util.Set;
import kotlin.Pair;
import kotlin.Result;
import kotlin.ResultKt;
import kotlin.Triple;
import kotlin.TuplesKt;
import kotlin.collections.CollectionsKt;
import kotlin.collections.MapsKt;
import kotlin.collections.SetsKt;
import kotlin.jvm.functions.Function2;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.MatchResult;
import kotlin.text.Regex;
import kotlin.text.RegexOption;
import kotlin.text.StringsKt;
public final class SkillsDatos {
    static final Regex AL_REVES;
    static final Regex ANIO;
    static final char[] BORDES;
    static final Regex CONVERSION;
    static final Regex CUANTAS_LETRAS;
    static final Regex CUANTAS_PALABRAS;
    static final Regex CUANTOS_SON;
    static final Regex CUANTO_FALTA;
    static final Regex EDAD;
    static final Map<String, Map<String, Double>> FAMILIAS;
    static final Regex FECHA_BARRAS;
    static final Regex FECHA_TEXTO;
    static final Set<RegexOption> I;
    static final Regex PALINDROMO;
    static final Regex QUE_DIA_CAE;
    static final Set<String> TEMPERATURAS;
    static final Function2<String, Rama, String> calendario;
    static final Function2<String, Rama, String> conversiones;
    static final Function2<String, Rama, String> operacionesTexto;
    public static final SkillsDatos INSTANCE = new SkillsDatos();
    static final Regex CAPITAL_DE = new Regex("(?:cual es la |cual es |decime la |dame la )?capital (?:de|del) (?:la |el |los )?(.+)");
    static final Regex ES_CAPITAL = new Regex("(?:de que pais es (?:la )?capital|de donde es capital) (.+)");
    static final Regex PAIS_DE_CAPITAL = new Regex("(.+?) es (?:la )?capital de que pais");
    static final Regex RUIDO_PAIS = new Regex("^(pais |republica de |la |el )");
    static final Function2<String, Rama, String> geografia = new SkillsDatos$$ExternalSyntheticLambda0();
    static final Function2<String, Rama, String> enciclopedia = new SkillsDatos$$ExternalSyntheticLambda1();

    SkillsDatos() {
    }

    static {
        Double dValueOf = Double.valueOf(1000.0d);
        Double dValueOf2 = Double.valueOf(1.0d);
        Double dValueOf3 = Double.valueOf(0.01d);
        Double dValueOf4 = Double.valueOf(0.001d);
        Double dValueOf5 = Double.valueOf(1609.344d);
        Double dValueOf6 = Double.valueOf(0.3048d);
        Double dValueOf7 = Double.valueOf(0.0254d);
        Pair[] pairArr = {TuplesKt.to("km", dValueOf), TuplesKt.to("kilometro", dValueOf), TuplesKt.to("kilometros", dValueOf), TuplesKt.to("m", dValueOf2), TuplesKt.to("metro", dValueOf2), TuplesKt.to("metros", dValueOf2), TuplesKt.to("cm", dValueOf3), TuplesKt.to("centimetro", dValueOf3), TuplesKt.to("centimetros", dValueOf3), TuplesKt.to("mm", dValueOf4), TuplesKt.to("milimetro", dValueOf4), TuplesKt.to("milimetros", dValueOf4), TuplesKt.to("milla", dValueOf5), TuplesKt.to("millas", dValueOf5), TuplesKt.to("mi", dValueOf5), TuplesKt.to("pie", dValueOf6), TuplesKt.to("pies", dValueOf6), TuplesKt.to("ft", dValueOf6), TuplesKt.to("pulgada", dValueOf7), TuplesKt.to("pulgadas", dValueOf7), TuplesKt.to("in", dValueOf7), TuplesKt.to("yarda", Double.valueOf(0.9144d)), TuplesKt.to("yardas", Double.valueOf(0.9144d))};
        Double dValueOf8 = Double.valueOf(1.0E-6d);
        Double dValueOf9 = Double.valueOf(0.45359237d);
        Double dValueOf10 = Double.valueOf(0.028349523d);
        FAMILIAS = (Map) MapsKt.mapOf((Pair[]) new Pair[]{TuplesKt.to("longitud", MapsKt.mapOf(pairArr)), TuplesKt.to("masa", MapsKt.mapOf(TuplesKt.to("kg", dValueOf2), TuplesKt.to("kilo", dValueOf2), TuplesKt.to("kilos", dValueOf2), TuplesKt.to("kilogramo", dValueOf2), TuplesKt.to("kilogramos", dValueOf2), TuplesKt.to("g", dValueOf4), TuplesKt.to("gramo", dValueOf4), TuplesKt.to("gramos", dValueOf4), TuplesKt.to("mg", dValueOf8), TuplesKt.to("miligramo", dValueOf8), TuplesKt.to("miligramos", dValueOf8), TuplesKt.to("tonelada", dValueOf), TuplesKt.to("toneladas", dValueOf), TuplesKt.to("libra", dValueOf9), TuplesKt.to("libras", dValueOf9), TuplesKt.to("lb", dValueOf9), TuplesKt.to("onza", dValueOf10), TuplesKt.to("onzas", dValueOf10), TuplesKt.to("oz", dValueOf10))), TuplesKt.to("volumen", MapsKt.mapOf(TuplesKt.to("l", dValueOf2), TuplesKt.to("litro", dValueOf2), TuplesKt.to("litros", dValueOf2), TuplesKt.to("ml", dValueOf4), TuplesKt.to("mililitro", dValueOf4), TuplesKt.to("mililitros", dValueOf4), TuplesKt.to("galon", Double.valueOf(3.785411784d)), TuplesKt.to("galones", Double.valueOf(3.785411784d)), TuplesKt.to("taza", Double.valueOf(0.24d)), TuplesKt.to("tazas", Double.valueOf(0.24d)))), TuplesKt.to("velocidad", MapsKt.mapOf(TuplesKt.to("kmh", dValueOf2), TuplesKt.to("km h", dValueOf2), TuplesKt.to("kilometros por hora", dValueOf2), TuplesKt.to("mph", Double.valueOf(1.609344d)), TuplesKt.to("millas por hora", Double.valueOf(1.609344d)), TuplesKt.to("nudo", Double.valueOf(1.852d)), TuplesKt.to("nudos", Double.valueOf(1.852d)), TuplesKt.to("ms", Double.valueOf(3.6d)), TuplesKt.to("metros por segundo", Double.valueOf(3.6d))))});
        TEMPERATURAS = SetsKt.setOf(new String[]{"celsius", "centigrados", "c", "fahrenheit", "f", "kelvin", "k"});
        CONVERSION = new Regex("(?:cuant[oa]s?\\s+([a-z/ ]+?)\\s+(?:son|es|hay en|equivalen? a)\\s*)?(\\d+(?:[.,]\\d+)?)\\s*(?:grados\\s+)?([a-z/]+)\\s*(?:a|en|son|equivalen a)\\s+(?:grados\\s+)?([a-z/ ]+)");
        CUANTOS_SON = new Regex("cuant[oa]s?\\s+(?:grados\\s+)?([a-z/ ]+?)\\s+(?:son|es|equivalen? a)\\s+(\\d+(?:[.,]\\d+)?)\\s*(?:grados\\s+)?([a-z/]+)");
        conversiones = new SkillsDatos$$ExternalSyntheticLambda2();
        FECHA_TEXTO = new Regex("(\\d{1,2})\\s+de\\s+([a-z]+)(?:\\s+del?\\s+(\\d{4}))?");
        FECHA_BARRAS = new Regex("(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{2,4}))?");
        QUE_DIA_CAE = new Regex("que dia (?:cae|es|fue|sera)\\b");
        CUANTO_FALTA = new Regex("cuantos? (?:dias|falta|faltan)\\b|cuanto falta\\b");
        EDAD = new Regex("cuantos años tengo|que edad tengo|mi edad");
        ANIO = new Regex("\\b(19\\d{2}|20\\d{2})\\b");
        calendario = new SkillsDatos$$ExternalSyntheticLambda3();
        I = SetsKt.setOf(RegexOption.IGNORE_CASE);
        CUANTAS_LETRAS = new Regex("cuantas letras tiene (?:la palabra )?[«\"']?(.+?)[»\"']?$", I);
        CUANTAS_PALABRAS = new Regex("cuantas palabras tiene (?:la frase )?[«\"']?(.+?)[»\"']?$", I);
        AL_REVES = new Regex("(?:escribi|deci|pone|dame)?\\s*[«\"']?(.+?)[»\"']?\\s+al reves", I);
        PALINDROMO = new Regex("[«\"']?(.+?)[»\"']?\\s+es (?:un )?palindromo|es palindromo [«\"']?(.+?)[»\"']?$", I);
        BORDES = new char[]{' ', '?', '.', '!', 191, 161};
        operacionesTexto = new SkillsDatos$$ExternalSyntheticLambda4();
    }

    final Pair<String, String> buscarPais(String nombre, Rama rama) {
        String clave = StringsKt.trim((CharSequence) RUIDO_PAIS.replace(StringsKt.trim(Texto.INSTANCE.normalizar(nombre), ' ', '?', '.', '!'), "")).toString();
        String str = rama.getAlias().get(clave);
        if (str == null) {
            str = clave;
        }
        String clave2 = str;
        Pair it = rama.getCapitales().get(clave2);
        if (it != null) {
            return it;
        }
        for (Map.Entry<String, Pair<String, String>> entry : rama.getCapitales().entrySet()) {
            String candidato = entry.getKey();
            Pair datos = entry.getValue();
            if (KtCompat.split$default((CharSequence) clave2, new String[]{" "}, false, 0, 6, (Object) null).contains(candidato) || KtCompat.startsWith$default(clave2, candidato + " ", false, 2, (Object) null)) {
                return datos;
            }
        }
        return null;
    }

    public final Function2<String, Rama, String> getGeografia() {
        return geografia;
    }

    /* JADX INFO: Access modifiers changed from: private */
    /* JADX WARN: Removed duplicated region for block: B:25:0x00ed A[LOOP:0: B:13:0x00a5->B:25:0x00ed, LOOP_END] */
    /* JADX WARN: Removed duplicated region for block: B:33:0x00f2 A[EDGE_INSN: B:33:0x00f2->B:27:0x00f2 BREAK  A[LOOP:0: B:13:0x00a5->B:25:0x00ed], SYNTHETIC] */
    /*
        Code decompiled incorrectly, please refer to instructions dump.
    */
    public static final String geografia$lambda$3(String texto, Rama rama) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "rama");
        String plano = Texto.INSTANCE.normalizar(texto);
        int i = 2;
        Object obj = null;
        MatchResult capitalDe = KtCompat.find$default(CAPITAL_DE, plano, 0, 2, null);
        if (capitalDe != null) {
            Pair encontrado = INSTANCE.buscarPais(capitalDe.getGroupValues().get(1), rama);
            if (encontrado == null) {
                return null;
            }
            return "La capital de " + ((Object) encontrado.getFirst()) + " es " + ((Object) encontrado.getSecond()) + ".";
        }
        MatchResult inversa = KtCompat.find$default(ES_CAPITAL, plano, 0, 2, null);
        if (inversa == null) {
            inversa = KtCompat.find$default(PAIS_DE_CAPITAL, plano, 0, 2, null);
        }
        if (inversa == null) {
            return null;
        }
        String buscada = StringsKt.trim(Texto.INSTANCE.normalizar(inversa.getGroupValues().get(1)), ' ', '?', '.', '!');
        Object element$iv = null;
        for (Pair par : rama.getCapitales().values()) {
            String normal = Texto.INSTANCE.normalizar((String) par.component2());
            if (normal.startsWith(buscada) || KtCompat.split$default((CharSequence) normal, new String[]{" "}, false, 0, 6, (Object) null).contains(buscada)) {
                element$iv = par;
                break;
            }
        }
        Pair it2 = (Pair) element$iv;
        if (it2 == null) {
            return null;
        }
        return it2.getSecond() + " es la capital de " + it2.getFirst() + ".";
    }

    public final Function2<String, Rama, String> getEnciclopedia() {
        return enciclopedia;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String enciclopedia$lambda$4(String texto, Rama rama) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "rama");
        Enciclopedia enciclopedia2 = rama.getEnciclopedia();
        if (enciclopedia2 != null) {
            return enciclopedia2.buscar(texto);
        }
        return null;
    }

    final Map<String, Double> familiaDe(String unidad) {
        Object element$iv;
        Iterable $this$firstOrNull$iv = FAMILIAS.values();
        Iterator it = $this$firstOrNull$iv.iterator();
        while (true) {
            if (it.hasNext()) {
                element$iv = it.next();
                Map it2 = (Map) element$iv;
                if (it2.containsKey(unidad)) {
                    break;
                }
            } else {
                element$iv = null;
                break;
            }
        }
        return (Map) element$iv;
    }

    final Double aCelsius(double valor, String desde) {
        switch (desde) {
            case "celsius": case "centigrados": case "c": return valor;
            case "fahrenheit": case "f": return ((valor - 32) * 5) / 9;
            case "kelvin": case "k": return valor - 273.15d;
            default: return null;
        }
    }

    final Double desdeCelsius(double celsius, String hacia) {
        switch (hacia) {
            case "celsius": case "centigrados": case "c": return celsius;
            case "fahrenheit": case "f": return ((9 * celsius) / 5) + 32;
            case "kelvin": case "k": return 273.15d + celsius;
            default: return null;
        }
    }

    public final Function2<String, Rama, String> getConversiones() {
        return conversiones;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String conversiones$lambda$6(String texto, Rama rama) {
        Triple triple;
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "<unused var>");
        String plano = KtCompat.replace$default(Texto.INSTANCE.normalizar(texto), ",", ".", false, 4, (Object) null);
        MatchResult invertida = KtCompat.find$default(CUANTOS_SON, plano, 0, 2, null);
        MatchResult directa = invertida == null ? KtCompat.find$default(CONVERSION, plano, 0, 2, null) : null;
        if (invertida != null) {
            triple = new Triple(Double.valueOf(Double.parseDouble(invertida.getGroupValues().get(2))), StringsKt.trim((CharSequence) invertida.getGroupValues().get(3)).toString(), StringsKt.trim((CharSequence) invertida.getGroupValues().get(1)).toString());
        } else if (directa != null) {
            triple = new Triple(Double.valueOf(Double.parseDouble(directa.getGroupValues().get(2))), StringsKt.trim((CharSequence) directa.getGroupValues().get(3)).toString(), StringsKt.trim((CharSequence) directa.getGroupValues().get(4)).toString());
        } else {
            triple = null;
        }
        Triple datos = triple;
        if (datos == null) {
            return null;
        }
        double valor = ((Number) datos.component1()).doubleValue();
        String desde = (String) datos.component2();
        String hacia = (String) datos.component3();
        if (TEMPERATURAS.contains(desde) && TEMPERATURAS.contains(hacia)) {
            Double celsius = INSTANCE.aCelsius(valor, desde);
            Double resultado = celsius == null ? null : INSTANCE.desdeCelsius(celsius.doubleValue(), hacia);
            if (resultado == null) {
                return null;
            }
            return Calculadora.INSTANCE.formatear(valor) + "° " + desde + " son " + Calculadora.INSTANCE.formatear(Math.round(resultado.doubleValue() * 100) / 100.0d) + "° " + hacia + ".";
        }
        Map familia = INSTANCE.familiaDe(desde);
        if (familia != null && INSTANCE.familiaDe(hacia) == familia) {
            double resultado2 = (((Number) MapsKt.getValue(familia, desde)).doubleValue() * valor) / ((Number) MapsKt.getValue(familia, hacia)).doubleValue();
            return Calculadora.INSTANCE.formatear(valor) + " " + desde + " son " + Calculadora.INSTANCE.formatear(Math.round(resultado2 * 1000000.0d) / 1000000.0d) + " " + hacia + ".";
        }
        return null;
    }

    final LocalDate interpretarFecha(String plano, int anioDefecto) {
        int i;
        Object objM99constructorimpl;
        Object objM99constructorimpl2;
        MatchResult m = KtCompat.find$default(FECHA_TEXTO, plano, 0, 2, null);
        if (m != null) {
            String nombreMes = m.getGroupValues().get(2);
            String[] meses = Skills.INSTANCE.getMESES();
            int index$iv = 0;
            int length = meses.length;
            while (true) {
                if (index$iv < length) {
                    String it = meses[index$iv];
                    if (Intrinsics.areEqual(Texto.INSTANCE.quitarAcentos(it), nombreMes) || KtCompat.startsWith$default(Texto.INSTANCE.quitarAcentos(it), StringsKt.take(nombreMes, 4), false, 2, (Object) null)) {
                        break;
                    }
                    index$iv++;
                } else {
                    index$iv = -1;
                    break;
                }
            }
            int mes = index$iv;
            if (mes >= 0) {
                Integer intOrNull = StringsKt.toIntOrNull(m.getGroupValues().get(3));
                int anio = intOrNull != null ? intOrNull.intValue() : anioDefecto;
                SkillsDatos skillsDatos = INSTANCE;
                try {
                    objM99constructorimpl2 = (LocalDate.of(anio, mes + 1, Integer.parseInt(m.getGroupValues().get(1))));
                } catch (Throwable th) {
                    objM99constructorimpl2 = (ResultKt.createFailure(th));
                }
                return (LocalDate) ((objM99constructorimpl2 instanceof kotlin.Result.Failure) ? null : objM99constructorimpl2);
            }
        }
        MatchResult m2 = KtCompat.find$default(FECHA_BARRAS, plano, 0, 2, null);
        if (m2 == null) {
            return null;
        }
        String crudo = m2.getGroupValues().get(3);
        if (crudo.length() == 4) {
            i = Integer.parseInt(crudo);
        } else {
            i = crudo.length() > 0 ? Integer.parseInt(crudo) + 2000 : anioDefecto;
        }
        int anio2 = i;
        SkillsDatos skillsDatos2 = INSTANCE;
        try {
            objM99constructorimpl = (LocalDate.of(anio2, Integer.parseInt(m2.getGroupValues().get(2)), Integer.parseInt(m2.getGroupValues().get(1))));
        } catch (Throwable th2) {
            objM99constructorimpl = (ResultKt.createFailure(th2));
        }
        return (LocalDate) ((objM99constructorimpl instanceof kotlin.Result.Failure) ? null : objM99constructorimpl);
    }

    final String enPalabras(LocalDate fecha) {
        return fecha.getDayOfMonth() + " de " + Skills.INSTANCE.getMESES()[fecha.getMonthValue() - 1] + " de " + fecha.getYear();
    }

    final String diaSemana(LocalDate fecha) {
        return Skills.INSTANCE.getDIAS()[fecha.getDayOfWeek().getValue() - 1];
    }

    public final Function2<String, Rama, String> getCalendario() {
        return calendario;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String calendario$lambda$12(String texto, Rama rama) {
        LocalDate objetivo;
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "<unused var>");
        String plano = Texto.INSTANCE.normalizar(texto);
        LocalDate hoy = LocalDate.now();
        if (EDAD.containsMatchIn(plano)) {
            LocalDate nacimiento = INSTANCE.interpretarFecha(plano, hoy.getYear());
            MatchResult anio = KtCompat.find$default(ANIO, plano, 0, 2, null);
            if (nacimiento != null) {
                int edad = hoy.getYear() - nacimiento.getYear();
                if (hoy.getMonthValue() < nacimiento.getMonthValue() || (hoy.getMonthValue() == nacimiento.getMonthValue() && hoy.getDayOfMonth() < nacimiento.getDayOfMonth())) {
                    edad--;
                }
                return "Tenés " + edad + " años.";
            }
            if (anio == null) {
                return null;
            }
            int n = Integer.parseInt(anio.getGroupValues().get(1));
            return "Si naciste en " + n + ", este año cumplís " + (hoy.getYear() - n) + ".";
        }
        if (CUANTO_FALTA.containsMatchIn(plano)) {
            LocalDate objetivo2 = INSTANCE.interpretarFecha(plano, hoy.getYear());
            if (objetivo2 == null && KtCompat.contains$default((CharSequence) plano, (CharSequence) "navidad", false, 2, (Object) null)) {
                objetivo2 = LocalDate.of(hoy.getYear(), 12, 25);
            }
            if (objetivo2 == null && (KtCompat.contains$default((CharSequence) plano, (CharSequence) "año nuevo", false, 2, (Object) null) || KtCompat.contains$default((CharSequence) plano, (CharSequence) "fin de año", false, 2, (Object) null))) {
                objetivo2 = LocalDate.of(hoy.getYear(), 12, 31);
            }
            if (objetivo2 == null) {
                return null;
            }
            if (objetivo2.isBefore(hoy)) {
                objetivo2 = objetivo2.plusYears(1L);
            }
            long faltan = ChronoUnit.DAYS.between(hoy, objetivo2);
            if (faltan == 0) {
                SkillsDatos skillsDatos = INSTANCE;
                Intrinsics.checkNotNull(objetivo2);
                return "Es hoy mismo: " + skillsDatos.enPalabras(objetivo2) + ".";
            }
            SkillsDatos skillsDatos2 = INSTANCE;
            Intrinsics.checkNotNull(objetivo2);
            String strEnPalabras = skillsDatos2.enPalabras(objetivo2);
            SkillsDatos skillsDatos3 = INSTANCE;
            Intrinsics.checkNotNull(objetivo2);
            return "Faltan " + faltan + " días para el " + strEnPalabras + " (" + skillsDatos3.diaSemana(objetivo2) + ").";
        }
        if (!QUE_DIA_CAE.containsMatchIn(plano) || (objetivo = INSTANCE.interpretarFecha(plano, hoy.getYear())) == null) {
            return null;
        }
        return "El " + INSTANCE.enPalabras(objetivo) + " cae " + INSTANCE.diaSemana(objetivo) + ".";
    }

    public final Function2<String, Rama, String> getOperacionesTexto() {
        return operacionesTexto;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String operacionesTexto$lambda$16(String texto, Rama rama) {
        Object element$iv;
        String palabra;
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "<unused var>");
        MatchResult letras = KtCompat.find$default(CUANTAS_LETRAS, texto, 0, 2, null);
        MatchResult palabras = KtCompat.find$default(CUANTAS_PALABRAS, texto, 0, 2, null);
        MatchResult reves = KtCompat.find$default(AL_REVES, texto, 0, 2, null);
        MatchResult palindromo = KtCompat.find$default(PALINDROMO, Texto.INSTANCE.normalizar(texto), 0, 2, null);
        if (letras != null) {
            String str = letras.getGroupValues().get(1);
            char[] cArr = BORDES;
            String palabra2 = StringsKt.trim(str, Arrays.copyOf(cArr, cArr.length));
            String $this$count$iv = palabra2;
            int count$iv = 0;
            int i = 0;
            while (i < $this$count$iv.length()) {
                char element$iv2 = $this$count$iv.charAt(i);
                if (Character.isLetter(element$iv2)) {
                    count$iv++;
                }
                i++;
            }
            return "«" + palabra2 + "» tiene " + count$iv + " letras.";
        }
        if (palabras != null) {
            String str2 = palabras.getGroupValues().get(1);
            char[] cArr2 = BORDES;
            String frase = StringsKt.trim(str2, Arrays.copyOf(cArr2, cArr2.length));
            int i = 0;
            Iterable $this$count$iv2 = new Regex("\\s+").split(frase, 0);
            if (!($this$count$iv2 instanceof Collection) || !((Collection) $this$count$iv2).isEmpty()) {
                int count$iv2 = 0;
                for (Object element$iv3 : $this$count$iv2) {
                    String it = (String) element$iv3;
                    if ((it.length() > 0) && (count$iv2 = count$iv2 + 1) < 0) {
                        CollectionsKt.throwCountOverflow();
                    }
                }
                i = count$iv2;
            }
            String frase2 = "Esa frase tiene " + i + " palabras.";
            return frase2;
        }
        if (reves != null) {
            String str3 = reves.getGroupValues().get(1);
            char[] cArr3 = BORDES;
            String palabra3 = StringsKt.trim(str3, Arrays.copyOf(cArr3, cArr3.length));
            if ((palabra3.length() == 0 ? 1 : 0) != 0) {
                return null;
            }
            return "«" + palabra3 + "» al revés es «" + StringsKt.reversed((CharSequence) palabra3).toString() + "».";
        }
        if (palindromo == null) {
            return null;
        }
        Iterable $this$firstOrNull$iv = CollectionsKt.drop(palindromo.getGroupValues(), 1);
        Iterator it2 = $this$firstOrNull$iv.iterator();
        while (true) {
            if (!it2.hasNext()) {
                element$iv = null;
                break;
            }
            element$iv = it2.next();
            String it3 = (String) element$iv;
            if (!StringsKt.isBlank(it3)) {
                break;
            }
        }
        String str4 = (String) element$iv;
        if (str4 != null) {
            char[] cArr4 = BORDES;
            palabra = StringsKt.trim(str4, Arrays.copyOf(cArr4, cArr4.length));
        } else {
            palabra = null;
        }
        if (palabra == null) {
            palabra = "";
        }
        String limpio = KtCompat.replace$default(Texto.INSTANCE.normalizar(palabra), " ", "", false, 4, (Object) null);
        if ((limpio.length() == 0 ? 1 : 0) != 0) {
            return null;
        }
        return Intrinsics.areEqual(limpio, StringsKt.reversed((CharSequence) limpio).toString()) ? "Sí, «" + palabra + "» es un palíndromo: se lee igual en los dos sentidos." : "No, «" + palabra + "» no es un palíndromo.";
    }
}

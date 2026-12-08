package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collection;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import kotlin.Pair;
import kotlin.TuplesKt;
import kotlin.collections.CollectionsKt;
import kotlin.collections.SetsKt;
import kotlin.jvm.functions.Function2;
import kotlin.jvm.internal.Intrinsics;
import kotlin.ranges.RangesKt;
import kotlin.sequences.Sequence;
import kotlin.sequences.SequencesKt;
import kotlin.text.MatchResult;
import kotlin.text.Regex;
import kotlin.text.RegexOption;
import kotlin.text.StringsKt;
import org.json.JSONException;
public final class Skills {
    public static final Skills INSTANCE = new Skills();
    static final String[] DIAS = {"lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"};
    static final String[] MESES = {"enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"};
    static final Set<RegexOption> I = SetsKt.setOf(RegexOption.IGNORE_CASE);
    static final Regex EXPRESION = new Regex("^[\\s\\d+\\-*/%^().,]+$");
    static final Regex PISTA_CALCULO = new Regex("\\b(cuanto es|cuanto da|calcula|calcular|calculame|resultado de|suma|resta|multiplica|divide)\\b");
    static final Regex PORCENTAJE = new Regex("(\\d+(?:\\.\\d+)?)\\s*(?:%|por ?ciento)\\s*de\\s*(\\d+(?:\\.\\d+)?)");
    static final Regex RAIZ = new Regex("raiz(?: cuadrada)?(?: de)?\\s*(\\d+(?:\\.\\d+)?)");
    static final Regex SOLO_NUMEROS = new Regex("[\\d+\\-*/%().\\s]*\\d[\\d+\\-*/%().\\s]*");
    static final Regex ARITMETICA_LIMPIA = new Regex("^[\\s\\d+\\-*/().]+$");
    static final Regex TIENE_OPERADOR = new Regex("[-+*/%]");
    static final Regex PREFIJO_CALCULO = new Regex("^\\s*(?:cuanto (?:es|da)|calcula\\w*)\\s*");
    static final List<Pair<Regex, String>> PALABRAS_OPERADOR = CollectionsKt.listOf(new Pair[]{TuplesKt.to(new Regex("\\b(?:mas|sumado a)\\b"), "+"), TuplesKt.to(new Regex("\\b(?:menos|restado)\\b"), "-"), TuplesKt.to(new Regex("\\b(?:multiplicado por|por)\\b"), "*"), TuplesKt.to(new Regex("\\b(?:dividido(?: por| entre)?|entre)\\b"), "/"), TuplesKt.to(new Regex("\\b(?:elevado a(?: la)?)\\b"), "^")});
    static final Function2<String, Rama, String> calculadora = new Skills$$ExternalSyntheticLambda3();
    static final Regex PIDE_HORA = new Regex("\\bque hora es\\b|\\bhora actual\\b|\\bdame la hora\\b");
    static final Regex PIDE_FECHA = new Regex("\\bque (dia|fecha) es hoy\\b|\\bfecha de hoy\\b|\\bque dia estamos\\b|^que (dia|fecha) es$");
    static final Function2<String, Rama, String> fechaHora = new Skills$$ExternalSyntheticLambda4();
    static final Regex ME_LLAMO = new Regex("\\b(?:me llamo|mi nombre es|soy)\\s+([a-zñáéíóúü]+(?:\\s+[a-zñáéíóúü]+)?)\\b", I);
    static final Regex COMO_ME_LLAMO = new Regex("\\b(como me llamo|cual es mi nombre|sabes mi nombre)\\b");
    static final Set<String> NO_NOMBRES = SetsKt.setOf(new String[]{"yo", "un", "una", "el", "la", "de", "que", "muy", "tu", "vos"});
    static final Function2<String, Rama, String> nombre = new Skills$$ExternalSyntheticLambda5();
    static final Regex MONEDA = new Regex("\\b(tira|tirar|lanza|lanzar|arroja)\\b.*\\bmoneda\\b|\\bcara o (ceca|cruz)\\b");
    static final Regex DADO = new Regex("\\bdado\\b");
    static final Regex PIDE_TIRAR = new Regex("\\b(tira|tirar|lanza|lanzar|dame)\\b");
    static final Regex CARAS = new Regex("\\bdado (?:de )?(\\d+)|\\bde (\\d+) caras\\b");
    static final Regex ELEGIR = new Regex("\\b(?:elegi|elige|escoge|decidi|decide)\\b(?: entre)?\\s+(.+)");
    static final Regex SEPARADOR_OPCIONES = new Regex("\\bo\\b|,|/");
    static final Function2<String, Rama, String> azar = new Skills$$ExternalSyntheticLambda6();
    static final Regex APRENDE = new Regex("^\\s*(?:aprende|aprendé|recorda|recordá|enseñate)\\s*[:,]?\\s*(.+?)\\s*(?:=|\\||->|=>)\\s*(.+)$", I);
    static final Regex OLVIDA = new Regex("^\\s*olvid[aá](?:te de)?\\s*[:,]?\\s*(.+)$", I);
    static final Regex DICTA_RESPUESTA = new Regex("^\\s*(?:se dice|responde|contesta|la respuesta es)\\s*[:,]?\\s*(.+)$", I);
    static final Function2<String, Rama, String> aprendizaje = new Skills$$ExternalSyntheticLambda7();
    static final Regex QUE_DIJE = new Regex("\\bque (te dije|dije) (antes|recien)\\b|\\bque hablamos\\b");
    static final Regex QUE_SABES = new Regex("\\bcuanto (sabes|aprendiste)\\b|\\bque aprendiste\\b");
    static final Function2<String, Rama, String> memoriaConversacion = new Skills$$ExternalSyntheticLambda8();
    static final List<Pair<String, Function2<String, Rama, String>>> COMANDOS = CollectionsKt.listOf(TuplesKt.to("aprendizaje", aprendizaje));
    static final List<Pair<String, Function2<String, Rama, String>>> TODAS = CollectionsKt.listOf(new Pair[]{TuplesKt.to("nombre", nombre), TuplesKt.to("fecha y hora", fechaHora), TuplesKt.to("calendario", SkillsDatos.INSTANCE.getCalendario()), TuplesKt.to("geografía", SkillsDatos.INSTANCE.getGeografia()), TuplesKt.to("conversión de unidades", SkillsDatos.INSTANCE.getConversiones()), TuplesKt.to("operaciones de texto", SkillsDatos.INSTANCE.getOperacionesTexto()), TuplesKt.to("enciclopedia", SkillsDatos.INSTANCE.getEnciclopedia()), TuplesKt.to("azar", azar), TuplesKt.to("memoria de la charla", memoriaConversacion), TuplesKt.to("calculadora", calculadora)});

    Skills() {
    }

    public final String[] getDIAS() {
        return DIAS;
    }

    public final String[] getMESES() {
        return MESES;
    }

    final String traducirOperadores(String texto) {
        String salida = texto;
        for (Pair<Regex, String> pair : PALABRAS_OPERADOR) {
            Regex patron = pair.component1();
            String simbolo = pair.component2();
            salida = patron.replace(salida, simbolo);
        }
        return salida;
    }

    public final Function2<String, Rama, String> getCalculadora() {
        return calculadora;
    }

    /* JADX INFO: Access modifiers changed from: private */
    /* JADX WARN: Removed duplicated region for block: B:33:0x0182  */
    /* JADX WARN: Removed duplicated region for block: B:79:0x0275  */
    /* JADX WARN: Removed duplicated region for block: B:98:0x02e4  */
    /*
        Code decompiled incorrectly, please refer to instructions dump.
    */
    public static final String calculadora$lambda$5(String texto, Rama rama) {
        return SkillCalculadora.calcular(texto);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String calculadora$lambda$5$lambda$2(MatchResult it) {
        Intrinsics.checkNotNullParameter(it, "it");
        return it.getValue();
    }

    public final Function2<String, Rama, String> getFechaHora() {
        return fechaHora;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String fechaHora$lambda$6(String texto, Rama rama) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "<unused var>");
        String plano = Texto.INSTANCE.normalizar(texto);
        Calendar ahora = Calendar.getInstance();
        if (PIDE_HORA.containsMatchIn(plano)) {
            String hora = StringsKt.padStart(String.valueOf(ahora.get(11)), 2, '0');
            String minuto = StringsKt.padStart(String.valueOf(ahora.get(12)), 2, '0');
            return "Son las " + hora + ":" + minuto + ".";
        }
        if (PIDE_FECHA.containsMatchIn(plano)) {
            String dia = DIAS[(ahora.get(7) + 5) % 7];
            return "Hoy es " + dia + " " + ahora.get(5) + " de " + MESES[ahora.get(2)] + " de " + ahora.get(1) + ".";
        }
        return null;
    }

    public final Function2<String, Rama, String> getNombre() {
        return nombre;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String nombre$lambda$9(String texto, Rama rama) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "rama");
        String plano = Texto.INSTANCE.normalizar(texto);
        if (COMO_ME_LLAMO.containsMatchIn(plano)) {
            String guardado = rama.getMemoria().recuerdo("nombre");
            return guardado != null ? "Te llamás " + guardado + ". No me olvido de esas cosas." : "Todavía no me dijiste tu nombre. Probá con «me llamo ...».";
        }
        MatchResult m = KtCompat.find$default(ME_LLAMO, texto, 0, 2, null);
        if (m == null) {
            return null;
        }
        String candidato = StringsKt.trim((CharSequence) m.getGroupValues().get(1)).toString();
        String primera = (String) CollectionsKt.firstOrNull(KtCompat.split$default((CharSequence) Texto.INSTANCE.normalizar(candidato), new String[]{" "}, false, 0, 6, (Object) null));
        if (primera == null) {
            primera = "";
        }
        if ((primera.length() == 0) || NO_NOMBRES.contains(primera) || primera.length() < 2) {
            return null;
        }
        String propio = KtCompat.joinToString$default(KtCompat.split$default((CharSequence) candidato, new String[]{" "}, false, 0, 6, (Object) null), " ", null, null, 0, null, new Skills$$ExternalSyntheticLambda1(), 30, null);
        rama.getMemoria().recordar("nombre", propio);
        return "Un gusto, " + propio + ". Ya lo anoté en mi memoria.";
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence nombre$lambda$9$lambda$8(String parte) {
        String string;
        Intrinsics.checkNotNullParameter(parte, "parte");
        if (parte.length() > 0) {
            StringBuilder sb = new StringBuilder();
            char it = parte.charAt(0);
            String strValueOf = String.valueOf(it);
            Intrinsics.checkNotNull(strValueOf, "null cannot be cast to non-null type java.lang.String");
            String upperCase = strValueOf.toUpperCase(Locale.ROOT);
            Intrinsics.checkNotNullExpressionValue(upperCase, "toUpperCase(...)");
            StringBuilder sbAppend = sb.append((Object) upperCase);
            String strSubstring = parte.substring(1);
            Intrinsics.checkNotNullExpressionValue(strSubstring, "substring(...)");
            string = sbAppend.append(strSubstring).toString();
        } else {
            string = parte;
        }
        return string;
    }

    public final Function2<String, Rama, String> getAzar() {
        return azar;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String azar$lambda$13(String texto, Rama rama) {
        List<String> groupValues;
        Iterable iterableDrop;
        Object element$iv;
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "rama");
        String plano = Texto.INSTANCE.normalizar(texto);
        Integer intOrNull = null;
        MatchResult elegir = KtCompat.find$default(ELEGIR, plano, 0, 2, null);
        if (MONEDA.containsMatchIn(plano)) {
            return "Salió " + (rama.getAzar().nextBoolean() ? "cara" : "ceca") + ".";
        }
        if (DADO.containsMatchIn(plano) && PIDE_TIRAR.containsMatchIn(plano)) {
            MatchResult m = KtCompat.find$default(CARAS, plano, 0, 2, null);
            if (m != null && (groupValues = m.getGroupValues()) != null && (iterableDrop = CollectionsKt.drop(groupValues, 1)) != null) {
                Iterable $this$firstOrNull$iv = iterableDrop;
                Iterator it = $this$firstOrNull$iv.iterator();
                while (true) {
                    if (it.hasNext()) {
                        element$iv = it.next();
                        String it2 = (String) element$iv;
                        if (it2.length() > 0) {
                            break;
                        }
                    } else {
                        element$iv = null;
                        break;
                    }
                }
                String str = (String) element$iv;
                if (str != null) {
                    intOrNull = StringsKt.toIntOrNull(str);
                }
            }
            Integer declaradas = intOrNull;
            int caras = RangesKt.coerceIn(declaradas != null ? declaradas.intValue() : 6, 2, 1000);
            return "Tiré un dado de " + caras + " caras y salió " + rama.getAzar().nextInt(1, caras + 1) + ".";
        }
        if (elegir == null) {
            return null;
        }
        Iterable $this$map$iv = SEPARADOR_OPCIONES.split(elegir.getGroupValues().get(1), 0);
        Collection destination$iv$iv = new ArrayList(CollectionsKt.collectionSizeOrDefault($this$map$iv, 10));
        for (Object item$iv$iv : $this$map$iv) {
            String it3 = (String) item$iv$iv;
            destination$iv$iv.add(StringsKt.trim((CharSequence) it3).toString());
        }
        Iterable $this$filter$iv = (List) destination$iv$iv;
        Collection destination$iv$iv2 = new ArrayList();
        for (Object element$iv$iv : $this$filter$iv) {
            String it4 = (String) element$iv$iv;
            if (it4.length() > 0) {
                destination$iv$iv2.add(element$iv$iv);
            }
        }
        List opciones = (List) destination$iv$iv2;
        if (opciones.size() >= 2) {
            return "Yo iría por: " + opciones.get(rama.getAzar().nextInt(opciones.size())) + ".";
        }
        return null;
    }

    public final Function2<String, Rama, String> getAprendizaje() {
        return aprendizaje;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String aprendizaje$lambda$16(String texto, Rama rama) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "rama");
        MatchResult aprende = KtCompat.find$default(APRENDE, texto, 0, 2, null);
        MatchResult olvida = aprende == null ? KtCompat.find$default(OLVIDA, texto, 0, 2, null) : null;
        if (aprende != null) {
            String pregunta = StringsKt.trim((CharSequence) aprende.getGroupValues().get(1)).toString();
            String respuesta = StringsKt.trim((CharSequence) aprende.getGroupValues().get(2)).toString();
            rama.getMemoria().aprender(pregunta, respuesta);
            rama.reindexar();
            return "Listo, aprendí que «" + pregunta + "» → «" + respuesta + "».";
        }
        if (olvida != null) {
            String objetivo = StringsKt.trim((CharSequence) olvida.getGroupValues().get(1)).toString();
            if (!rama.getMemoria().olvidar(objetivo)) {
                return "No tenía nada guardado sobre «" + objetivo + "».";
            }
            rama.reindexar();
            return "Borrado. Ya no recuerdo nada sobre «" + objetivo + "».";
        }
        MatchResult dictada = KtCompat.find$default(DICTA_RESPUESTA, texto, 0, 2, null);
        String ultimaPreguntaSinRespuesta = rama.getMemoria().getUltimaPreguntaSinRespuesta();
        if (ultimaPreguntaSinRespuesta == null) {
            Iterable $this$filter$iv = rama.getMemoria().getHistorial();
            Collection destination$iv$iv = new ArrayList();
            for (Object itO : $this$filter$iv) {
                Pair it = (Pair) itO;
                if (Intrinsics.areEqual(it.getFirst(), "usuario")) {
                    destination$iv$iv.add(it);
                }
            }
            List it2 = (List) destination$iv$iv;
            ultimaPreguntaSinRespuesta = it2.size() >= 2 ? (String) ((Pair) it2.get(it2.size() - 2)).getSecond() : null;
        }
        String pendiente = ultimaPreguntaSinRespuesta;
        if (dictada == null || pendiente == null) {
            return null;
        }
        rama.getMemoria().aprender(pendiente, dictada.getGroupValues().get(1));
        rama.getMemoria().setUltimaPreguntaSinRespuesta(null);
        rama.reindexar();
        return "Gracias, lo guardé. La próxima que me preguntes «" + pendiente + "» voy a saber.";
    }

    public final Function2<String, Rama, String> getMemoriaConversacion() {
        return memoriaConversacion;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final String memoriaConversacion$lambda$19(String texto, Rama rama) {
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(rama, "rama");
        String plano = Texto.INSTANCE.normalizar(texto);
        if (QUE_DIJE.containsMatchIn(plano)) {
            Iterable $this$filter$iv = rama.getMemoria().getHistorial();
            Collection destination$iv$iv = new ArrayList();
            for (Object pairO : $this$filter$iv) {
                Pair pair = (Pair) pairO;
                Pair it = pair;
                if (Intrinsics.areEqual(it.getFirst(), "usuario")) {
                    destination$iv$iv.add(pair);
                }
            }
            List mios = (List) destination$iv$iv;
            if (mios.size() < 2) {
                return "Todavía no hablamos lo suficiente como para tener pasado.";
            }
            return "Lo último que me dijiste antes de esto fue: «" + ((Pair) mios.get(mios.size() - 2)).getSecond() + "».";
        }
        if (QUE_SABES.containsMatchIn(plano)) {
            int n = rama.getMemoria().getAprendido().size();
            if (n == 0) {
                return "Manejo " + rama.getTotalIntenciones() + " temas de base y todavía no me enseñaste nada nuevo.";
            }
            String ejemplos = KtCompat.joinToString$default(CollectionsKt.takeLast(rama.getMemoria().getAprendido(), 3), ", ", null, null, 0, null, new Skills$$ExternalSyntheticLambda2(), 30, null);
            return "Manejo " + rama.getTotalIntenciones() + " temas de base y " + n + " cosas que me enseñaste vos, por ejemplo: " + ejemplos + ".";
        }
        return null;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final CharSequence memoriaConversacion$lambda$19$lambda$18(Hecho it) {
        Intrinsics.checkNotNullParameter(it, "it");
        return "«" + it.getPregunta() + "»";
    }

    public final List<Pair<String, Function2<String, Rama, String>>> getCOMANDOS() {
        return COMANDOS;
    }

    public final List<Pair<String, Function2<String, Rama, String>>> getTODAS() {
        return TODAS;
    }
}

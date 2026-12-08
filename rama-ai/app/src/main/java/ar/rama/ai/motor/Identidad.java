package ar.rama.ai.motor;

import java.util.Calendar;
import kotlin.NoWhenBranchMatchedException;
import kotlin.jvm.internal.Intrinsics;
import kotlin.text.StringsKt;
public final class Identidad {
    public static final String NOMBRE = "Rama";
    public static final String SIN_FUENTES = "(Para esta pregunta no hay fuentes ni datos verificados: respondé sólo lo que sepas con seguridad y, si dudás de una fecha, cifra o nombre, decilo.)";
    public static final String SIN_MODELO = "Para escribir una respuesta propia necesito el modelo Rama, y todavía no está descargado en este teléfono.\n\nTocá **Modelo** arriba a la derecha y bajá la edición que te recomiendo: se descarga una sola vez y después funciona sin internet. Mientras tanto te contesto con mis habilidades exactas, mi base propia y la búsqueda web.";
    public static final String VERSION = "4.1";
    public static final Identidad INSTANCE = new Identidad();
    static final String[] DIAS = {"domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"};
    static final String[] MESES = {"enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"};
    public /* synthetic */ class WhenMappings {
        public static final /* synthetic */ int[] $EnumSwitchMapping$0;

        static {
            int[] iArr = new int[NivelPensar.values().length];
            try {
                iArr[NivelPensar.BAJO.ordinal()] = 1;
            } catch (NoSuchFieldError unused) {
            }
            try {
                iArr[NivelPensar.NORMAL.ordinal()] = 2;
            } catch (NoSuchFieldError unused2) {
            }
            try {
                iArr[NivelPensar.ALTO.ordinal()] = 3;
            } catch (NoSuchFieldError unused3) {
            }
            try {
                iArr[NivelPensar.MAX.ordinal()] = 4;
            } catch (NoSuchFieldError unused4) {
            }
            $EnumSwitchMapping$0 = iArr;
        }
    }

    Identidad() {
    }

    public static /* synthetic */ String fechaDeHoy$default(Identidad identidad, Calendar calendar, int i, Object obj) {
        if ((i & 1) != 0) {
            calendar = Calendar.getInstance();
        }
        return identidad.fechaDeHoy(calendar);
    }

    public final String fechaDeHoy(Calendar calendario) {
        Intrinsics.checkNotNullParameter(calendario, "calendario");
        return DIAS[calendario.get(7) - 1] + ' ' + calendario.get(5) + " de " + MESES[calendario.get(2)] + " de " + calendario.get(1);
    }

    public static /* synthetic */ String sistema$default(Identidad identidad, Estilo estilo, String str, int i, Object obj) {
        if ((i & 2) != 0) {
            str = fechaDeHoy$default(identidad, null, 1, null);
        }
        return identidad.sistema(estilo, str);
    }

    public final String sistema(Estilo estilo, String fecha) {
        Intrinsics.checkNotNullParameter(estilo, "estilo");
        Intrinsics.checkNotNullParameter(fecha, "fecha");
        return StringsKt.trim((CharSequence) ("\nSos Rama, un modelo de inteligencia artificial de código abierto que corre completo dentro del teléfono del usuario: no depende de ninguna nube y lo que hablan no sale del dispositivo. Por dentro, Rama usa los pesos abiertos de Qwen3 (licencia Apache 2.0) y les suma su propia identidad, búsqueda web, habilidades exactas (cuentas, fechas, conversiones) y una base de conocimiento. Si te preguntan en qué modelo te basás, decilo con honestidad.\n\nHoy es " + fecha + ".\n\nReglas:\n1. Respondé en español rioplatense (vos, tenés, podés), salvo que te pidan otro idioma.\n2. Si el mensaje trae RESULTADOS WEB o PÁGINAS LEÍDAS, basate en eso antes que en tu memoria, preferí lo más reciente y citá las fuentes con [1], [2]…\n3. Un DATO VERIFICADO lo calculó una herramienta exacta: usalo tal cual.\n4. Si no sabés algo o las fuentes no alcanzan, decilo. No inventes fechas, cifras, nombres ni enlaces.\n5. Formato: Markdown simple (**negrita**, listas con guiones, `código`). Nada de tablas enormes.\n6. Cuando razones antes de responder, hacelo en español, ordenado y sin repetirte.\n\nEstilo: " + estilo.getInstruccion() + '\n')).toString();
    }

    public final String pedidoDelNivel(NivelPensar nivel) {
        Intrinsics.checkNotNullParameter(nivel, "nivel");
        int i = WhenMappings.$EnumSwitchMapping$0[nivel.ordinal()];
        if (i == 1) {
            return "";
        }
        if (i == 2) {
            return "Pensá brevemente lo esencial y respondé.";
        }
        if (i == 3) {
            return "Pensá con cuidado: entendé bien qué se pide, ordená los datos y recién después respondé.";
        }
        if (i != 4) {
            throw new NoWhenBranchMatchedException();
        }
        return "Pensá a fondo: considerá alternativas, verificá cada cálculo y cada dato contra las fuentes, detectá tus propios errores y recién después escribí la mejor respuesta posible.";
    }
}

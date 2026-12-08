package ar.rama.ai.motor;

import ar.rama.ai.KtCompat;
import kotlin.jvm.internal.Intrinsics;
import kotlin.math.MathKt;
import kotlin.text.CharsKt;
import kotlin.text.StringsKt;
public final class Calculadora {
    public static final Calculadora INSTANCE = new Calculadora();
    public static final double LIMITE_EXPONENTE = 1000.0d;

    Calculadora() {
    }

    public final double evaluar(String expresion) {
        Intrinsics.checkNotNullParameter(expresion, "expresion");
        Analizador analizador = new Analizador(KtCompat.replace$default(expresion, "**", "^", false, 4, (Object) null));
        double valor = analizador.expresion();
        analizador.exigirFin();
        if (Double.isNaN(valor) || Double.isInfinite(valor)) {
            throw new ErrorCalculo("resultado fuera de rango");
        }
        return valor;
    }

    public final String formatear(double valor) {
        if (Math.abs(valor - MathKt.roundToLong(valor)) < 1.0E-9d && Math.abs(valor) < 1.0E15d) {
            return String.valueOf(MathKt.roundToLong(valor));
        }
        double redondeado = Math.round(valor * 1000000.0d) / 1000000.0d;
        return String.valueOf(redondeado);
    }
    static final class Analizador {
        int i;
        final String texto;

        public Analizador(String texto) {
            Intrinsics.checkNotNullParameter(texto, "texto");
            this.texto = texto;
        }

        public final void exigirFin() {
            saltarEspacios();
            if (this.i < this.texto.length()) {
                String strSubstring = this.texto.substring(this.i);
                Intrinsics.checkNotNullExpressionValue(strSubstring, "substring(...)");
                throw new ErrorCalculo("no entiendo «" + strSubstring + "»");
            }
        }

        public final double expresion() {
            double valor = termino();
            while (true) {
                saltarEspacios();
                Character chMirar = mirar();
                if (chMirar == null || chMirar.charValue() != '+') {
                    if (chMirar == null || chMirar.charValue() != '-') {
                        break;
                    }
                    this.i++;
                    valor -= termino();
                } else {
                    this.i++;
                    valor += termino();
                }
            }
            return valor;
        }

        /* JADX WARN: Code restructure failed: missing block: B:16:0x002d, code lost:
        
            return r0;
         */
        /*
            Code decompiled incorrectly, please refer to instructions dump.
        */
        final double termino() {
            double d;
            double valor = unario();
            while (true) {
                saltarEspacios();
                Character operador = mirar();
                if ((operador == null || operador.charValue() != '*') && ((operador == null || operador.charValue() != '/') && (operador == null || operador.charValue() != '%'))) {
                    break;
                }
                this.i++;
                double derecha = unario();
                if ((operador != null && operador.charValue() == '/') || (operador != null && operador.charValue() == '%')) {
                    if (derecha == 0.0d) {
                        throw new ErrorCalculo("división por cero");
                    }
                }
                if (operador != null && operador.charValue() == '*') {
                    d = valor * derecha;
                } else {
                    d = (operador != null && operador.charValue() == '/') ? valor / derecha : valor % derecha;
                }
                valor = d;
            }
            return valor;
        }

        final double unario() {
            saltarEspacios();
            Character chMirar = mirar();
            if (chMirar != null && chMirar.charValue() == '-') {
                this.i++;
                return -unario();
            }
            if (chMirar == null || chMirar.charValue() != '+') {
                return potencia();
            }
            this.i++;
            return unario();
        }

        final double potencia() {
            double base = primario();
            saltarEspacios();
            Character chMirar = mirar();
            if (chMirar == null || chMirar.charValue() != '^') {
                return base;
            }
            this.i++;
            double exponente = unario();
            if (Math.abs(exponente) > 1000.0d) {
                throw new ErrorCalculo("exponente demasiado grande");
            }
            return Math.pow(base, exponente);
        }

        final double primario() {
            saltarEspacios();
            Character chMirar = mirar();
            if (chMirar == null) {
                throw new ErrorCalculo("falta un número");
            }
            char c = chMirar.charValue();
            if (c == '(') {
                this.i++;
                double valor = expresion();
                saltarEspacios();
                Character chMirar2 = mirar();
                if (chMirar2 == null || chMirar2.charValue() != ')') {
                    throw new ErrorCalculo("falta cerrar el paréntesis");
                }
                this.i++;
                return valor;
            }
            if (!Character.isDigit(c) && c != '.') {
                throw new ErrorCalculo("«" + c + "» no es un número");
            }
            int inicio = this.i;
            while (this.i < this.texto.length() && (Character.isDigit(this.texto.charAt(this.i)) || this.texto.charAt(this.i) == '.')) {
                this.i++;
            }
            String strSubstring = this.texto.substring(inicio, this.i);
            Intrinsics.checkNotNullExpressionValue(strSubstring, "substring(...)");
            Double doubleOrNull = StringsKt.toDoubleOrNull(strSubstring);
            if (doubleOrNull != null) {
                return doubleOrNull.doubleValue();
            }
            throw new ErrorCalculo("número mal escrito");
        }

        final Character mirar() {
            if (this.i < this.texto.length()) {
                return Character.valueOf(this.texto.charAt(this.i));
            }
            return null;
        }

        final void saltarEspacios() {
            while (this.i < this.texto.length() && CharsKt.isWhitespace(this.texto.charAt(this.i))) {
                this.i++;
            }
        }
    }
}

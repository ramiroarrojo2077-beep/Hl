package ar.rama.ai;

import android.graphics.Color;
import kotlin.KotlinVersion;
import kotlin.ranges.RangesKt;
public final class Colores {
    public static final int ACENTO = -11763992;
    public static final int ACENTO_CLARO = -7491340;
    public static final int AVISO = -3169970;
    public static final int BORDE = -13881030;
    public static final int BORDE_TENUE = -14539218;
    public static final int EXITO = -11555194;
    public static final int FONDO = -15789803;
    public static final Colores INSTANCE = new Colores();
    public static final int PELIGRO = -2332061;
    public static final int SUPERFICIE = -15263200;
    public static final int SUPERFICIE_ALTA = -14736597;
    public static final int TEXTO = -1249551;
    public static final int TEXTO_2 = -5656646;
    public static final int TEXTO_3 = -9472381;
    public static final int TOQUE = 620756991;

    Colores() {
    }

    public final int alfa(int color, float opacidad) {
        return Color.argb(RangesKt.coerceIn((int) (opacidad * KotlinVersion.MAX_COMPONENT_VALUE), 0, KotlinVersion.MAX_COMPONENT_VALUE), Color.red(color), Color.green(color), Color.blue(color));
    }

    public final int mezclar(int a, int b, float t) {
        return Color.argb((int) (Color.alpha(a) + ((Color.alpha(b) - Color.alpha(a)) * t)), (int) (Color.red(a) + ((Color.red(b) - Color.red(a)) * t)), (int) (Color.green(a) + ((Color.green(b) - Color.green(a)) * t)), (int) (Color.blue(a) + ((Color.blue(b) - Color.blue(a)) * t)));
    }
}

package ar.rama.ai;

import android.content.Context;
import android.graphics.Typeface;
import java.util.HashMap;
import kotlin.jvm.internal.Intrinsics;
public final class Fuentes {
    public static final Fuentes INSTANCE = new Fuentes();
    static final HashMap<Peso, Typeface> cache = new HashMap<>();

    Fuentes() {
    }

    public final void cargar(Context contexto) {
        Typeface typefaceRespaldo;
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        if (!cache.isEmpty()) {
            return;
        }
        for (Peso peso : Peso.getEntries()) {
            HashMap<Peso, Typeface> map = cache;
            try {
                typefaceRespaldo = new Typeface.Builder(contexto.getAssets(), "fuentes/Inter.ttf").setFontVariationSettings("'wght' " + peso.getValor()).setWeight(peso.getValor()).build();
                if (typefaceRespaldo == null) {
                    typefaceRespaldo = respaldo(peso);
                }
            } catch (Throwable unused) {
                typefaceRespaldo = respaldo(peso);
            }
            map.put(peso, typefaceRespaldo);
        }
    }

    final Typeface respaldo(Peso peso) {
        Typeface typeface;
        String str;
        if (peso.getValor() >= 600) {
            typeface = Typeface.DEFAULT_BOLD;
            str = "DEFAULT_BOLD";
        } else {
            typeface = Typeface.DEFAULT;
            str = "DEFAULT";
        }
        Intrinsics.checkNotNullExpressionValue(typeface, str);
        return typeface;
    }

    public final Typeface de(Peso peso) {
        Intrinsics.checkNotNullParameter(peso, "peso");
        Typeface typeface = cache.get(peso);
        return typeface == null ? respaldo(peso) : typeface;
    }
}

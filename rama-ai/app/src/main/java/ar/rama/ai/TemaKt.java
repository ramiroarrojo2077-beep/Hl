package ar.rama.ai;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.util.TypedValue;
import android.view.View;
import android.widget.TextView;
import kotlin.jvm.internal.Intrinsics;
public final class TemaKt {
    public static final int dp(Context context, float f) {
        Intrinsics.checkNotNullParameter(context, "<this>");
        return (int) TypedValue.applyDimension(1, f, context.getResources().getDisplayMetrics());
    }

    public static final int dp(View view, float f) {
        Intrinsics.checkNotNullParameter(view, "<this>");
        Context context = view.getContext();
        Intrinsics.checkNotNullExpressionValue(context, "getContext(...)");
        return dp(context, f);
    }

    public static /* synthetic */ TextView estilo$default(TextView textView, float f, int i, Peso peso, float f2, int i2, Object obj) {
        if ((i2 & 2) != 0) {
            i = Colores.TEXTO;
        }
        if ((i2 & 4) != 0) {
            peso = Peso.NORMAL;
        }
        if ((i2 & 8) != 0) {
            f2 = 1.25f;
        }
        return estilo(textView, f, i, peso, f2);
    }

    public static final <T extends TextView> T estilo(T t, float f, int i, Peso peso, float f2) {
        Intrinsics.checkNotNullParameter(t, "<this>");
        Intrinsics.checkNotNullParameter(peso, "peso");
        t.setTextSize(2, f);
        t.setTextColor(i);
        t.setTypeface(Fuentes.INSTANCE.de(peso));
        t.setLineSpacing(0.0f, ((f2 - 1.0f) * 0.75f) + 1.0f);
        t.setIncludeFontPadding(false);
        return t;
    }

    public static final void relleno(View view, int i, int i2) {
        Intrinsics.checkNotNullParameter(view, "<this>");
        view.setPadding(i, i2, i, i2);
    }

    public static /* synthetic */ GradientDrawable redondeado$default(int i, float f, int i2, int i3, float[] fArr, int i4, Object obj) {
        if ((i4 & 4) != 0) {
            i2 = 0;
        }
        if ((i4 & 8) != 0) {
            i3 = 0;
        }
        if ((i4 & 16) != 0) {
            fArr = null;
        }
        return redondeado(i, f, i2, i3, fArr);
    }

    public static final GradientDrawable redondeado(int i, float f, int i2, int i3, float[] fArr) {
        GradientDrawable gradientDrawable = new GradientDrawable();
        gradientDrawable.setShape(0);
        gradientDrawable.setColor(i);
        if (fArr != null) {
            gradientDrawable.setCornerRadii(fArr);
        } else {
            gradientDrawable.setCornerRadius(f);
        }
        if (i3 > 0) {
            gradientDrawable.setStroke(i3, i2);
        }
        return gradientDrawable;
    }

    public static /* synthetic */ Drawable pulsable$default(Drawable drawable, float f, float[] fArr, int i, Object obj) {
        if ((i & 4) != 0) {
            fArr = null;
        }
        return pulsable(drawable, f, fArr);
    }

    public static final Drawable pulsable(Drawable fondo, float f, float[] fArr) {
        Intrinsics.checkNotNullParameter(fondo, "fondo");
        return new RippleDrawable(ColorStateList.valueOf(Colores.TOQUE), fondo, redondeado$default(-1, f, 0, 0, fArr, 12, null));
    }

    public static /* synthetic */ Drawable pulsable$default(int i, float f, int i2, int i3, int i4, Object obj) {
        if ((i4 & 4) != 0) {
            i2 = 0;
        }
        if ((i4 & 8) != 0) {
            i3 = 0;
        }
        return pulsable(i, f, i2, i3);
    }

    public static final Drawable pulsable(int i, float f, int i2, int i3) {
        return pulsable$default(redondeado$default(i, f, i2, i3, null, 16, null), f, null, 4, null);
    }

    public static final float[] esquinas(float f, float f2, float f3) {
        return new float[]{f, f, f, f, f2, f2, f3, f3};
    }
}

package ar.rama.ai;

import android.content.Context;
import android.graphics.Path;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.view.MotionEvent;
import android.view.View;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.Locale;
import kotlin.Unit;
import kotlin.jvm.functions.Function0;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.internal.Intrinsics;
public final class VistasKt {
    public static final int MATCH = -1;
    public static final int WRAP = -2;

    public static final ImageView botonIcono(Context context, Path trazo, String descripcion, float f, float f2, int i, int i2, int i3, boolean z, Function0<Unit> alTocar) {
        Intrinsics.checkNotNullParameter(context, "<this>");
        Intrinsics.checkNotNullParameter(trazo, "trazo");
        Intrinsics.checkNotNullParameter(descripcion, "descripcion");
        Intrinsics.checkNotNullParameter(alTocar, "alTocar");
        ImageView imageView = new ImageView(context);
        imageView.setImageDrawable(new Icono(trazo, i, 2.0f, z, null, 16, null));
        ImageView imageView2 = imageView;
        int iDp = TemaKt.dp(imageView2, (f - f2) / 2.0f);
        imageView.setPadding(iDp, iDp, iDp, iDp);
        imageView.setBackground(TemaKt.pulsable(i2, TemaKt.dp(imageView2, f / 2.0f), i3, i3 == 0 ? 0 : TemaKt.dp(imageView2, 1.0f)));
        imageView.setContentDescription(descripcion);
        imageView.setOnClickListener(new VistasKt$$ExternalSyntheticLambda2(alTocar));
        imageView.setLayoutParams(new LinearLayout.LayoutParams(TemaKt.dp(imageView2, f), TemaKt.dp(imageView2, f)));
        return imageView;
    }

    public static /* synthetic */ TextView boton$default(Context context, String str, Integer num, Path path, boolean z, Function0 function0, int i, Object obj) {
        Integer num2 = (i & 2) != 0 ? null : num;
        Path path2 = (i & 4) != 0 ? null : path;
        if ((i & 8) != 0) {
            z = false;
        }
        return boton(context, str, num2, path2, z, function0);
    }

    public static final TextView boton(Context context, String texto, Integer num, Path path, boolean z, Function0<Unit> alTocar) {
        Drawable drawablePulsable;
        Intrinsics.checkNotNullParameter(context, "<this>");
        Intrinsics.checkNotNullParameter(texto, "texto");
        Intrinsics.checkNotNullParameter(alTocar, "alTocar");
        TextView textView = new TextView(context);
        textView.setText(texto);
        TemaKt.estilo(textView, 14.5f, Colores.TEXTO, Peso.NEGRITA, 1.0f);
        textView.setGravity(17);
        TextView textView2 = textView;
        TemaKt.relleno(textView2, TemaKt.dp(textView2, 16.0f), TemaKt.dp(textView2, 12.0f));
        float fDp = TemaKt.dp(textView2, 12.0f);
        if (num != null) {
            drawablePulsable = TemaKt.pulsable$default(num.intValue(), fDp, 0, 0, 12, null);
        } else {
            drawablePulsable = TemaKt.pulsable(Colores.SUPERFICIE_ALTA, fDp, Colores.BORDE, TemaKt.dp(textView2, 1.0f));
        }
        textView.setBackground(drawablePulsable);
        if (path != null) {
            Icono icono = new Icono(path, Colores.TEXTO, 2.2f, z, null, 16, null);
            icono.setBounds(0, 0, TemaKt.dp(textView2, 17.0f), TemaKt.dp(textView2, 17.0f));
            textView.setCompoundDrawables(icono, null, null, null);
            textView.setCompoundDrawablePadding(TemaKt.dp(textView2, 8.0f));
        }
        textView.setOnClickListener(new VistasKt$$ExternalSyntheticLambda1(alTocar));
        return textView;
    }

    public static final TextView rotulo(Context context, String texto, int i) {
        Intrinsics.checkNotNullParameter(context, "<this>");
        Intrinsics.checkNotNullParameter(texto, "texto");
        TextView textView = new TextView(context);
        String upperCase = texto.toUpperCase(Locale.ROOT);
        Intrinsics.checkNotNullExpressionValue(upperCase, "toUpperCase(...)");
        textView.setText(upperCase);
        TemaKt.estilo(textView, 11.0f, i, Peso.NEGRITA, 1.0f);
        textView.setLetterSpacing(0.08f);
        return textView;
    }

    public static /* synthetic */ TextView rotulo$default(Context context, String str, int i, int i2, Object obj) {
        if ((i2 & 2) != 0) {
            i = Colores.TEXTO_3;
        }
        return rotulo(context, str, i);
    }

    public static final TextView pastilla(Context context, String texto, int i, Path path, boolean z) {
        Intrinsics.checkNotNullParameter(context, "<this>");
        Intrinsics.checkNotNullParameter(texto, "texto");
        TextView textView = new TextView(context);
        textView.setText(texto);
        TemaKt.estilo(textView, 11.5f, i, Peso.MEDIO, 1.0f);
        TextView textView2 = textView;
        TemaKt.relleno(textView2, TemaKt.dp(textView2, 8.0f), TemaKt.dp(textView2, 4.0f));
        textView.setBackground(TemaKt.redondeado$default(Colores.INSTANCE.alfa(i, 0.1f), TemaKt.dp(textView2, 6.0f), Colores.INSTANCE.alfa(i, 0.28f), TemaKt.dp(textView2, 1.0f), null, 16, null));
        if (path != null) {
            Icono icono = new Icono(path, i, 2.3f, z, null, 16, null);
            icono.setBounds(0, 0, TemaKt.dp(textView2, 12.0f), TemaKt.dp(textView2, 12.0f));
            textView.setCompoundDrawables(icono, null, null, null);
            textView.setCompoundDrawablePadding(TemaKt.dp(textView2, 5.0f));
        }
        return textView;
    }

    public static /* synthetic */ TextView pastilla$default(Context context, String str, int i, Path path, boolean z, int i2, Object obj) {
        if ((i2 & 4) != 0) {
            path = null;
        }
        if ((i2 & 8) != 0) {
            z = false;
        }
        return pastilla(context, str, i, path, z);
    }

    public static final View avatarRama(Context context, float f) {
        Intrinsics.checkNotNullParameter(context, "<this>");
        FrameLayout frameLayout = new FrameLayout(context);
        GradientDrawable gradientDrawable = new GradientDrawable();
        gradientDrawable.setShape(1);
        gradientDrawable.setColor(Colores.ACENTO);
        frameLayout.setBackground(gradientDrawable);
        FrameLayout frameLayout2 = frameLayout;
        int iDp = TemaKt.dp(frameLayout2, 0.2f * f);
        ImageView imageView = new ImageView(frameLayout.getContext());
        imageView.setImageDrawable(new Icono(Trazos.INSTANCE.rama(), Colores.TEXTO, 2.4f, false, null, 24, null));
        FrameLayout.LayoutParams layoutParams = new FrameLayout.LayoutParams(-1, -1);
        layoutParams.setMargins(iDp, iDp, iDp, iDp);
        Unit unit = Unit.INSTANCE;
        frameLayout.addView(imageView, layoutParams);
        ImageView imageView2 = new ImageView(frameLayout.getContext());
        imageView2.setImageDrawable(new Icono(Trazos.INSTANCE.ramaBrotes(), Colores.TEXTO, 0.0f, true, null, 16, null));
        FrameLayout.LayoutParams layoutParams2 = new FrameLayout.LayoutParams(-1, -1);
        layoutParams2.setMargins(iDp, iDp, iDp, iDp);
        Unit unit2 = Unit.INSTANCE;
        frameLayout.addView(imageView2, layoutParams2);
        frameLayout.setLayoutParams(new LinearLayout.LayoutParams(TemaKt.dp(frameLayout2, f), TemaKt.dp(frameLayout2, f)));
        return frameLayout2;
    }

    public static final View separador(Context context, int i) {
        Intrinsics.checkNotNullParameter(context, "<this>");
        View view = new View(context);
        view.setBackgroundColor(i);
        view.setLayoutParams(new LinearLayout.LayoutParams(-1, TemaKt.dp(view, 1.0f)));
        return view;
    }

    public static /* synthetic */ View separador$default(Context context, int i, int i2, Object obj) {
        if ((i2 & 1) != 0) {
            i = Colores.BORDE_TENUE;
        }
        return separador(context, i);
    }

    public static /* synthetic */ LinearLayout.LayoutParams lp$default(int i, int i2, float f, Function1 function1, int i3, Object obj) {
        if ((i3 & 4) != 0) {
            f = 0.0f;
        }
        if ((i3 & 8) != 0) {
            function1 = new VistasKt$$ExternalSyntheticLambda0();
        }
        return lp(i, i2, f, function1);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit lp$lambda$13(LinearLayout.LayoutParams layoutParams) {
        Intrinsics.checkNotNullParameter(layoutParams, "<this>");
        return Unit.INSTANCE;
    }

    public static final LinearLayout.LayoutParams lp(int i, int i2, float f, Function1<? super LinearLayout.LayoutParams, Unit> bloque) {
        Intrinsics.checkNotNullParameter(bloque, "bloque");
        LinearLayout.LayoutParams layoutParams = new LinearLayout.LayoutParams(i, i2, f);
        bloque.invoke(layoutParams);
        return layoutParams;
    }

    public static final void rebote(View vista) {
        Intrinsics.checkNotNullParameter(vista, "vista");
        vista.animate().scaleX(0.92f).scaleY(0.92f).setDuration(80L).withEndAction(new VistasKt$$ExternalSyntheticLambda4(vista)).start();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void rebote$lambda$14(View view) {
        view.animate().scaleX(1.0f).scaleY(1.0f).setDuration(220L).setInterpolator(new DecelerateInterpolator()).start();
    }

    public static final void bloquearToques(View view) {
        Intrinsics.checkNotNullParameter(view, "<this>");
        view.setOnTouchListener(new VistasKt$$ExternalSyntheticLambda3());
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final boolean bloquearToques$lambda$15(View view, MotionEvent motionEvent) {
        return motionEvent.getAction() != 3;
    }
}

package ar.rama.ai;

import android.content.Context;
import android.view.View;
import android.view.ViewGroup;
import android.view.animation.DecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import kotlin.Unit;
import kotlin.jvm.internal.Intrinsics;
public final class HojaInferior {
    final Context contexto;
    final FrameLayout raiz;
    FrameLayout velo;

    public HojaInferior(FrameLayout raiz) {
        Intrinsics.checkNotNullParameter(raiz, "raiz");
        this.raiz = raiz;
        this.contexto = raiz.getContext();
    }

    public final boolean getAbierta() {
        return this.velo != null;
    }

    public final void mostrar(String titulo, View contenido) {
        Intrinsics.checkNotNullParameter(titulo, "titulo");
        Intrinsics.checkNotNullParameter(contenido, "contenido");
        cerrar(false);
        FrameLayout frameLayout = new FrameLayout(this.contexto);
        frameLayout.setBackgroundColor(Colores.INSTANCE.alfa(-16448755, 0.72f));
        frameLayout.setClickable(true);
        frameLayout.setOnClickListener(new HojaInferior$$ExternalSyntheticLambda1(this));
        frameLayout.setAlpha(0.0f);
        LinearLayout linearLayout = new LinearLayout(this.contexto);
        linearLayout.setOrientation(1);
        LinearLayout linearLayout2 = linearLayout;
        linearLayout.setBackground(TemaKt.redondeado$default(Colores.SUPERFICIE, TemaKt.dp(linearLayout2, 20.0f), Colores.BORDE, TemaKt.dp(linearLayout2, 1.0f), null, 16, null));
        linearLayout.setPadding(TemaKt.dp(linearLayout2, 20.0f), TemaKt.dp(linearLayout2, 12.0f), TemaKt.dp(linearLayout2, 20.0f), TemaKt.dp(linearLayout2, 20.0f));
        linearLayout.setClickable(true);
        linearLayout.setElevation(TemaKt.dp(linearLayout2, 12.0f));
        View view = new View(this.contexto);
        view.setBackground(TemaKt.redondeado$default(Colores.BORDE, TemaKt.dp(view, 3.0f), 0, 0, null, 28, null));
        linearLayout.addView(view, VistasKt.lp$default(dp(40.0f), dp(5.0f), 0.0f, new HojaInferior$$ExternalSyntheticLambda2(this), 4, null));
        TextView textView = new TextView(this.contexto);
        textView.setText(titulo);
        TemaKt.estilo(textView, 19.0f, Colores.TEXTO, Peso.NEGRITA, 1.1f);
        linearLayout.addView(textView, VistasKt.lp$default(-1, -2, 0.0f, new HojaInferior$$ExternalSyntheticLambda3(this), 4, null));
        ScrollView scrollView = new ScrollView(this.contexto);
        scrollView.setVerticalScrollBarEnabled(false);
        scrollView.addView(contenido);
        linearLayout.addView(scrollView, VistasKt.lp$default(-1, -2, 0.0f, null, 12, null));
        FrameLayout.LayoutParams layoutParams = new FrameLayout.LayoutParams(-1, -2, 80);
        layoutParams.setMargins(dp(8.0f), 0, dp(8.0f), dp(8.0f));
        Unit unit = Unit.INSTANCE;
        frameLayout.addView(linearLayout2, layoutParams);
        linearLayout.addOnLayoutChangeListener(new HojaInferior$$ExternalSyntheticLambda4((int) (this.contexto.getResources().getDisplayMetrics().heightPixels * 0.82f)));
        this.raiz.addView(frameLayout, new FrameLayout.LayoutParams(-1, -1));
        this.velo = frameLayout;
        frameLayout.animate().alpha(1.0f).setDuration(160L).start();
        linearLayout.setTranslationY(dp(60.0f));
        linearLayout.animate().translationY(0.0f).setDuration(260L).setInterpolator(new DecelerateInterpolator(2.0f)).start();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrar$lambda$4(HojaInferior hojaInferior, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.gravity = 1;
        lp.bottomMargin = hojaInferior.dp(14.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final Unit mostrar$lambda$6(HojaInferior hojaInferior, LinearLayout.LayoutParams lp) {
        Intrinsics.checkNotNullParameter(lp, "$this$lp");
        lp.bottomMargin = hojaInferior.dp(12.0f);
        return Unit.INSTANCE;
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void mostrar$lambda$10(int i, View view, int i2, int i3, int i4, int i5, int i6, int i7, int i8, int i9) {
        if (i5 - i3 > i) {
            ViewGroup.LayoutParams layoutParams = view.getLayoutParams();
            Intrinsics.checkNotNull(layoutParams, "null cannot be cast to non-null type android.widget.FrameLayout.LayoutParams");
            FrameLayout.LayoutParams layoutParams2 = (FrameLayout.LayoutParams) layoutParams;
            layoutParams2.height = i;
            view.setLayoutParams(layoutParams2);
        }
    }

    public static /* synthetic */ void cerrar$default(HojaInferior hojaInferior, boolean z, int i, Object obj) {
        if ((i & 1) != 0) {
            z = true;
        }
        hojaInferior.cerrar(z);
    }

    public final void cerrar(boolean animar) {
        FrameLayout frameLayout = this.velo;
        if (frameLayout == null) {
            return;
        }
        this.velo = null;
        if (!animar) {
            this.raiz.removeView(frameLayout);
        } else {
            frameLayout.animate().alpha(0.0f).setDuration(140L).withEndAction(new HojaInferior$$ExternalSyntheticLambda0(this, frameLayout)).start();
        }
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void cerrar$lambda$11(HojaInferior hojaInferior, FrameLayout frameLayout) {
        hojaInferior.raiz.removeView(frameLayout);
    }

    final int dp(float valor) {
        Context contexto = this.contexto;
        Intrinsics.checkNotNullExpressionValue(contexto, "contexto");
        return TemaKt.dp(contexto, valor);
    }
}

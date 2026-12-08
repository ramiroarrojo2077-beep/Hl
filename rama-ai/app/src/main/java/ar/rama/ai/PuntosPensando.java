package ar.rama.ai;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.View;
import android.view.animation.LinearInterpolator;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
public final class PuntosPensando extends View {
    final ValueAnimator animador;
    final int[] colores;
    float fase;
    final Paint pincel;

    /* JADX WARN: 'super' call moved to the top of the method (can break code semantics) */
    public PuntosPensando(Context contexto, int[] colores) {
        super(contexto);
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(colores, "colores");
        this.colores = colores;
        this.pincel = new Paint(1);
        ValueAnimator valueAnimatorOfFloat = ValueAnimator.ofFloat(0.0f, 1.0f);
        valueAnimatorOfFloat.setDuration(1100L);
        valueAnimatorOfFloat.setRepeatCount(-1);
        valueAnimatorOfFloat.setInterpolator(new LinearInterpolator());
        valueAnimatorOfFloat.addUpdateListener(new PuntosPensando$$ExternalSyntheticLambda0(this));
        this.animador = valueAnimatorOfFloat;
    }

    public /* synthetic */ PuntosPensando(Context context, int[] iArr, int i, DefaultConstructorMarker defaultConstructorMarker) {
        this(context, (i & 2) != 0 ? new int[]{Colores.TEXTO_2} : iArr);
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void animador$lambda$1$lambda$0(PuntosPensando puntosPensando, ValueAnimator it) {
        Intrinsics.checkNotNullParameter(it, "it");
        Object animatedValue = it.getAnimatedValue();
        Intrinsics.checkNotNull(animatedValue, "null cannot be cast to non-null type kotlin.Float");
        puntosPensando.fase = ((Float) animatedValue).floatValue();
        puntosPensando.invalidate();
    }

    @Override // android.view.View
    protected void onAttachedToWindow() {
        super.onAttachedToWindow();
        this.animador.start();
    }

    @Override // android.view.View
    protected void onDetachedFromWindow() {
        this.animador.cancel();
        super.onDetachedFromWindow();
    }

    @Override // android.view.View
    protected void onDraw(Canvas lienzo) {
        Intrinsics.checkNotNullParameter(lienzo, "lienzo");
        float height = getHeight() / 5.0f;
        float width = getWidth() / 3.0f;
        for (int i = 0; i < 3; i++) {
            float f = i;
            float f2 = (((this.fase - (0.18f * f)) % 1.0f) + 1.0f) % 1.0f;
            float f3 = f2 < 0.5f ? f2 * 2.0f : (1.0f - f2) * 2.0f;
            Paint paint = this.pincel;
            int[] iArr = this.colores;
            paint.setColor(iArr[i % iArr.length]);
            this.pincel.setAlpha((int) (90 + (165 * f3)));
            lienzo.drawCircle((f * width) + (width / 2.0f), (getHeight() / 2.0f) - ((f3 * height) * 0.5f), ((f3 * 0.35f) + 0.75f) * height, this.pincel);
        }
    }
}

package ar.rama.ai;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.View;
import kotlin.jvm.internal.DefaultConstructorMarker;
import kotlin.jvm.internal.Intrinsics;
import kotlin.ranges.RangesKt;
public final class BarraProgreso extends View {
    final ValueAnimator animador;
    final RectF caja;
    final int[] colores;
    float fase;
    final Paint fondo;
    float fraccion;
    boolean indeterminada;
    final Paint relleno;

    /* JADX WARN: 'super' call moved to the top of the method (can break code semantics) */
    public BarraProgreso(Context contexto, int[] colores) {
        super(contexto);
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(colores, "colores");
        this.colores = colores;
        Paint paint = new Paint(1);
        paint.setColor(Colores.SUPERFICIE_ALTA);
        this.fondo = paint;
        this.relleno = new Paint(1);
        this.caja = new RectF();
        ValueAnimator valueAnimatorOfFloat = ValueAnimator.ofFloat(0.0f, 1.0f);
        valueAnimatorOfFloat.setDuration(1300L);
        valueAnimatorOfFloat.setRepeatCount(-1);
        valueAnimatorOfFloat.addUpdateListener(new BarraProgreso$$ExternalSyntheticLambda0(this));
        this.animador = valueAnimatorOfFloat;
    }

    public /* synthetic */ BarraProgreso(Context context, int[] iArr, int i, DefaultConstructorMarker defaultConstructorMarker) {
        this(context, (i & 2) != 0 ? new int[]{Colores.ACENTO, Colores.ACENTO} : iArr);
    }

    public final float getFraccion() {
        return this.fraccion;
    }

    public final void setFraccion(float f) {
        this.fraccion = RangesKt.coerceIn(f, 0.0f, 1.0f);
        invalidate();
    }

    public final boolean getIndeterminada() {
        return this.indeterminada;
    }

    public final void setIndeterminada(boolean z) {
        this.indeterminada = z;
        if (z) {
            this.animador.start();
        } else {
            this.animador.cancel();
        }
        invalidate();
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void animador$lambda$2$lambda$1(BarraProgreso barraProgreso, ValueAnimator it) {
        Intrinsics.checkNotNullParameter(it, "it");
        Object animatedValue = it.getAnimatedValue();
        Intrinsics.checkNotNull(animatedValue, "null cannot be cast to non-null type kotlin.Float");
        barraProgreso.fase = ((Float) animatedValue).floatValue();
        barraProgreso.invalidate();
    }

    @Override // android.view.View
    protected void onDetachedFromWindow() {
        this.animador.cancel();
        super.onDetachedFromWindow();
    }

    @Override // android.view.View
    protected void onDraw(Canvas lienzo) {
        Intrinsics.checkNotNullParameter(lienzo, "lienzo");
        float height = getHeight() / 2.0f;
        this.caja.set(0.0f, 0.0f, getWidth(), getHeight());
        lienzo.drawRoundRect(this.caja, height, height, this.fondo);
        this.relleno.setShader(new LinearGradient(0.0f, 0.0f, getWidth(), 0.0f, this.colores, (float[]) null, Shader.TileMode.CLAMP));
        if (this.indeterminada) {
            float width = getWidth() * 0.35f;
            float width2 = ((getWidth() + width) * this.fase) - width;
            this.caja.set(Math.max(0.0f, width2), 0.0f, Math.min(getWidth(), width2 + width), getHeight());
        } else {
            this.caja.set(0.0f, 0.0f, Math.max(getHeight(), getWidth() * this.fraccion), getHeight());
        }
        if (this.caja.width() > 0.0f) {
            lienzo.drawRoundRect(this.caja, height, height, this.relleno);
        }
    }
}

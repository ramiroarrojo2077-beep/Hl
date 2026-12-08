package ar.rama.ai;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;
import kotlin.Unit;
import kotlin.jvm.functions.Function1;
import kotlin.jvm.internal.Intrinsics;
public final class Interruptor extends View {
    boolean activo;
    final Function1<Boolean, Unit> alCambiar;
    final RectF caja;
    final int color;
    final Paint perilla;
    final Paint pista;
    float posicion;

    /* JADX WARN: 'super' call moved to the top of the method (can break code semantics) */
    /* JADX WARN: Multi-variable type inference failed */
    public Interruptor(Context contexto, boolean z, int i, Function1<? super Boolean, Unit> alCambiar) {
        super(contexto);
        Intrinsics.checkNotNullParameter(contexto, "contexto");
        Intrinsics.checkNotNullParameter(alCambiar, "alCambiar");
        this.activo = z;
        this.color = i;
        this.alCambiar = (kotlin.jvm.functions.Function1) alCambiar;
        this.pista = new Paint(1);
        Paint paint = new Paint(1);
        paint.setColor(Colores.TEXTO);
        this.perilla = paint;
        this.caja = new RectF();
        this.posicion = this.activo ? 1.0f : 0.0f;
        setClickable(true);
        setOnClickListener(new Interruptor$$ExternalSyntheticLambda1(this));
        setContentDescription(this.activo ? "Activado" : "Desactivado");
    }

    public final void alternar() {
        boolean z = !this.activo;
        this.activo = z;
        setContentDescription(z ? "Activado" : "Desactivado");
        ValueAnimator valueAnimatorOfFloat = ValueAnimator.ofFloat(this.posicion, this.activo ? 1.0f : 0.0f);
        valueAnimatorOfFloat.setDuration(180L);
        valueAnimatorOfFloat.addUpdateListener(new Interruptor$$ExternalSyntheticLambda0(this));
        valueAnimatorOfFloat.start();
        this.alCambiar.invoke(Boolean.valueOf(this.activo));
    }

    /* JADX INFO: Access modifiers changed from: private */
    public static final void alternar$lambda$3$lambda$2(Interruptor interruptor, ValueAnimator it) {
        Intrinsics.checkNotNullParameter(it, "it");
        Object animatedValue = it.getAnimatedValue();
        Intrinsics.checkNotNull(animatedValue, "null cannot be cast to non-null type kotlin.Float");
        interruptor.posicion = ((Float) animatedValue).floatValue();
        interruptor.invalidate();
    }

    @Override // android.view.View
    protected void onDraw(Canvas lienzo) {
        Intrinsics.checkNotNullParameter(lienzo, "lienzo");
        float height = getHeight();
        float f = height / 2.0f;
        this.caja.set(0.0f, 0.0f, getWidth(), height);
        this.pista.setShader(null);
        this.pista.setColor(Colores.INSTANCE.mezclar(Colores.SUPERFICIE_ALTA, this.color, this.posicion));
        lienzo.drawRoundRect(this.caja, f, f, this.pista);
        float f2 = this.posicion;
        this.perilla.setAlpha((int) (190 + (65 * f2)));
        lienzo.drawCircle(((getWidth() - (2 * f)) * f2) + f, f, f - (height * 0.14f), this.perilla);
    }
}
